# Contributing to Axon

Discuss substantial changes in an issue before implementation. Submit focused pull requests describing the problem, behavior and relevant verification. Read AGENTS.md and the installed Next.js guides before framework changes.

Use Node.js 22 or 24 and the committed lockfile. Run `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm audit` and `npm run build`. Regenerate/check hardened workflows when changing backend policy. Use synthetic data and dedicated development providers; provider calls may incur charges.

Never commit secrets, environment files, cookies, customer payloads, migration profiles, recovery keys or backups. Keep tenant ownership, quota accounting, webhook signatures/replay checks and verified production TLS intact. Report security issues using SECURITY.md, not public issues.

Contribute only material you created or have permission to contribute under the repository's MIT terms. Preserve third-party notices and identify dependencies or copied material. No separate CLA or patent promise is introduced by this guide.

Be respectful, avoid harassment and private-information disclosure, and keep discussions technical. Poorva Kiran Jawale maintains the project and may moderate project spaces. Contact the security inbox privately for sensitive conduct concerns; no response-time guarantee is offered.
