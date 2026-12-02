/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { spawnSync } = require("node:child_process");
const assert = require("node:assert/strict");
const { prepareSourceRelease } = require("../../scripts/prepare-source-release.cjs");
const root = path.resolve(__dirname, "../..");
const base = path.join(root, ".cache/source-release");
const out = path.join(base, "archive-check-" + crypto.randomBytes(8).toString("hex"));
const tarFile = out + ".tar";
function run(command, args) {
  const result = spawnSync(command, args, { cwd: root, encoding: "utf8", windowsHide: true });
  assert.equal(result.status, 0, result.error?.message || result.stderr);
  return result.stdout;
}
try {
  prepareSourceRelease(root, out);
  const manifest = JSON.parse(fs.readFileSync(path.join(out, "SOURCE_MANIFEST.json"), "utf8"));
  run("git", ["archive", "--format=tar", "--worktree-attributes", "--output=" + tarFile, "HEAD"]);
  const actual = run("tar", ["-tf", tarFile]).split(/\r?\n/).filter((name) => name && !name.endsWith("/"));
  assert.deepEqual(actual.sort(), manifest.files.map((item) => item.path).sort(), "Git archive differs from the reviewed source allowlist");
  const readme = run("tar", ["-xOf", tarFile, "README.md"]).replace(/\r\n/g, "\n");
  assert.equal(readme, fs.readFileSync(path.join(root, "docs/source-release-readme.md"), "utf8").replace(/\r\n/g, "\n"));
  console.log("Git-generated source archive matches the reviewed allowlist and standalone README.");
} finally {
  assert.ok(path.resolve(out).startsWith(path.resolve(base) + path.sep));
  fs.rmSync(out, { recursive: true, force: true });
  if (fs.existsSync(tarFile)) fs.unlinkSync(tarFile);
}
