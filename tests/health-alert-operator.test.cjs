/* eslint-disable @typescript-eslint/no-require-imports */
const {test}=require("node:test"), assert=require("node:assert/strict"), {decide}=require("../backend/operations/health-alert.cjs");
test("monitor state permission failures return a sanitized operator error", () => {
  const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
  const messages = [], state = {};
  vm.runInNewContext(fs.readFileSync('scripts/health-alert.cjs', 'utf8'), {
    __dirname: path.resolve('scripts'),
    process: { argv: [], set exitCode(value) { state.exitCode = value; } },
    console: { log: value => messages.push(JSON.parse(value)) },
    require: name => name === 'fs' ? { mkdirSync() { const error = Error('private path'); error.code = 'EPERM'; throw error; } }
      : name.endsWith('health-alert.cjs') ? { decide } : require(name),
  });
  assert.equal(state.exitCode, 1);
  assert.equal(messages[0].code, 'MONITOR_ACCESS_DENIED');
  assert.equal(messages[0].monitoringError, true);
  assert(!JSON.stringify(messages).includes('private path'));
});
