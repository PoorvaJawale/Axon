/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { spawnSync } = require("node:child_process");
const excludedTests = new Set([
  "backup-crypto.test.cjs", "backup-retention.test.cjs",
  "privacy-ledger.test.cjs", "privacy-operations.test.cjs",
]);
const entries = [
  "app", "components", "lib", "public/brand/axon-emblem.webp",
  "backend/n8n", "backend/operations/health-alert.cjs", "backend/schema", "backend/migrations", "backend/deployment/grants.sql",
  "backend/staging/compose.yaml", "backend/staging/task-runners.json",
  "backend/staging/README.md", "backend/workflows/README.md", "backend/workflows/manifest.json",
  "backend/workflows/validationproject.hardened.json",
  "backend/workflows/background-worker.hardened.json",
  "backend/workflows/validation-status.hardened.json", "examples", "tests",
  "scripts/dev.cjs", "scripts/provider-preflight.cjs", "scripts/preflight.cjs",
  "scripts/check-workflows.cjs", "scripts/local-staging.cjs", "scripts/staging-frontend.cjs",
  "scripts/check-deployment.cjs", "scripts/health-alert.cjs", "scripts/github-monitor.cjs",
  "scripts/prepare-source-release.cjs", "docs/self-hosting.md", "docs/identity-continuity.md",
  "docs/source-release-readme.md", "third_party", "LICENSE", "CONTRIBUTING.md", "SECURITY.md",
  "ASSET_NOTICES.md", "THIRD_PARTY_NOTICES.md", "AGENTS.md", ".env.example", ".gitignore",
  "package.json", "package-lock.json", "next.config.ts", "tsconfig.json",
  "postcss.config.mjs", "eslint.config.mjs", "proxy.ts",
];
function rejectLinkedAncestors(root, relative, allowMissing = false) {
  let cursor = root;
  for (const part of relative.split(/[\\/]/)) {
    cursor = path.join(cursor, part);
    if (allowMissing && !fs.existsSync(cursor)) break;
    if (fs.lstatSync(cursor).isSymbolicLink()) throw Error("Source package symlinks are not allowed");
  }
}
function copyChecked(root, destination, relative, files) {
  const parts = relative.split(/[\\/]/);
  if (parts.some((p) => !p || p === ".." || p === "." || [".git", ".cache", ".clerk", "node_modules"].includes(p)) ||
      (parts.some((p) => p.startsWith(".env")) && relative !== ".env.example"))
    throw Error("Forbidden source package path");
  rejectLinkedAncestors(root, relative);
  const source = path.join(root, relative);
  const stat = fs.lstatSync(source);
  if (stat.isSymbolicLink()) throw Error("Source package symlinks are not allowed");
  if (stat.isDirectory()) {
    for (const child of fs.readdirSync(source).sort()) {
      if (relative === "tests" && excludedTests.has(child)) continue;
      copyChecked(root, destination, path.join(relative, child), files);
    }
    return;
  }
  if (!stat.isFile()) throw Error("Source package requires regular files");
  const bytes = fs.readFileSync(source);
  if (/(?:sk_live_|sk_test_|rzp_live_)[A-Za-z0-9_-]{24,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(bytes.toString("utf8")))
    throw Error("Credential-like content requires private review before packaging");
  const target = path.join(destination, relative);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, bytes, { flag: "wx" });
  files.push({ path: relative.replace(/\\/g, "/"), bytes: bytes.length,
    sha256: crypto.createHash("sha256").update(bytes).digest("hex") });
}
function prepareSourceRelease(root, destination) {
  root = path.resolve(root); destination = path.resolve(destination);
  const cache = path.join(root, ".cache", "source-release");
  if (!destination.startsWith(cache + path.sep) || !/^[a-zA-Z0-9_-]+$/.test(path.basename(destination)))
    throw Error("Destination must be a new named folder inside .cache/source-release");
  const lock = JSON.parse(fs.readFileSync(path.join(root, "package-lock.json"), "utf8"));
  const inventory = JSON.parse(fs.readFileSync(path.join(root, "third_party/npm-inventory.json"), "utf8"));
  const packages = new Map(inventory.packages.map((p) => [p.path, p]));
  const locked = Object.entries(lock.packages).filter(([name]) => name);
  if (packages.size !== locked.length || locked.some(([name, p]) => packages.get(name)?.version !== p.version || packages.get(name)?.declaredLicense !== p.license))
    throw Error("Refresh and review the dependency inventory before packaging");
  rejectLinkedAncestors(root, path.relative(root, destination), true);
  fs.mkdirSync(cache, { recursive: true });
  fs.mkdirSync(destination); // Refuse overwriting any prior candidate.
  const files = [];
  for (const entry of entries) copyChecked(root, destination, entry, files);
  const readme = fs.readFileSync(path.join(root, "docs/source-release-readme.md"));
  fs.writeFileSync(path.join(destination, "README.md"), readme, { flag: "wx" });
  files.push({ path: "README.md", bytes: readme.length, sha256: crypto.createHash("sha256").update(readme).digest("hex") });
  const git = spawnSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8", windowsHide: true });
  const top = spawnSync("git", ["rev-parse", "--show-toplevel"], { cwd: root, encoding: "utf8", windowsHide: true });
  const isRepositoryRoot = top.status === 0 && path.resolve(top.stdout.trim()).toLowerCase() === root.toLowerCase();
  const revision = isRepositoryRoot && git.status === 0 && /^[a-f0-9]{40}$/.test(git.stdout.trim()) ? git.stdout.trim() : null;
  const changed = spawnSync("git", ["status", "--porcelain"], { cwd: root, encoding: "utf8", windowsHide: true });
  const manifest = { sourceOnly: true, sourceRevision: revision, workingTreeChanges: isRepositoryRoot && changed.status === 0 ? Boolean(changed.stdout.trim()) : null, publicationApproved: false,
    scope: "Reviewed source candidate; no node_modules, images, private operations or Git history bundled",
    excludedOperatorTestSuites: [...excludedTests].sort(), files: files.sort((a,b) => a.path.localeCompare(b.path)) };
  fs.writeFileSync(path.join(destination, "SOURCE_MANIFEST.json"), JSON.stringify(manifest, null, 2) + "\n", { flag: "wx" });
  return { directory: destination, fileCount: files.length, sourceRevision: revision, publicationApproved: false };
}
if (require.main === module) {
  try {
    const label = process.argv[2] || "candidate";
    if (!/^[a-zA-Z0-9_-]+$/.test(label)) throw Error("Use a simple candidate folder name");
    const root = path.resolve(__dirname, "..");
    console.log(JSON.stringify(prepareSourceRelease(root, path.join(root, ".cache/source-release", label))));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
module.exports = { prepareSourceRelease, copyChecked };

