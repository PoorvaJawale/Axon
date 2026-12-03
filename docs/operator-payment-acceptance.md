# Read-only payment plan acceptance

While signed in to the deployed Axon site, open `/webhook/razorpay-subscribe` in a normal browser tab. An ordinary browser navigation uses GET and does not start checkout. Do not submit a POST for this check.

The handler authenticates the session, applies a shared account limit of three checks per five minutes and a global limit of twenty per minute, and makes one GET to the configured Razorpay plan. It requires the expected plan identity, 79,900 paise (INR 799), monthly period and interval one. Production rejects Test Mode credentials. Responses are private/no-store, and provider redirects, malformed/oversized bodies and lookup failures fail closed.

A successful response has `verified: true`, `readOnly: true`, `mode: "live"`, `currency: "INR"`, `amountPaise: 79900`, `period: "monthly"`, `interval: 1` and a verification timestamp. The response omits keys, plan IDs, subscription IDs and customer details. Test/Preview environments can report `mode: "test"`; this is not evidence of Live pricing.

This uses existing server-side credentials. Do not copy secrets into chat or regenerate keys for the check. The GET performs no provider writes, subscription creation, charge, cancellation, entitlement update or usage reset. Normal database throttling counters are recorded.

Record the actual timestamp and sanitized result only after it runs in Production. A successful preview or automated fixture does not establish that the Live provider lookup passed. This endpoint also does not establish webhook delivery, paid-period correctness or successful checkout activation.

If the result is UNAUTHORIZED, sign in first. If RATE_LIMITED, wait rather than refreshing repeatedly. PLAN_UNAVAILABLE means the read failed; PLAN_MISMATCH means the configured plan did not match the offer. Do not pay again to diagnose either result.
