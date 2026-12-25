/* eslint-disable @typescript-eslint/no-require-imports */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../scripts/privacy-requests.cjs'), 'utf8');
async function run(args = [], url = 'postgres://user:pass@example.test/db?sslmode=verify-full', fail = false) {
  const queries = [], output = [], status = {};
  const fakeProcess = { argv: ['node', 'script', ...args], env: { AXON_MAINTENANCE_DATABASE_URL: url }, set exitCode(value) { status.code = value; } };
  class Pool { async connect() { return { query: async (sql) => { queries.push(sql); if (fail && sql.startsWith('SELECT')) throw Error('sensitive details'); return { rows: [] }; }, release() {} }; } async end() {} }
  await vm.runInNewContext(source, { require: (name) => name === 'pg' ? { Pool } : require(name), process: fakeProcess, URL, console: { log: (s) => output.push(s), error: (s) => output.push(s) } });
  return { queries, output, status };
}
test('queue defaults to read-only aggregate counts', async () => {
  const r = await run();
  assert.equal(r.queries[0], 'BEGIN READ ONLY');
  assert.match(r.queries[1], /GROUP BY kind,state/);
  assert.doesNotMatch(r.queries[1], /user_id/);
  assert.equal(r.queries[2], 'COMMIT');
  assert.equal(JSON.parse(r.output[0]).details, false);
});
test('private details require an explicit flag and are limited', async () => {
  const r = await run(['--details']);
  assert.match(r.queries[1], /user_id/);
  assert.match(r.queries[1], /LIMIT 100/);
  assert.equal(JSON.parse(r.output[0]).details, true);
});
test('rejects unsafe connection and hides database errors', async () => {
  const unsafe = await run([], 'postgres://user:pass@example.test/db?sslmode=require');
  assert.equal(unsafe.status.code, 1);
  assert.equal(unsafe.queries.length, 0);
  const failed = await run([], undefined, true);
  assert.equal(failed.status.code, 1);
  assert.equal(failed.queries.at(-1), 'ROLLBACK');
  assert.doesNotMatch(failed.output[0], /sensitive details/);
});
