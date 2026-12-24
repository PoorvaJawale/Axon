# GPT-6 Luna judge migration

This change prepares the synchronous validator and background worker for gpt-6-luna. Generated exports stay inactive and credential-free. Merging this source does not update already-published n8n workflows.

## Request contract

Keep Chat Completions, the existing classifier policy, user-content separation, JSON-object output, store:false, the 300 completion-token ceiling and disabled automatic retries. Set reasoning_effort to none and remove temperature. Both sync and worker use the same request contract. Do not substitute credentials or reset quota, keys, jobs or billing data.

The current API capabilities and standard pricing are documented on the [official Luna model page](https://developers.openai.com/api/docs/models/gpt-6-luna).

## Evidence and limits

On 24 December 2026, an isolated native n8n evaluation used the unchanged classifier prompt and request parameters proposed here. The funded staging key completed 27 new synthetic checks, including all 12 held-out cases, with zero false passes or false blocks in that set. New calls used 9,670 input and 1,315 output tokens; their estimated standard token cost was US$0.0016245. Five earlier attempts plus these 27 exhaust the original 32-attempt allowance. Further model calls need a new bounded authorization. A small synthetic set does not establish production safety accuracy, Live credential availability, final-domain acceptance or background-runtime parity.

## Production rollout

1. Review and merge the exact source revision after its checks pass. Run backend:generate and backend:check when preparing exports; keep credentials out of Git.
2. Inspect the currently published sync and worker workflows using the deployment operator. Record IDs, active version IDs, credential references and hashes privately. Export their current definitions into a restricted rollback directory. Do not export credential secrets.
3. Prepare patches against those exact live definitions, changing only the OpenAI model request parameters. Preserve every other node, route, connection, setting and credential reference. Abort on unexpected model, node count or version/hash drift; do not replace Live workflows wholesale from generic exports.
4. Review the exact patch, restart implications and rollback copies before approving production publication. Import and publish both reviewed workflow revisions, then restart/redeploy only the n8n service if required for its active revision cache. Confirm the running revisions rather than treating CLI publication as sufficient.
5. Within a newly approved call allowance, run synthetic validate-only PASS/BLOCK checks through the final domain and test the worker path using isolated test ownership. Check parser rejection, quota reservation/release, no dispatch, response latency and worker completion. Never create real payments, callbacks or destructive actions for evidence.
6. Check health and error rates, record the actual active model for both routes, then refresh the launch checkpoint. Never claim Live migration from a source build alone.

## Rollback

Before the old model is retired, restore the exact captured prior definitions with their existing credential references, publish them and verify the running revisions after any required n8n restart. Preserve customer records and usage counters. A source revert alone does not roll back n8n. If the prior model is unavailable, keep existing fail-closed error handling and follow the incident process; do not substitute an unevaluated model or bypass validation.
