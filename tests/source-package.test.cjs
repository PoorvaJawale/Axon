/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { prepareSourceRelease, copyChecked } = require("../scripts/prepare-source-release.cjs");
const root = path.resolve(__dirname, "..");
function cleanup(dir, base) {
  assert.ok(path.resolve(dir).startsWith(path.resolve(base) + path.sep));
  fs.rmSync(dir, { recursive: true, force: true });
}
test("source package is independently enumerable, hashed and excludes private/operator/history content", () => {
  const base = path.join(root, ".cache/source-release");
  fs.mkdirSync(base, { recursive: true });
  const out = path.join(base, "test-" + crypto.randomBytes(8).toString("hex"));
  try {
    prepareSourceRelease(root, out);
    const manifest = JSON.parse(fs.readFileSync(path.join(out, "SOURCE_MANIFEST.json"), "utf8"));
    assert.equal(manifest.publicationApproved, false);
    assert.ok(manifest.files.some((f) => f.path === "LICENSE"));
    assert.ok(manifest.files.some((f) => f.path === "public/brand/axon-emblem.webp"));
    assert.ok(!manifest.files.some((f) => /(^|\/)(\.git|\.cache|\.clerk|node_modules|inspection)(\/|$)/.test(f.path)));
    assert.ok(!manifest.files.some((f) => f.path.includes("/operations/") && !["backend/operations/demo-receiver.cjs", "backend/operations/health-alert.cjs"].includes(f.path)));
    assert.ok(!manifest.files.some((f) => ["scripts/health-alert.cjs", "scripts/github-monitor.cjs"].includes(f.path)));
    assert.ok(!manifest.files.some((f) => f.path.includes("railway-") || f.path.includes("vercel-cli") || f.path === "public/vercel.svg"));
    assert.ok(!manifest.files.some((f) => f.path.includes("\\") || (f.path.includes(".env") && f.path !== ".env.example")));
    for (const file of manifest.files) {
      const bytes = fs.readFileSync(path.join(out, file.path));
      assert.equal(bytes.length, file.bytes);
      assert.equal(crypto.createHash("sha256").update(bytes).digest("hex"), file.sha256);
    }
    assert.throws(() => prepareSourceRelease(root, out), /exist/i);
    assert.throws(() => prepareSourceRelease(root, path.join(root, "outside-release")), /Destination/);
  } finally { cleanup(out, base); }
});
test("source copy rejects private environment paths, symlinks and credential content before copying", () => {
  const base = path.join(root, ".cache");
  const fixture = fs.mkdtempSync(path.join(base, "source-package-security-"));
  try {
    fs.mkdirSync(path.join(fixture, "out"));
    fs.mkdirSync(path.join(fixture, "private"));
    fs.writeFileSync(path.join(fixture, "private/secret"), "private");
    fs.symlinkSync(path.join(fixture, "private"), path.join(fixture, "linked"), process.platform === "win32" ? "junction" : "dir");
    const copy = (name) => copyChecked(fixture, path.join(fixture, "out"), name, []);
    assert.throws(() => copy(".env.local"), /Forbidden/);
    assert.throws(() => copy("../secret"), /Forbidden/);
    assert.throws(() => copy("linked"), /symlinks/);
    assert.throws(() => copy(path.join("linked", "secret")), /symlinks/);
    fs.writeFileSync(path.join(fixture, "fixture.txt"), "sk_live_" + "a".repeat(30));
    assert.throws(() => copy("fixture.txt"), /Credential-like/);
    assert.equal(fs.readdirSync(path.join(fixture, "out")).length, 0);
  } finally { cleanup(fixture, base); }
});

test("source package refuses an output path redirected through a cache junction", () => {
  const base = path.join(root, ".cache");
  const fixture = fs.mkdtempSync(path.join(base, "source-package-output-"));
  const project = path.join(fixture, "project");
  const outside = path.join(fixture, "outside");
  try {
    fs.mkdirSync(path.join(project, "third_party"), { recursive: true });
    fs.mkdirSync(outside);
    fs.copyFileSync(path.join(root, "package-lock.json"), path.join(project, "package-lock.json"));
    fs.copyFileSync(path.join(root, "third_party/npm-inventory.json"), path.join(project, "third_party/npm-inventory.json"));
    fs.symlinkSync(outside, path.join(project, ".cache"), process.platform === "win32" ? "junction" : "dir");
    assert.throws(() => prepareSourceRelease(project, path.join(project, ".cache/source-release/test")), /symlinks/);
    assert.equal(fs.readdirSync(outside).length, 0);
  } finally { cleanup(fixture, base); }
});
