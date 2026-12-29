/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const {
  canonicalDemoReceiverUrl,
  demoActionBody,
  demoChallengeReply,
  isDemoActionEvent,
  isDemoReceiverPath,
  isDemoReceiverUrl,
} = require("../backend/operations/demo-receiver.cjs");
const { signedEnvelope, verifyEnvelope } = require("../backend/n8n/policy.cjs");

const env = { AXON_PUBLIC_SITE_URL: "https://guardwithaxon.com" };

test("demo endpoint accepts only a random token path on Axon's canonical HTTPS origin", () => {
  const path = "/webhook/demo-receiver/" + "a".repeat(32);
  assert.equal(isDemoReceiverPath(path), true);
  assert.equal(
    canonicalDemoReceiverUrl(path, env),
    "https://guardwithaxon.com" + path,
  );
  assert.equal(
    isDemoReceiverUrl("https://guardwithaxon.com" + path, env),
    true,
  );
  assert.equal(isDemoReceiverPath("/webhook/demo-receiver/short"), false);
  assert.equal(
    isDemoReceiverUrl("https://other.example" + path, env),
    false,
  );
});

test("verification responds with only a valid Axon challenge", () => {
  const challenge = randomBytes(32).toString("hex");
  assert.deepEqual(
    demoChallengeReply({
      type: "axon.destination_verification",
      challenge,
    }),
    { challenge },
  );
  assert.equal(
    demoChallengeReply({
      type: "axon.destination_verification",
      challenge: "not-a-challenge",
    }),
    null,
  );
  assert.equal(demoChallengeReply({ type: "other", challenge }), null);
});

test("signed synthetic callback is accepted while other event payloads are rejected", () => {
  const secret = randomBytes(32).toString("hex");
  const requestId = randomBytes(16).toString("hex");
  const now = Math.floor(Date.now() / 1000);
  const signed = signedEnvelope(
    { request_id: requestId, body: demoActionBody() },
    { verdict: "PASS" },
    secret,
    now,
  );
  const event = verifyEnvelope(signed.bytes, signed.headers, secret, now);
  assert.equal(isDemoActionEvent(event), true);
  assert.equal(isDemoActionEvent({ ...event, content: "anything else" }), false);
  assert.equal(
    isDemoActionEvent({
      ...event,
      content: { demo: true, purpose: "axon-callback-delivery-check", extra: true },
    }),
    false,
  );
});
