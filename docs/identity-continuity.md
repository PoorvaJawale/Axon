# Account continuity between Clerk instances

Clerk migration creates new user IDs. Axon keeps existing PostgreSQL owners, usage counters, API keys, callbacks, privacy obligations and subscription notes under their original stable owner IDs. Current destination IDs are used only for Clerk user/metadata operations.

## Default and activation

When both migration variables are unset, authenticated ownership behaves as before. Partial or malformed configuration fails closed. Activation requires:

- AXON_IDENTITY_MIGRATION_ISSUER: exact HTTPS origin of the destination Frontend API.
- AXON_IDENTITY_MIGRATION_MAP: a JSON array of objects with clerkUserId and accountOwnerId. Use only independently verified destination/source pairs. Real mappings are private operator configuration, never source files.
- NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY must encode the same destination host. The backend/frontend key pair must be verified separately before deployment.

Sessions must have the exact verified destination issuer. Never derive ownership from an email, request parameter, client-editable metadata or an unchecked external_id. Mappings reject duplicate subjects/owners, self mappings and chains/cycles. Unmapped destination users retain their own ownership; old source identities cannot authenticate as unmapped destination owners.

## Account and payment paths

Account routes use the stable owner for SQL and rate limits. Key provisioning uses the current Clerk user to verify email and update metadata, and the stable owner to find existing keys/quotas. A new Clerk identity must not create a new Free allowance for the same account.

Subscribe, activation, subscription status/history and cancellation use current Clerk metadata with stable database/payment-note ownership. New subscription notes retain the stable owner. Signed provider webhooks verify canonical subscription ownership, resolve the stable owner back to its current Clerk user and preserve actual paid-period boundaries. A subscription's overall end date does not establish the paid period.

The explicit privacy-delete operator uses the same inverse mapping for Clerk deletion while database work and deletion-ledger tombstones continue to reference the stable owner. All existing dry-run, approval, provider/backup-retention, work-drain and paid-period gates remain required. Configure the same reviewed mapping and matching Clerk instance in the operator environment. No real deletion is part of an identity migration.

## Required rollout evidence

1. Verify both instance/key pairs and domains. Inventory source identities and affected SQL/provider references without logging personal values or secrets.
2. Run the migration export/dry run with explicit source/destination key selection. Check warnings and reconfirm destination counts. Do not skip legal or identifier checks to force success.
3. Obtain approval before an actual import. Preserve source records and verified identifiers/metadata; inspect returned destination external_id against the source IDs and reject collisions.
4. Prepare the private mapping and test both identities against existing records. Resolve active jobs/reservations and canonical paid-period ownership through authorized read-only operator access. Do not broaden the web database role.
5. Reconcile source/destination counts immediately before cutover so new source signups are not omitted. Verify Google/OAuth production credentials with a controlled login; public enabled flags are insufficient.
6. Obtain approval for paired-key/config cutover. Deploy the reviewed revision and test signup/login, isolation, existing keys/usage/callbacks, recovery and payments on the final domain. Use controlled accounts; no unnecessary real charges or cancellations.
7. Keep rollback keys/config protected. No schema/owner rewrite is needed: rollback restores the prior paired keys and removes both migration variables together. New production accounts created after cutover require separate continuity review before rollback; do not assume they exist in development.

Keep migration profiles/mappings in ignored private storage, with reviewed retention and encrypted recovery custody. Never publish exports or key values. Do not undo an import by deleting users unless separately authorized after checking intervening sign-ins/activity.
