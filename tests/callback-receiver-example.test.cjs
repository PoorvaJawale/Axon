/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const http = require("node:http");
const { createReceiver, verifyCallback } = require("../examples/callback-receiver/server.cjs");

function signedEvent(secret, overrides = {}) {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const event = {
    event_id: "event-0123456789abcdef",
    type: "action.approved",
    timestamp: Number(timestamp),
    agent_id: "demo-agent",
    action_type: "api_call",
    content: { operation: "safe-demo" },
  };
  Object.assign(event, overrides);
  const raw = JSON.stringify(event);
  return {
    raw,
    headers: {
      "x-axon-timestamp": timestamp,
      "x-axon-event-id": event.event_id,
      "x-axon-signature": crypto
        .createHmac("sha256", secret)
        .update(timestamp + "." + raw)
        .digest("hex"),
    },
  };
}

async function withReceiver(options, run) {
  const server = createReceiver(options);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const address = server.address();
    await run("http://127.0.0.1:" + address.port + "/axon");
  } finally {
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
}

function post(url, raw, headers = {}) {
  return new Promise((resolve, reject) => {
    const target = new URL(url);
    const req = http.request(
      {
        hostname: target.hostname,
        port: target.port,
        path: target.pathname,
        method: "POST",
        headers: { "content-type": "application/json", ...headers },
      },
      (res) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () =>
          resolve({
            status: res.statusCode,
            body: JSON.parse(Buffer.concat(chunks).toString("utf8")),
          }),
        );
      },
    );
    req.on("error", reject);
    req.end(raw);
  });
}

test("receiver echoes only a valid Axon ownership challenge", async () => {
  await withReceiver({ secret: "s".repeat(64) }, async (url) => {
    const challenge = "a".repeat(64);
    const response = await post(
      url,
      JSON.stringify({
        type: "axon.destination_verification",
        challenge,
      }),
    );
    assert.equal(response.status, 200);
    assert.deepEqual(response.body, { challenge });
    const invalid = await post(
      url,
      JSON.stringify({
        type: "axon.destination_verification",
        challenge: "bad",
      }),
    );
    assert.equal(invalid.status, 400);
  });
});

test("receiver verifies a signed callback before acknowledging it", async () => {
  const secret = crypto.randomBytes(32).toString("hex");
  const accepted = [];
  await withReceiver(
    { secret, onApprovedAction: async (event) => accepted.push(event.event_id) },
    async (url) => {
      const signed = signedEvent(secret);
      const response = await post(url, signed.raw, signed.headers);
      assert.equal(response.status, 202);
      assert.deepEqual(response.body, {
        accepted: true,
        event_id: "event-0123456789abcdef",
      });
      assert.deepEqual(accepted, ["event-0123456789abcdef"]);
    },
  );
});

test("receiver rejects tampering, stale signatures, and mismatched event IDs", async () => {
  const secret = crypto.randomBytes(32).toString("hex");
  await withReceiver({ secret }, async (url) => {
    const signed = signedEvent(secret);
    const tampered = await post(
      url,
      signed.raw.replace("safe-demo", "changed"),
      signed.headers,
    );
    assert.equal(tampered.status, 401);

    const mismatch = await post(url, signed.raw, {
      ...signed.headers,
      "x-axon-event-id": "other-event",
    });
    assert.equal(mismatch.status, 401);

    const staleTimestamp = String(Math.floor(Date.now() / 1000) - 301);
    const staleRaw = JSON.stringify({
      event_id: "stale-event",
      type: "action.approved",
      timestamp: Number(staleTimestamp),
      agent_id: "demo-agent",
      action_type: "api_call",
      content: { operation: "safe-demo" },
    });
    const stale = await post(url, staleRaw, {
      "x-axon-timestamp": staleTimestamp,
      "x-axon-event-id": "stale-event",
      "x-axon-signature": crypto
        .createHmac("sha256", secret)
        .update(staleTimestamp + "." + staleRaw)
        .digest("hex"),
    });
    assert.equal(stale.status, 401);
  });
});

test("callback verifier requires an exact signed approved event envelope", () => {
  const secret = crypto.randomBytes(32).toString("hex");
  const signed = signedEvent(secret);
  assert.equal(
    verifyCallback(signed.raw, signed.headers, secret).event_id,
    "event-0123456789abcdef",
  );
  assert.throws(
    () => verifyCallback(signed.raw + " ", signed.headers, secret),
    /INVALID_SIGNATURE/,
  );
});
