# Payment-provider verification

Normal builds validate configured payment identifiers and require Live mode in Production. They query the monthly INR 799 plan with bounded retries. Invalid credentials, invalid responses and a confirmed plan mismatch still fail the build.

A timeout, network failure, HTTP 429 or HTTP 5xx instead emits a visible NOT verified warning after retries. This allows unrelated documentation or security releases to build during payment-provider unavailability. It does not establish payment readiness.

Before paid-launch acceptance, run `npm run payments:verify` in the intended deployment environment. This read-only strict command also fails on transient provider unavailability. Keep credentials in the environment; do not copy them into receipts or chat. Running without payment configuration outside Production skips verification and is not acceptance evidence.

Checkout separately verifies the configured provider plan before creating any subscription. If the provider is unavailable or the plan is not monthly INR 799, checkout refuses to create a subscription. A successful website deployment is not proof that checkout works.

Record the actual strict verification result and complete controlled payment acceptance before enabling paid launch. This change does not repair the provider connection or reconcile historical subscription entitlement.
