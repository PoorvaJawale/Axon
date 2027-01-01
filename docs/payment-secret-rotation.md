# Planned Razorpay credential rotation

Keep the existing `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in the website environment during the overlap. Add the verified new pair as `RAZORPAY_API_KEY_ID` and `RAZORPAY_API_KEY_SECRET`. Both override fields are required together; partial configuration fails closed.

All website provider API calls and the build preflight use the new pair. Checkout signature verification accepts both the preserved secret and the new secret, while retaining subscription ownership and paid-period checks. The worker uses its ordinary `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` fields with the new pair. The separate webhook secret, existing subscriptions and plan are unchanged.

Verify the existing Live plan with a read-only provider request, deploy, then check signed-in pricing and payment history without creating a payment. Before retiring the old provider secret, confirm every integration has moved to the new pair. After the overlap and outstanding checkout callbacks have cleared, remove the old signing secret from the website environment and redeploy. Retiring a secret requires a deliberate follow-up; deployment does not revoke it automatically.

If deployment fails while the old credential is still active, retain or roll back to the previous ready deployment. Do not revoke the old secret during troubleshooting.

Provider guidance: https://razorpay.com/docs/payments/dashboard/account-settings/api-key-secrets
