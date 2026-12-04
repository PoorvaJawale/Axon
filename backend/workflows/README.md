# Axon n8n workflows

These are the three importable validation-backend workflows used by the open-source self-hosting setup. They are generated from committed source and ship inactive without native credential bindings.

## Choose the correct files

| Import this file | Entry point | Responsibility |
|---|---|---|
| [validationproject.hardened.json](validationproject.hardened.json) | POST webhook path `validate` | Authenticate the Axon API key, validate a proposed action and handle synchronous results or queued jobs |
| [background-worker.hardened.json](background-worker.hardened.json) | Scheduled worker and recovery triggers | Process queued validation/callback work and recover interrupted jobs |
| [validation-status.hardened.json](validation-status.hardened.json) | GET webhook path `validation-status` | Return async validation status within the caller's account scope |

The [manifest](manifest.json) records the generated JSON hashes. The `reference/` directory contains historical exports and is not part of the default generated manifest. Do not import or activate those historical files for a new installation.

## Download and import

1. Open each linked JSON file in GitHub and use its Raw/download control, or use the files in a local clone/source package under `backend/workflows/`.
2. Follow the [self-hosting guide](../../docs/self-hosting.md) and [local stack guide](../staging/README.md) to prepare a separate development database, n8n editor and matching external runner.
3. In your private n8n editor, choose the workflow menu's **Import from File** option and import each of the three JSON files. Menu wording may vary by n8n version. Leave all workflows inactive during setup.
4. Create your own native PostgreSQL credential with the documented restricted validator role. Bind it to the PostgreSQL nodes in all three workflows.
5. Add your own development model-provider credential and verify compatibility with the configured model. Provider usage is billed separately from the MIT source license.
6. Run malformed-input and invalid-key checks before model-backed tests. Configure the worker, callback checks and status route before publishing the workflows for controlled integration tests.

The JSON files do not include Axon's hosted credentials or customer data. Keep execution payload retention bounded and the n8n editor private. Local Docker networking/no-TLS examples do not configure production TLS for you.

## Rebuild and check

From the repository root:

```sh
npm ci --ignore-scripts
npm run backend:generate
npm run backend:check
node --test tests/source-release.test.cjs tests/source-package.test.cjs
```

The generator reads [build-workflows.cjs](../n8n/build-workflows.cjs), the [validation template](../n8n/templates/validation.json) and shared policy/instruction sources under `backend/n8n/`. The default generation path does not require historical exports. Hash, syntax and connection checks do not replace actual n8n import and provider-backed acceptance.

## How this fits the application

Next.js supplies the landing pages, documentation, authenticated dashboard, API-key management and optional billing routes. PostgreSQL owns account quotas and durable validation jobs. These n8n workflows supply the validation/status/worker backend. Use the complete [self-hosting instructions](../../docs/self-hosting.md) for a working application rather than importing the workflows alone.

Axon-owned source is covered by the root [MIT license](../../LICENSE). n8n and other dependencies keep their own licenses and terms; Axon's MIT license does not relicense n8n.
