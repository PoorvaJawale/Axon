# Privacy worker deployment

The website records authenticated requests. A dedicated worker processes the queue with maintenance privileges; the website never receives deletion privileges. Existing requests made under the support-review wording only notify support. Automatic fulfillment requires a new explicit submission with `automation_requested=true`.

1. Apply `backend/migrations/012_privacy_automation.sql` after backup and staging checks.
2. Deploy the worker from the reviewed source into the approved `D:\axon-frontend` workspace. The existing encrypted deletion ledger and separate recovery key must be present there. This worker is not suitable for Vercel's temporary filesystem.
3. Provide `AXON_MAINTENANCE_DATABASE_URL` with verified TLS, `CLERK_SECRET_KEY`, identity migration configuration where applicable, `GMAIL_USER`, `GMAIL_APP_PASSWORD`, and `CONTACT_SALES_TO` through the existing private environment mechanism. Deletion also requires the existing Razorpay operator configuration when subscriptions exist.
4. Confirm provider and backup retention configuration before setting `AXON_PRIVACY_RETENTION_REVIEWED=true`. Do not set this flag merely to bypass the check.
5. Schedule `node scripts/privacy-worker.cjs` through an available persistent worker or operating-system scheduler. Each invocation handles at most ten requests. A database session lock prevents overlapping processors. Do not use a public HTTP trigger or place credentials in task arguments. The computer and scheduler must be available; a schedule does not guarantee an execution interval.
6. Test a synthetic export, closed/free account deletion, failed email, partial identity deletion and recovery reconciliation. Check the private queue's `last_error`; errors never print customer data or child-process output.
7. Enable `AXON_PRIVACY_AUTOMATION_ENABLED=true` on the website only after the worker is operating and staging acceptance is complete.

Exports contain the current identity profile and the existing application database export. Secrets are excluded. The temporary encrypted artifact is removed after processing. Up to 8 MiB of encrypted export is accepted for email delivery; larger exports remain pending for secure bulk handling. Payment-provider records and support correspondence require separate collection. Email is sent only to the current verified primary identity address, not an address supplied by the browser. SMTP acceptance does not prove inbox delivery; retry after an ambiguous acceptance can duplicate a message, using the same message ID.

Deletion reuses the existing subscription-closure checks, key revocation, three-minute drain, independent encrypted recovery receipt, transactional application deletion and retryable Clerk identity deletion. Open subscriptions, ambiguous checkout, active validation work or unavailable recovery storage prevent deletion. Completion notification is retryable after the login is removed. A minimal deletion receipt remains; backups and independently held provider/billing records are governed by retention configuration, not erased by a PostgreSQL deletion.

The worker has not been enabled or scheduled by adding these source files. Production migration, environment configuration, staging acceptance and deployment are required before automatic processing is live.
