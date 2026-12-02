# Self-hosting preparation

Status: development setup guide; complete production self-hosting acceptance is pending. Axon-owned source now has an owner-approved MIT license in LICENSE. See the release review and third-party terms before redistributing dependencies or assets.

## Architecture and prerequisites

Use Node.js 22 or 24 and npm with the committed lockfile. Full local integration also requires Docker Desktop/Compose, adequate disk space and separate development Clerk/Razorpay accounts. Native n8n credentials and any model usage require separately configured provider access. Provider/hosting charges are separate from the source license.

Next.js serves the public/authenticated UI and account/payment routes. PostgreSQL owns accounts, quotas and durable jobs. n8n plus a matching external runner performs validation/background processing. Self-hosters provide their own domain, TLS, database, authentication, mail and optional billing arrangements.

## Source-only checks

From a fresh clone:

```sh
npm ci --ignore-scripts
npm run backend:generate
node scripts/check-workflows.cjs
npm test
npm run lint
npm run typecheck
```

The ignore-scripts install checks the locked dependency tree without package lifecycle hooks. Review hooks and runtime needs before choosing a deployment install. Ordinary provider-free tests use fixtures and do not require production credentials. Never substitute production environment files merely to satisfy a check.

## Local integration stack

Read backend/staging/README.md and inspect backend/staging/compose.yaml before starting services. The compose file pins n8n and runner to matching 2.45.7 image digests, PostgreSQL 17 and loopback ports 55432/5688. Historical README entries describe earlier tested versions; they are not current configuration.

```sh
node scripts/local-staging.cjs prepare
node scripts/local-staging.cjs start
node scripts/local-staging.cjs status
```

Prepare generates local secrets under ignored .cache/staging and validates configuration. Do not print/share those files. Initialization is once-only and does not upgrade an existing database. The baseline, functions, migrations and role grants must all be present. Bootstrap now reads backend/schema/baseline.sql and baseline-functions.sql, with no operational inspection-folder dependency. Never apply an empty-database baseline over an existing database. Run npm run backend:generate without a legacy input folder to regenerate the three inactive hardened workflows from the committed template/policy source. Historical reference files remain outside the default generated manifest and must not be activated. Full native n8n/provider setup still requires acceptance.

Native n8n owner creation, credential binding and workflow import/publication require separate setup. Hardened exports ship inactive. Never publish historical reference workflows as a shortcut. Keep the editor private and execution payload retention bounded. Do not copy Axon's Railway service IDs, TCP route, provider credentials or production records.

## Authentication and frontend

Use a dedicated Clerk development application. scripts/staging-frontend.cjs prepare/check/start uses localhost:3101 and requires local staging configuration. Enter secrets locally into its ignored frontend.env, never in chat or Git. Keep Gmail disabled and billing blank unless intentionally testing with dedicated Razorpay Test Mode configuration.

For production, use your owned HTTPS origin in AXON_PUBLIC_SITE_URL, paired production Clerk keys after an identity-continuity review, a restricted database login and sslmode=verify-full with a trusted CA. The staging HTTP/no-TLS compose network is not a production template. Never disable production certificate verification to reuse it.

## Backend and provider acceptance

Use separate web and validator roles; apply migrations/grants only to a reviewed isolated database first. Configure n8n native PostgreSQL credentials, matching external runner, allowlisted Node builtins and blocked Code-node environment access. Model tests may incur provider charges. Fixed Axon workflows and native credentials still need actual import and request verification; JSON syntax checks alone are insufficient.

When billing is intentionally enabled, use a dedicated INR monthly test plan and complete sandbox ownership, webhook signature/replay, activation and cancellation acceptance. Do not create live payments to test configuration. Production seller/tax/provider obligations depend on your deployment.

## Before exposing a deployment

Verify signup/recovery, tenant isolation, sync/async validation, callbacks, quota boundaries, billing if enabled, final-domain URL settings, retention and incident ownership. Authenticate all required encrypted backups, perform an isolated restore/deletion reconciliation, verify offsite transfer and separate key recovery. Document rollback without resetting quotas or restoring over customer data. No turnkey production self-hosting claim is made yet.

## Review status — 2 December 2026

This change adds the approved MIT license, portable schema/bootstrap and reproducible inactive workflow generation. It preserves the production identity-continuity implementation. Source regeneration and database migration tests are synthetic; a real provider-backed installation is still a separate acceptance gate.

A clean install exposed a critical development-only cross-spawn advisory (GHSA-ghv9-86vm-4v8m). The lockfile now selects compatible patched cross-spawn 7.1.2. Production dependency audit was clear; seven moderate development-tool findings involving minimatch/typescript-eslint still need a separately reviewed update. Do not call the full dependency or source/history/asset audit complete.
