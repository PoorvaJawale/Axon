# Third-party components

MIT applies to Axon-owned source. Third-party components retain their own terms. The source package does not vendor node_modules, container images or compiled third-party binaries; npm and Docker retrieve those components separately.

- Geist: SIL Open Font License 1.1; preserve `third_party/geist-OFL-1.1.txt` with distributed fonts.
- Lucide React: ISC, with Feather-derived icons under MIT; preserve the complete `third_party/lucide-LICENSE.txt` including both notices.
- npm dependencies: exact versions and declared licenses are recorded in `third_party/npm-inventory.json`. Metadata is an inventory, not a substitute for component license text or obligations when redistributing a compiled bundle. LGPL/MPL and other licenses in optional/transitive build dependencies are not relicensed by Axon.
- n8n and its runner are separate runtime prerequisites, not MIT components or bundled images. The pinned version uses the Sustainable Use License and separate enterprise exceptions: https://github.com/n8n-io/n8n/blob/n8n%402.45.7/LICENSE.md . Current use-case guidance: https://support.n8n.io/article/can-i-use-your-license-for-my-use-case . Customer editing/configuration of n8n workflows, embedding and hosting n8n as a service require separate evaluation. This repository does not grant an n8n commercial license.
- PostgreSQL, Node.js, Docker and hosted providers retain their own licenses/service terms. Install and review their upstream distributions independently.

Before distributing a built image/application that includes third-party code or binaries, collect the exact installed license/NOTICE files, review source-offer and modification requirements where relevant, and recheck the final artifact. This source-only inventory does not certify arbitrary downstream bundles.
