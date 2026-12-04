# Axon

AI output/action validation with a Clerk-authenticated dashboard, PostgreSQL account quotas and fixed n8n validation workflows. Axon-owned code is MIT; read LICENSE, THIRD_PARTY_NOTICES.md and ASSET_NOTICES.md. Dependencies and container runtimes have their own terms.

## n8n workflows

The importable n8n backend is included in this repository. Open the [workflow guide](backend/workflows/README.md) or download the individual JSON exports:

| Workflow | File | Purpose |
|---|---|---|
| Validation API | [validationproject.hardened.json](backend/workflows/validationproject.hardened.json) | Authenticated proposed-action validation, including async job submission |
| Background worker | [background-worker.hardened.json](backend/workflows/background-worker.hardened.json) | Queued validation and callback processing with recovery |
| Validation status | [validation-status.hardened.json](backend/workflows/validation-status.hardened.json) | Owner-scoped async status lookup |

All three exports are inactive and contain no credential bindings. Configure your own database/model credentials before publishing them in a private development stack. The frontend supplies the dashboard, account, API-key and payment routes; the workflows are the validation backend, not the entire hosted application.

Regenerate the exports with `npm run backend:generate` and verify them with `npm run backend:check`. See [self-hosting](docs/self-hosting.md) for the complete setup and acceptance requirements.

## Setup

Read docs/self-hosting.md and backend/staging/README.md. Use Node.js 22/24 and dedicated development provider accounts. Never copy hosted Axon credentials, production records or payment settings.

```sh
npm ci
npm run backend:generate
npm run backend:check
npm test
npm run lint
npm run typecheck
npm audit
npm run build
```

This package excludes private/operator deployment, backup and deletion tools and their four operator-specific test suites. The full repository CI covers those separately. All tests included here must pass independently. The default workflows are inactive; configure your own native credentials and keep the n8n editor private. PostgreSQL 17 local development is not production-18 parity or a production TLS template.

The package contains no node_modules, compiled distribution, container image, secret environment file, customer data or Git history. SOURCE_MANIFEST.json records exact file hashes; it is a review candidate, not publication approval or an authenticity signature. A build does not prove provider-backed login, model accuracy, payment readiness, licensing compliance of downstream binaries or an availability guarantee.

See CONTRIBUTING.md and SECURITY.md. Review identity continuity before changing authentication instances. Complete deployment-specific signup/recovery, tenant separation, provider, TLS, payment, restore and incident acceptance before exposing a production service.

