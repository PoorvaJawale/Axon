# Axon callback receiver starter

A dashboard destination must be an endpoint your app controls. Entering a website URL or a generic webhook inbox is not enough: the endpoint has to answer Axon's ownership challenge and accept signed callback POSTs.

This small Node receiver shows the protocol at `POST /axon`. It echoes verification challenges and verifies production callback signatures before acknowledging them. Its default handler only logs the event ID and action type; it does not execute email, payment, database, or other actions.

## Run locally

Requires Node.js 20 or newer.

```sh
node examples/callback-receiver/server.cjs
```

The local URL is `http://localhost:3000/axon`; it cannot be registered in Axon because destinations must use public HTTPS on port 443 and resolve to a public IPv4 address. Deploy this route behind your own HTTPS host first. Then enter its exact public URL, such as `https://your-domain.example/axon`, in **Settings → Dispatch destinations**.

## Verify ownership and save the secret

1. Deploy the receiver at the final public HTTPS URL.
2. Register that exact URL in Axon Settings, then click **Verify endpoint**.
3. The receiver echoes the challenge JSON automatically. Axon then shows a signing secret once.
4. Save that secret as the server-only `AXON_SIGNING_SECRET` environment variable and restart/redeploy the receiver. Never put it in browser code, source control, or a chat.
5. Keep the exact same URL in the later `execution_endpoint` request.

The challenge can be echoed before a signing secret is configured. Signed callbacks return a configuration error until the secret is set.

## What the receiver verifies

For each signed callback, the sample checks:

- `x-axon-timestamp` is recent (within five minutes).
- HMAC-SHA256 equals the hex `x-axon-signature`, computed over the exact raw request bytes prefixed by `timestamp.`.
- `x-axon-event-id` matches the signed JSON `event_id`.
- The event is a valid `action.approved` envelope.

Axon sends these callbacks only when a request uses `mode: "validate_and_dispatch"` and validation returns PASS. BLOCK is never dispatched. The test receiver's HTTP 202 means it accepted the event; it does not mean a downstream action ran.

## Connect your own action safely

Replace the default logging callback with your own handler. In production, make that handler durably enqueue the event and deduplicate by `event_id` in one transaction before returning 2xx. Then a worker can perform your email, database, or payment action using that system's own authorization and idempotency rules. Do not execute a side effect before signature validation, and do not acknowledge before durable acceptance.

A successful Axon delivery is not proof that your downstream action completed. Keep a delivery status and reconciliation path in your receiver.

## Endpoint requirements

Axon accepts HTTPS URLs on port 443 with no URL credentials, query, or fragment. The hostname must resolve to public IPv4 addresses. Axon rejects private/reserved addresses and redirects. The endpoint must accept POST requests with JSON and return a 2xx response within Axon's delivery timeout.

The receiver cannot make an arbitrary URL work by itself. A user who does not own an endpoint needs to deploy a handler like this first.
