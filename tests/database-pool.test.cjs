/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { EventEmitter } = require("node:events");
const ts = require("typescript");
const { attachDatabasePool } = require("@vercel/functions");
function fixture(env = {}) {
  const pools = [],
    attachments = [],
    statements = [];
  class Pool extends EventEmitter {
    constructor(options) {
      super();
      this.options = options;
      this.releases = 0;
      pools.push(this);
    }
    async connect() {
      const client = {
        async query(sql) {
          statements.push(sql);
          return { rows: [{ ok: true }] };
        },
        release: () => {
          this.releases++;
          this.emit("release", null, client);
        },
      };
      return client;
    }
    async query(sql) {
      const client = await this.connect();
      try {
        return await client.query(sql);
      } finally {
        client.release();
      }
    }
  }
  const exports = {};
  vm.runInNewContext(
    ts.transpileModule(fs.readFileSync("lib/db.ts", "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText,
    {
      exports,
      URL,
      console: { error() {} },
      process: {
        env: {
          NODE_ENV: "production",
          AXON_DATABASE_URL:
            "postgres://test:dummy@localhost/test?sslmode=verify-full",
          AXON_DATABASE_CA: "test-ca",
          ...env,
        },
      },
      require(name) {
        if (name === "server-only") return {};
        if (name === "pg") return { Pool };
        if (name === "@vercel/functions")
          return {
            attachDatabasePool(pool) {
              attachments.push(pool);
              attachDatabasePool(pool);
            },
          };
        throw Error("Unexpected import");
      },
    },
  );
  return { db: exports, pools, attachments, statements };
}
test("queries share one lifecycle-attached pool and keep verified TLS", async () => {
  const f = fixture();
  await Promise.all([f.db.query("SELECT 1"), f.db.query("SELECT 2")]);
  assert.equal(f.pools.length, 1);
  assert.equal(f.attachments.length, 1);
  assert.equal(f.attachments[0], f.pools[0]);
  assert.equal(f.pools[0].releases, 2);
  assert.equal(f.pools[0].options.ssl.rejectUnauthorized, true);
  assert.equal(f.pools[0].options.ssl.ca, "test-ca");
});
test("released clients register the official Vercel idle wait before suspension", async () => {
  const symbol = Symbol.for("@vercel/request-context"),
    oldContext = globalThis[symbol],
    oldUrl = process.env.VERCEL_URL,
    oldRegion = process.env.VERCEL_REGION;
  const waits = [];
  try {
    process.env.VERCEL_URL = "test.invalid";
    process.env.VERCEL_REGION = "test";
    globalThis[symbol] = { get: () => ({ waitUntil: (p) => waits.push(p) }) };
    const f = fixture(),
      pool = f.db.database();
    pool.options.idleTimeoutMillis = 1;
    await f.db.query("SELECT 1");
    assert.equal(waits.length, 1);
    await waits[0];
    assert.equal(pool.releases, 1);
  } finally {
    if (oldContext === undefined) delete globalThis[symbol];
    else globalThis[symbol] = oldContext;
    if (oldUrl === undefined) delete process.env.VERCEL_URL;
    else process.env.VERCEL_URL = oldUrl;
    if (oldRegion === undefined) delete process.env.VERCEL_REGION;
    else process.env.VERCEL_REGION = oldRegion;
  }
});
test("transaction failure rolls back and releases the lifecycle-tracked client", async () => {
  const f = fixture();
  await assert.rejects(
    f.db.transaction(async () => {
      throw Error("work failed");
    }),
    /work failed/,
  );
  assert.deepEqual(f.statements, ["BEGIN", "ROLLBACK"]);
  assert.equal(f.pools[0].releases, 1);
});
test("unverified production database URLs fail before a pool can be created", () => {
  const f = fixture({
    AXON_DATABASE_URL: "postgres://test:dummy@localhost/test?sslmode=disable",
  });
  assert.throws(() => f.db.database(), /DATABASE_TLS_VERIFICATION_REQUIRED/);
  assert.equal(f.pools.length, 0);
});
