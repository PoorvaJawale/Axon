/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const vm = require("vm");
const ts = require("typescript");
const { PGlite } = require("@electric-sql/pglite");
for (const migrated of [false, true]) test("account endpoints isolate two tenants, survive absent API keys, and reject invalid mutations" + (migrated ? " after identity migration" : ""), async () => {
  const db = new PGlite();
  let userId = "user_A";
  const cache = {};
  await db.exec(
    "CREATE TABLE api_keys(id bigserial PRIMARY KEY,user_id text,name text,key_prefix text,plan text,is_active boolean,created_at timestamptz DEFAULT now(),updated_at timestamptz,last_used_at timestamptz,expires_at timestamptz DEFAULT now()+interval '1 day',monthly_requests bigint DEFAULT 0);CREATE TABLE axon_account_quota(user_id text PRIMARY KEY,plan text,free_used bigint,paid_used bigint,custom_limit bigint,period_start timestamptz,period_end timestamptz);CREATE TABLE validation_logs(id bigserial PRIMARY KEY,user_id text,timestamp timestamptz DEFAULT now(),agent_id text,action_type text,final_verdict text,reason text,raw_output jsonb,schema_result text,risk_level text,category text);",
  );
  await db.exec(
    fs.readFileSync("backend/migrations/001_control_security.sql", "utf8"),
  );
  await db.exec(
    "INSERT INTO axon_account_quota VALUES('user_A','free',44,0,0,NULL,NULL),('user_B','pro',12,333,0,now()-interval '1 day',now()+interval '29 days');INSERT INTO api_keys(user_id,name,key_prefix,plan,is_active) VALUES('user_A','A','prefix-a','free',true),('user_B','B','prefix-b','pro',true);INSERT INTO validation_logs(user_id,agent_id,action_type,final_verdict,reason) VALUES('user_A','agent-a','email_send','BLOCK','A only'),('user_B','agent-b','payment','BLOCK','B only');",
  );
  await db.exec(
    "CREATE TABLE axon_security.callback_destinations(user_id text,url text,challenge_hash text,signing_secret text,verified_at timestamptz,created_at timestamptz DEFAULT now(),PRIMARY KEY(user_id,url))",
  );
  let proofRequests = 0;
  const database = {
    query: async (sql, values) => (await db.query(sql, values)).rows,
    transaction: async (run) => {
      await db.exec("BEGIN");
      try {
        const out = await run({ query: (sql, v) => db.query(sql, v) });
        await db.exec("COMMIT");
        return out;
      } catch (e) {
        await db.exec("ROLLBACK");
        throw e;
      }
    },
  };
  function load(file) {
    if (cache[file]) return cache[file];
    const exports = {};
    cache[file] = exports;
    vm.runInNewContext(
      ts.transpileModule(fs.readFileSync(file, "utf8"), {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
        },
      }).outputText,
      {
        exports,
        Buffer,
        Request,
        Response,
        URL,
        TextDecoder,
        setTimeout,
        clearTimeout,
        setTimeout,
        clearTimeout,
        console: { error: () => {} },
        process: {
          env: {
            NODE_ENV: "production",
            AXON_PUBLIC_SITE_URL: "https://axon.example",
            ...(migrated ? {
              AXON_IDENTITY_MIGRATION_ISSUER:"https://clerk.example.com",
              AXON_IDENTITY_MIGRATION_MAP:JSON.stringify([{clerkUserId:"user_NewA",accountOwnerId:"user_A"},{clerkUserId:"user_NewB",accountOwnerId:"user_B"}]),
              NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY:"pk_live_"+Buffer.from("clerk.example.com$").toString("base64"),
            } : {}),
          },
        },
        require: (n) => {
          if (n === "server-only") return {};
          if (n === "@/lib/security/identity-map.cjs") return require("../lib/security/identity-map.cjs");
          if (n === "@/backend/n8n/policy.cjs")
            return {
              ...require("../backend/n8n/policy.cjs"),
              pinnedPost: async (_url, bytes) => {
                proofRequests++;
                return JSON.stringify({
                  challenge: JSON.parse(bytes).challenge,
                });
              },
            };
          if (n === "@/lib/db") return database;
          if (n === "@clerk/nextjs/server")
            return { auth: async () => ({ userId: migrated && userId ? (userId === "user_A" ? "user_NewA" : "user_NewB") : userId, sessionClaims: migrated ? {iss:"https://clerk.example.com"} : undefined }) };
          if (n === "next/server")
            return {
              NextResponse: {
                json: (body, opts) => ({
                  body,
                  status: opts?.status || 200,
                  headers: opts?.headers,
                }),
              },
            };
          if (n.startsWith("@/")) return load(n.slice(2) + ".ts");
          return require(n);
        },
      },
    );
    return exports;
  }
  const get = (route, query = "") =>
    load("app/webhook/" + route + "/route.ts").GET(
      new Request("https://axon.example/webhook/" + route + query),
    );
  const post = (route, body, origin = "https://axon.example") =>
    load("app/webhook/" + route + "/route.ts").POST(
      new Request("https://axon.example/webhook/" + route, {
        method: "POST",
        headers: { origin, "content-type": "application/json" },
        body: JSON.stringify(body),
      }),
    );
  try {
    await db.exec(fs.readFileSync("backend/migrations/012_privacy_automation.sql", "utf8"));
    await db.exec("INSERT INTO axon_security.privacy_requests(user_id,kind) VALUES('user_A','export'),('user_B','delete')");
    let privacy = await get("privacy", "?user_id=user_B");
    assert.equal(privacy.body.requests.length, 1);
    assert.equal(privacy.body.requests[0].kind, "export");
    assert.equal(privacy.body.requests[0].processing_issue, null);
    await db.query("UPDATE axon_security.privacy_requests SET last_error=$1 WHERE user_id=$2", ["private provider details must never be returned", "user_A"]);
    privacy = await get("privacy");
    assert.equal(privacy.body.requests[0].processing_issue, "PROCESSING_REQUIRES_ATTENTION");
    assert(!JSON.stringify(privacy.body).includes("private provider details"));
    userId = "user_B";
    privacy = await get("privacy");
    assert.equal(privacy.body.requests[0].processing_issue, "PAID_PERIOD_ACTIVE");
    await db.query("UPDATE axon_security.privacy_requests SET state=$1 WHERE user_id=$2", ["completed", "user_B"]);
    assert.equal((await get("privacy")).body.requests[0].processing_issue, null);
    userId = "user_A";
    assert.equal((await get("usage")).body.monthly_requests, 44);
    assert.equal(
      (await get("usage")).headers["Cache-Control"],
      "private, no-store",
    );
    const keys = await get("api-keys", "?user_id=b");
    assert.equal(keys.body.keys.length, 1);
    assert.equal(keys.body.keys[0].name, "A");
    assert.equal((await post("revoke-key", { keyId: 2 })).status, 404);
    assert.equal(
      (await post("alerts", { alertId: 2, reviewed: true })).status,
      404,
    );
    assert.equal(
      (await post("alerts", { alertId: 1, reviewed: true })).body.success,
      true,
    );
    assert.equal(
      (await get("alerts", "?filter=Reviewed")).body.alerts.length,
      1,
    );
    assert.equal(
      (
        await post(
          "alerts",
          { alertId: 1, reviewed: false },
          "https://evil.example",
        )
      ).status,
      403,
    );
    for (const keyId of [true, 0, -1, "1e2", "1 OR 1=1", null])
      assert.equal((await post("revoke-key", { keyId })).status, 400);
    assert.equal((await get("logs", "?limit=-1")).status, 400);
    assert.equal((await get("logs", "?limit=10000")).status, 400);
    const logs = await get("logs");
    assert.equal(logs.body.logs.length, 1);
    assert.equal(logs.body.logs[0].reason, "A only");
    assert.equal((await post("revoke-key", { keyId: 1 })).body.success, true);
    // Dashboard usage still works after every customer key is revoked.
    assert.equal((await get("usage")).status, 200);
    await db.exec(
      "INSERT INTO validation_logs(user_id,agent_id,action_type,final_verdict,reason,timestamp) SELECT 'user_A','agent-a','email_send','PASS','Page test',now()-CASE WHEN g<=200 THEN interval '1 hour' ELSE interval '2 days' END FROM generate_series(1,250) g",
    );
    const recent = await get("logs", "?hours=24&limit=100&page=3");
    assert.equal(recent.body.pagination.totalCount, 201);
    assert.equal(recent.body.logs.length, 1);
    assert.equal(recent.body.stats.total, 201);
    assert.equal(recent.body.stats.passed, 200);
    assert.equal(
      (await get("logs", "?search=agent-a")).body.pagination.totalCount,
      251,
    );
    userId = "user_B";
    assert.equal((await get("usage")).body.plan, "pro");
    assert.equal((await get("usage")).body.monthly_requests, 333);
    assert.equal(
      (await get("alerts", "?filter=Reviewed")).body.alerts.length,
      0,
    );
    userId = "user_A";
    await db.exec(
      "INSERT INTO validation_logs(user_id,agent_id,action_type,final_verdict,reason,risk_level,timestamp) SELECT 'user_A','alert-bulk','email_send','BLOCK','Bulk alert',CASE WHEN g%3=0 THEN 'CRITICAL' WHEN g%3=1 THEN 'MEDIUM' ELSE 'LOW' END,now()-g*interval '1 second' FROM generate_series(1,330) g",
    );
    const bulk = await get("alerts", "?filter=All&limit=100&page=4");
    assert.equal(bulk.body.pagination.totalCount, 331);
    assert.equal(bulk.body.pagination.totalPages, 4);
    assert.equal(bulk.body.alerts.length, 31);
    assert.equal(bulk.body.counts.HIGH, 110);
    assert.equal(bulk.body.counts.MEDIUM, 110);
    assert.equal(bulk.body.counts.LOW, 111);
    const unreviewed = await get("alerts", "?filter=Unreviewed&limit=5&page=1");
    assert.equal(unreviewed.body.pagination.totalCount, 330);
    assert.equal(unreviewed.body.alerts.length, 5);
    assert.equal(
      (await get("alerts", "?filter=Reviewed")).body.pagination.totalCount,
      1,
    );
    const reviewedId = unreviewed.body.alerts[0].id;
    assert.equal(
      (await post("alerts", { alertId: reviewedId, reviewed: true })).status,
      200,
    );
    assert.equal(
      (await get("alerts", "?filter=Reviewed")).body.pagination.totalCount,
      2,
    );
    assert.equal(
      (await get("alerts", "?filter=Unreviewed")).body.pagination.totalCount,
      329,
    );
    assert.equal(
      (await get("alerts", "?filter=All&page=999&limit=100")).body.pagination
        .currentPage,
      4,
    );
    for (const q of ["?limit=1000", "?page=-1", "?filter=Other"])
      assert.equal((await get("alerts", q)).status, 400);
    userId = "user_B";
    assert.equal(
      (await get("alerts", "?filter=All")).body.pagination.totalCount,
      1,
    );
    userId = "user_A";
    const callbackUrl = "https://callback.example/receive";
    assert.equal((await get("callbacks")).status, 410);
    assert.equal((await post("callbacks", { action: "register", url: callbackUrl })).status, 410);
    assert.equal(proofRequests, 0, "Disabled callbacks must not contact a destination");
    userId = null;
    assert.equal((await get("api-keys")).status, 401);
  } finally {
    await db.close();
  }
});
