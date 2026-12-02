# Axon — source-only self-hosting candidate

AI output/action validation with a Clerk-authenticated dashboard, PostgreSQL account quotas and fixed n8n validation workflows. Axon-owned code is MIT; read LICENSE, THIRD_PARTY_NOTICES.md and ASSET_NOTICES.md. Dependencies and container runtimes have their own terms.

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
