/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const { execFileSync } = require("node:child_process");
function load(file, stubs = {}) {
  const exports = {};
  const js = ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  vm.runInNewContext(js, { exports, require: (name) => stubs[name] ?? require(name), Intl, Date, Number });
  return exports;
}
test("log timestamps preserve an unambiguous UTC instant", () => {
  const { mapLog } = load("lib/account-data.ts", { "server-only": {}, "@/lib/db": {}, "@/lib/security/http": {} });
  const log = mapLog({ id: 1, timestamp: "2026-12-28T09:24:52Z", final_verdict: "PASS" });
  assert.equal(log.time, "2026-12-28T09:24:52.000Z");
});
test("dashboard times respect the viewer time zone and handle invalid timestamps", () => {
  const script = `const fs=require('fs'),vm=require('vm'),ts=require('typescript');const e={};vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/dashboard-time.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports:e,Intl,Date,Number});process.stdout.write(JSON.stringify([e.formatDashboardTime('2026-12-28T09:24:52.000Z',true),e.formatDashboardTime('invalid')]));`;
  const render = (tz) => JSON.parse(execFileSync(process.execPath, ["-e", script], { env: { ...process.env, TZ: tz, LANG: "en_US.UTF-8" }, encoding: "utf8" }));
  const utc = render("UTC"), india = render("Asia/Kolkata");
  assert.match(utc[0], /09:24:52/);
  assert.match(india[0], /02:54:52|14:54:52/);
  assert.equal(utc[1], "\u2014");
  assert.notEqual(utc[0], india[0]);
});
