# Source-release audit — 2 December 2026

Status: reviewed preparation candidate; merge and final release publication approvals remain pending. This is not paid-launch acceptance or blanket legal/security certification.

## Scope and rights

Axon-owned code uses the approved MIT license (2026 Poorva Kiran Jawale). Poorva confirmed the Axon artwork was created/generated for Axon with no borrowed artwork, and approved axonapi2026@gmail.com as the monitored private security-report contact. The emblem, app icon, apple icon and rendered favicon were visually checked. Unused starter SVGs and logo/concept/master images are excluded from the source package. Owner-attested asset provenance is not an independent trademark search.

Actual Geist OFL and Lucide ISC/Feather MIT license files are preserved under third_party. The locked dependency inventory contains 475 entries, each with a declared license. It includes development/optional components and is metadata, not an assertion that all such components are bundled. The source artifact contains no node_modules, compiled third-party distribution or container images. See THIRD_PARTY_NOTICES.md for downstream binary redistribution limits and external runtime terms.

n8n 2.45.7 and its runner remain separate Sustainable Use License prerequisites, with enterprise exceptions; they are not relicensed under MIT. Axon's reviewed frontend/API provides fixed operator-owned validation workflows, not a customer workflow editor. That architecture appears consistent with the fixed-output scenario in n8n's current FAQ; this is an architectural inference, not specific-use permission. Reassess if customers gain workflow editing/configuration, embedding or n8n-as-a-service access. Sources: [pinned license](https://github.com/n8n-io/n8n/blob/n8n%402.45.7/LICENSE.md), [official use-case FAQ](https://support.n8n.io/article/can-i-use-your-license-for-my-use-case), [Geist upstream OFL](https://github.com/vercel/geist-font/blob/main/OFL.txt).

## Dependency and history checks

The compatible typescript-eslint family update selects 8.74.0 with nested minimatch 11.0.10. A clean install reports zero findings in the full npm audit; production dependency audit is clear as well. The prior cross-spawn 7.1.2 patch remains. This evidence is time/revision-specific, not a future guarantee.

At merged baseline 85f979e3a45efec96601679fb1bb908d9ae278ca, the refreshed targeted history scan checked 568 text blob versions, excluded ten binary versions, skipped no oversized blobs and found no matches for its Clerk-secret/private-key/AWS-key patterns. The source packager also checks its selected contents. Such patterns may miss encoded, unfamiliar or semantically private values. Operational records and Git history are excluded from the artifact; existing public history is not rewritten or erased by this work.

## Clean setup and runtime evidence

- Full repository: 121 tests passed; source package: 111 included tests passed independently. Four backup/deletion operator-specific suites remain in the full repository and are deliberately absent from the source package.
- Fresh standalone D: directory: exact lockfile install without lifecycle hooks, lint, type checking and production build passed. No parent workspace modules or private environment files were copied. Payment preflight correctly skipped absent billing configuration; this does not establish payment readiness.
- A new isolated Docker project bootstrapped the empty PostgreSQL 17 database, schema/functions, migrations and restricted roles. Free/Pro concurrent quota and idempotent refund tests passed; web cannot reset Free usage and validator cannot change billing.
- Native n8n/runner 2.45.7 digest-pinned imports: all three hardened workflows imported; a local-only native PostgreSQL credential was bound. A local runtime probe verified allowed crypto/dns/https/url modules, denied filesystem access and successfully queried the empty database. The validation webhook rejected an invalid API key with HTTP 401 before model evaluation.
- No model or payment calls were made. No production deployment, customer mutation or provider settings were part of this drill. Temporary audit containers were stopped; only fresh synthetic local evidence remains.
- PostgreSQL 17 development testing is not PostgreSQL 18 production parity. Dedicated model/Clerk/payment credentials, verified production TLS and full provider lifecycle acceptance remain deployment-specific gates under the product/operations workstreams.

## Reviewed artifact

The allowlisted builder rejects forbidden environment/cache/history paths, linked source/output ancestry, credential-like content, stale dependency inventory and overwriting an existing candidate. Per-file hashes and negative boundary tests cover the selected files. A pure generic health-alert state machine is included; private backup/deletion operators, operational records and owner-specific deployment tools are excluded.

The current review ZIP has 164 entries (163 source files plus SOURCE_MANIFEST.json), SHA-256 `4e408aebb294654d07e80722c5e107a05f8811b9ac2b807b1c7ffd0940584ff6`. ZIP integrity and every source hash were checked. The candidate records its base revision and uncommitted-review state. No tag, GitHub Release or upload has occurred. After approval/merge, regenerate and verify the final artifact from the exact clean revision before requesting publication approval; its manifest/archive hash will differ when revision metadata changes.

## Remaining owner gates

Review the concrete PR and asset/notices/source scope, approve the merge, then review the regenerated exact-revision release artifact and approve its tag/publication. No new security response SLA, provider commercial permission, production self-hosting guarantee or paid-launch approval is created here.
