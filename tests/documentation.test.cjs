/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const { validateInput } = require("../backend/n8n/policy.cjs");
function load(file) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, { exports, require: (name) => {
    if (name === "@/lib/integration-example") return load("lib/integration-example.ts");
    throw Error("Unexpected documentation dependency");
  }});
  return exports;
}
test("published documentation examples match the current validation request and completion contract", () => {
  const docs = load("lib/documentation.ts");
  assert.equal(validateInput(docs.exampleRequest).route, "sync");
  assert.equal(docs.exampleRequest.mode, "validate_only");
  assert.equal("output" in docs.exampleRequest, false);
  const workflow = JSON.parse(fs.readFileSync("backend/workflows/validationproject.hardened.json", "utf8"));
  const block = workflow.nodes.find((n) => n.name === "Respond to Webhook");
  const expression = block.parameters.responseBody.replace(/^=\{\{/, "").replace(/\}\}$/, "");
  const actual = vm.runInNewContext("(" + expression + ")", { $node: { "Code in JavaScript11": { json: { reason: docs.exampleBlock.reason, reservation_id: docs.exampleBlock.request_id } } } });
  assert.deepEqual(JSON.parse(JSON.stringify(actual)), JSON.parse(JSON.stringify(docs.exampleBlock)));
  assert.equal(docs.exampleProcessing.validated, false);
  assert.equal(docs.exampleProcessing.status, "PROCESSING");
  assert.match(docs.documentationJavaScript, /response.ok && result.validated === true && result.status === "PASS"/);
  assert.match(docs.documentationPython, /response.ok and result.get\("validated"\) is True/);
  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
  assert.doesNotThrow(() => new AsyncFunction(docs.documentationJavaScript));
});
