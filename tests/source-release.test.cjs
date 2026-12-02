/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

test("minimal source regenerates exact hardened workflows without historical exports or inspection files", () => {
  const cache = path.resolve(".cache");
  fs.mkdirSync(cache, { recursive: true });
  const root = fs.mkdtempSync(path.join(cache, "source-release-test-"));
  const run = (file, args) => {
    const result = spawnSync(process.execPath, [file, ...args], {
      cwd: root, encoding: "utf8", timeout: 30000, windowsHide: true,
    });
    assert.equal(result.status, 0, result.stderr || result.error?.message);
  };
  try {
    for (const file of [
      "backend/n8n/build-workflows.cjs", "backend/n8n/policy.cjs",
      "backend/n8n/judge-instructions.cjs", "backend/n8n/templates/validation.json",
      "scripts/check-workflows.cjs",
    ]) {
      fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      fs.copyFileSync(file, path.join(root, file));
    }
    assert.equal(fs.existsSync(path.join(root, "backend/inspection")), false);
    run("backend/n8n/build-workflows.cjs", ["--out", "generated-lf"]);
    run("scripts/check-workflows.cjs", ["generated-lf"]);
    const policy = path.join(root, "backend/n8n/policy.cjs");
    fs.writeFileSync(policy, fs.readFileSync(policy, "utf8").replace(/\r?\n/g, "\r\n"));
    run("backend/n8n/build-workflows.cjs", ["--out", "generated-crlf"]);
    const manifest = JSON.parse(fs.readFileSync(path.join(root, "generated-lf/manifest.json"), "utf8"));
    assert.deepEqual(manifest.map((item) => item.file).sort(), [
      "background-worker.hardened.json", "validation-status.hardened.json", "validationproject.hardened.json",
    ]);
    for (const item of manifest) {
      const bytes = fs.readFileSync(path.join(root, "generated-lf", item.file), "utf8");
      assert.equal(bytes, fs.readFileSync(path.join(root, "generated-crlf", item.file), "utf8"));
      assert.equal(bytes, fs.readFileSync(path.join("backend/workflows", item.file), "utf8").replace(/\r\n/g, "\n"));
    }
  } finally {
    const resolved = path.resolve(root);
    assert.ok(resolved.startsWith(cache + path.sep));
    assert.ok(path.basename(resolved).startsWith("source-release-test-"));
    fs.rmSync(resolved, { recursive: true, force: true });
  }
});
