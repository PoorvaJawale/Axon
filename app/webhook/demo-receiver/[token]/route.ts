import { query } from "@/lib/db";
import { verifyEnvelope } from "@/backend/n8n/policy.cjs";
import {
  canonicalDemoReceiverUrl,
  demoChallengeReply,
  isDemoActionEvent,
} from "@/backend/operations/demo-receiver.cjs";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > 16_384)
    return Response.json(
      { error: "PAYLOAD_TOO_LARGE" },
      { status: 413, headers: { "Cache-Control": "no-store" } },
    );

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json(
      { error: "INVALID_JSON" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const challengeReply = demoChallengeReply(body);
  if (challengeReply)
    return Response.json(challengeReply, {
      headers: { "Cache-Control": "no-store" },
    });
  if (
    body &&
    typeof body === "object" &&
    "type" in body &&
    body.type === "axon.destination_verification"
  )
    return Response.json(
      { error: "INVALID_CHALLENGE" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );

  let destinationUrl: string;
  try {
    destinationUrl = canonicalDemoReceiverUrl(new URL(request.url).pathname);
  } catch {
    return Response.json(
      { error: "NOT_FOUND" },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  const destinations = await query<{ signing_secret: string }>(
    "SELECT signing_secret FROM axon_security.callback_destinations WHERE url=$1 AND verified_at IS NOT NULL LIMIT 2",
    [destinationUrl],
  );
  if (destinations.length !== 1)
    return Response.json(
      { error: "NOT_FOUND" },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );

  let event: unknown;
  try {
    event = verifyEnvelope(raw, {
      "x-axon-timestamp": request.headers.get("x-axon-timestamp") || "",
      "x-axon-event-id": request.headers.get("x-axon-event-id") || "",
      "x-axon-signature": request.headers.get("x-axon-signature") || "",
    }, destinations[0].signing_secret);
  } catch {
    return Response.json(
      { error: "INVALID_SIGNATURE" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (!isDemoActionEvent(event))
    return Response.json(
      { error: "DEMO_RECEIVER_ACCEPTS_SYNTHETIC_EVENTS_ONLY" },
      { status: 422, headers: { "Cache-Control": "no-store" } },
    );

  const demoEvent = event as { event_id: string };
  return Response.json(
    {
      status: "received",
      event_id: demoEvent.event_id,
      demo: true,
      executed: false,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
