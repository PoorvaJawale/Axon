/* eslint-disable @typescript-eslint/no-require-imports */
const http = require("node:http");
const crypto = require("node:crypto");

const MAX_BODY_BYTES = 16_384;
const ACTION_TYPES = new Set([
  "email_send",
  "db_write",
  "payment",
  "live_chat",
  "api_call",
  "internal_reasoning",
]);

function json(res, status, value) {
  const body = JSON.stringify(value);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "content-length": Buffer.byteLength(body),
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error("PAYLOAD_TOO_LARGE"), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function verifyCallback(raw, headers, secret, now = Math.floor(Date.now() / 1000)) {
  if (typeof secret !== "string" || secret.length < 32)
    throw Error("SIGNING_SECRET_MISSING");
  const timestamp = String(headers["x-axon-timestamp"] || "");
  const eventId = String(headers["x-axon-event-id"] || "");
  const signature = String(headers["x-axon-signature"] || "");
  if (
    !/^[0-9]{10}$/.test(timestamp) ||
    Math.abs(now - Number(timestamp)) > 300 ||
    !/^[a-f0-9]{64}$/.test(signature)
  )
    throw Error("INVALID_SIGNATURE");

  const expected = crypto
    .createHmac("sha256", secret)
    .update(timestamp + "." + raw, "utf8")
    .digest();
  const received = Buffer.from(signature, "hex");
  if (
    received.length !== expected.length ||
    !crypto.timingSafeEqual(expected, received)
  )
    throw Error("INVALID_SIGNATURE");

  const event = JSON.parse(raw);
  const expectedKeys = [
    "action_type",
    "agent_id",
    "content",
    "event_id",
    "timestamp",
    "type",
  ];
  if (
    !event ||
    Array.isArray(event) ||
    typeof event !== "object" ||
    Object.keys(event).sort().join(",") !== expectedKeys.sort().join(",") ||
    event.type !== "action.approved" ||
    typeof event.event_id !== "string" ||
    event.event_id !== eventId ||
    event.timestamp !== Number(timestamp) ||
    typeof event.agent_id !== "string" ||
    !ACTION_TYPES.has(event.action_type) ||
    event.content === null ||
    !["string", "object"].includes(typeof event.content)
  )
    throw Error("INVALID_EVENT");
  return event;
}

function createReceiver({ secret = process.env.AXON_SIGNING_SECRET, onApprovedAction } = {}) {
  return http.createServer(async (req, res) => {
    const requestUrl = new URL(req.url || "/", "http://localhost");
    if (requestUrl.pathname !== "/axon" || requestUrl.search) {
      json(res, 404, { error: "NOT_FOUND" });
      return;
    }
    if (req.method !== "POST") {
      json(res, 405, { error: "METHOD_NOT_ALLOWED" });
      return;
    }

    let raw;
    try {
      raw = await readBody(req);
    } catch (error) {
      if (!res.destroyed && !res.writableEnded)
        json(res, error.status || 400, { error: error.message || "INVALID_BODY" });
      return;
    }

    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      json(res, 400, { error: "INVALID_JSON" });
      return;
    }

    if (
      body &&
      !Array.isArray(body) &&
      typeof body === "object" &&
      body.type === "axon.destination_verification"
    ) {
      if (
        Object.keys(body).length !== 2 ||
        typeof body.challenge !== "string" ||
        !/^[a-f0-9]{64}$/.test(body.challenge)
      ) {
        json(res, 400, { error: "INVALID_CHALLENGE" });
        return;
      }
      json(res, 200, { challenge: body.challenge });
      return;
    }

    let event;
    try {
      event = verifyCallback(raw, req.headers, secret);
    } catch (error) {
      const status = error.message === "SIGNING_SECRET_MISSING" ? 503 : 401;
      json(res, status, { error: error.message || "INVALID_CALLBACK" });
      return;
    }

    try {
      if (onApprovedAction) await onApprovedAction(event);
      else
        console.log("Verified callback received", {
          event_id: event.event_id,
          action_type: event.action_type,
        });
    } catch {
      json(res, 503, { error: "ACTION_NOT_ACCEPTED" });
      return;
    }
    json(res, 202, { accepted: true, event_id: event.event_id });
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  createReceiver().listen(port, "0.0.0.0", () => {
    console.log("Axon callback receiver listening on port " + port);
  });
}

module.exports = { createReceiver, verifyCallback };
