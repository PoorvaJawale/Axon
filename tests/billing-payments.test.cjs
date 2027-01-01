/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS VM harness tests the server modules without live providers. */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const crypto = require("node:crypto");
const ts = require("typescript");

function fixture(options = {}) {
  const now = Math.floor(Date.now() / 1000);
  const metadata = { ...options.metadata };
  const calls = [];
  const identities = [];
  const ownershipReads = [];
  const subscription = {
    id: "sub_fixture",
    plan_id: "plan_current",
    status: "active",
    paid_count: 1,
    current_start: now - 100,
    current_end: now + 2500000,
    notes: { clerk_user_id: "user_fixture" },
    ...options.subscription,
  };
  const clerk = {
    users: {
      getUser: async (id) => { identities.push({action:"read",id}); return ({
        privateMetadata: metadata,
        primaryEmailAddress: { emailAddress: "test@example.com" },
      }); },
      updateUserMetadata: async (id, data) => {
        identities.push({action:"write",id});
        if (options.metadataFailure) throw Error("Metadata unavailable");
        Object.assign(metadata, data.privateMetadata);
        calls.push({ type: "metadata", data });
      },
    },
  };
  const cache = {};
  const events = new Map();
  let checkoutStarted = false;
  const database = {
    query: async (sql, values = []) => {
      if(sql.includes("checkout_operations") || sql.includes("axon_account_quota")) ownershipReads.push({sql,owner:values[0]});
      if (sql.includes("take_rate_limit")) return [{ allowed: !options.rateLimited }];
      if (sql.includes("axon_apply_billing")) {
        if (options.backendFailure) throw Error("Database unavailable");
        calls.push({
          type: "billing",
          body: {
            user_id: values[0],
            plan: values[1],
            period_start: Date.parse(values[2]) / 1000,
            period_end: Date.parse(values[3]) / 1000,
            occurred_at: Date.parse(values[4]) / 1000,
            request_limit: values[1] === "pro" ? 5000 : 100,
          },
        });
        return [{ data: { success: true, ignored: !!options.ignored } }];
      }
      if (sql.includes("axon_account_quota")) {
        const u =
          "usageResponse" in options ? options.usageResponse : { plan: "pro" };
        return u && typeof u === "object" && !Array.isArray(u)
          ? [
              {
                ...u,
                free_used: 0,
                paid_used: 0,
                custom_limit: 0,
                period_active: true,
              },
            ]
          : [];
      }
      if (sql.startsWith("INSERT INTO axon_security.webhook_events")) {
        if (events.has(values[0])) return [];
        events.set(values[0], { body_hash: values[1], state: "processing" });
        return [{ event_id: values[0] }];
      }
      if (sql.startsWith("SELECT body_hash,state"))
        return [events.get(values[0])];
      if (sql.includes("webhook_events SET state='completed'")) {
        events.get(values[0]).state = "completed";
        return [];
      }
      if (sql.startsWith("INSERT INTO axon_security.checkout_operations")) {
        if (checkoutStarted) return [];
        checkoutStarted = true;
        return [{ operation_id: "operation" }];
      }
      if (sql.startsWith("SELECT * FROM axon_security.checkout_operations"))
        return options.savedCheckout ? [options.savedCheckout] : [];
      if (sql.includes("checkout_operations")) return [];
      if (sql.includes("webhook_events")) return [];
      throw Error("Unexpected database query: " + sql);
    },
  };
  const mockFetch = async (url, init = {}) => {
    calls.push({
      type: "fetch",
      url,
      body: init.body && JSON.parse(init.body),
      method: init.method || "GET",
      headers: init.headers,
    });
    if (url.endsWith("/webhook/usage")) {
      const data =
        "usageResponse" in options
          ? options.usageResponse
          : {
              plan: "pro",
              request_limit: 5000,
              monthly_requests: 0,
              remaining: 5000,
            };
      return { ok: true, status: 200, text: async () => JSON.stringify(data) };
    }
    if (url.endsWith("/cancel"))
      return { ok: !options.cancelFailure, json: async () => subscription };
    if (url.includes("/v1/subscriptions/"))
      return { ok: true, json: async () => subscription };
    if (url.endsWith("/webhook/billing-update"))
      return {
        ok: !options.backendFailure,
        status: options.backendFailure ? 401 : 200,
        json: async () => ({ success: true, ignored: !!options.ignored }),
      };
    if (url.includes("/v1/plans/")) {
      if (options.planNetworkFailure) throw new TypeError("Provider secret body must not leak");
      return new Response(options.planRaw ?? JSON.stringify({
        id: "plan_current", period: "monthly", interval: 1,
        item: { currency: "INR", amount: 79900 }, ...options.plan,
      }), { status: options.planStatus || 200 });
    }
    if (url.includes("/v1/invoices?"))
      return { ok: true, json: async () => ({ items: [] }) };
    if (url.endsWith("/v1/subscriptions"))
      return { ok: true, json: async () => ({ id: "sub_new" }) };
    throw Error("Unexpected network call: " + url);
  };
  function load(path) {
    if (cache[path]) return cache[path];
    const exports = {};
    cache[path] = exports;
    const source = ts.transpileModule(fs.readFileSync(path, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
      },
    }).outputText;
    const context = {
      exports,
      Buffer,
      AbortSignal,
      URL,
      TextDecoder,
      setTimeout,
      clearTimeout,
      Request,
      console: { error: () => {} },
      process: {
        env: {
          AXON_API_URL: "https://backend.example",
          AXON_SIGNUP_SECRET: "test_signup",
          RAZORPAY_KEY_ID: "rzp_test_fixture",
          RAZORPAY_KEY_SECRET: "test_secret",
          RAZORPAY_PLAN_ID: "plan_current",
          RAZORPAY_WEBHOOK_SECRET: "test_webhook",
          ...options.env,
        },
      },
      fetch: mockFetch,
      require(name) {
        if (name === "server-only") return {};
        if (name === "@/lib/security/identity-map.cjs") return require("../lib/security/identity-map.cjs");
        if (name === "@/lib/db") return database;
        if (name === "next/server")
          return {
            NextResponse: {
              json: (body, opts) => ({ body, status: opts?.status || 200, headers: opts?.headers || {} }),
            },
          };
        if (name === "@clerk/nextjs/server")
          return {
            auth: async () => ({
              userId: options.signedOut ? null : (options.clerkUserId || "user_fixture"),
              sessionClaims: options.issuer ? {iss:options.issuer} : undefined,
            }),
            clerkClient: async () => clerk,
          };
        if (name === "@/lib/axon") return load("lib/axon.ts");
        if (name === "@/lib/razorpay") return load("lib/razorpay.ts");
        if (name === "@/lib/plans") return load("lib/plans.ts");
        if (name.startsWith("@/")) return load(name.slice(2) + ".ts");
        return require(name);
      },
    };
    vm.runInNewContext(source, context, { filename: path });
    return exports;
  }
  const post = async (body = {}) =>
    load("app/webhook/razorpay-verify/route.ts").POST(
      new Request("https://axon.example/webhook/razorpay-verify", {
        method: "POST",
        headers: {
          origin: "https://axon.example",
          "content-type": "application/json",
        },
        body: JSON.stringify(body),
      }),
    );
  return { post, load, calls, identities, ownershipReads, metadata, subscription, now };
}

for (const secret of ["test_secret", "new_rotation_secret"]) {
  test("credential overlap accepts checkout signed with " + (secret === "test_secret" ? "previous" : "new") + " secret", async () => {
    const f = fixture({env:{RAZORPAY_API_KEY_ID:"rzp_test_new",RAZORPAY_API_KEY_SECRET:"new_rotation_secret"}});
    const signature = crypto.createHmac("sha256", secret).update("pay_fixture|sub_fixture").digest("hex");
    const result = await f.post({razorpay_subscription_id:"sub_fixture",razorpay_payment_id:"pay_fixture",razorpay_signature:signature});
    assert.equal(result.status, 200);
    assert.equal(result.body.success, true);
    const providerCalls=f.calls.filter(c=>c.type==="fetch"&&c.url.startsWith("https://api.razorpay.com/"));
    assert(providerCalls.length>0);
    assert(providerCalls.every(c=>c.headers.Authorization==="Basic "+Buffer.from("rzp_test_new:new_rotation_secret").toString("base64")));
    const credentials = f.load("lib/razorpay-credentials.ts").razorpayApiCredentials();
    assert.equal(credentials.key,"rzp_test_new");
    assert.equal(credentials.secret,"new_rotation_secret");
  });
}
test("partial rotation configuration fails closed instead of falling back to old API credentials", async () => {
  const f=fixture({env:{RAZORPAY_API_KEY_ID:"rzp_test_new"}});
  const r=await f.load("app/webhook/razorpay-subscribe/route.ts").GET();
  assert.equal(r.status,503);
  assert(!f.calls.some(c=>c.type==="fetch"));
});
test("overlap never accepts unrelated or malformed checkout signatures", () => {
  const f=fixture({env:{RAZORPAY_API_KEY_ID:"rzp_test_new",RAZORPAY_API_KEY_SECRET:"new_rotation_secret"}});
  const verify=f.load("lib/razorpay-credentials.ts").verifyCheckoutSignature;
  for(const sig of ["0".repeat(64),"bad",crypto.createHmac("sha256","unrelated").update("pay_fixture|sub_fixture").digest("hex")]) assert.equal(verify("pay_fixture","sub_fixture",sig),false);
  const valid=crypto.createHmac("sha256","new_rotation_secret").update("pay_other|sub_fixture").digest("hex");
  assert.equal(verify("pay_fixture","sub_fixture",valid),false);
});

test("signed checkout persists verified billing dates before metadata updates", async () => {
  const f = fixture();
  const signature = crypto
    .createHmac("sha256", "test_secret")
    .update("pay_fixture|sub_fixture")
    .digest("hex");
  const result = await f.post({
    razorpay_subscription_id: "sub_fixture",
    razorpay_payment_id: "pay_fixture",
    razorpay_signature: signature,
  });
  assert.equal(result.body.success, true);
  const index = f.calls.findIndex((c) => c.type === "billing");
  assert.equal(f.calls[index].body.period_start, f.subscription.current_start);
  assert.equal(f.calls[index].body.period_end, f.subscription.current_end);
  assert.equal(f.calls[index].body.request_limit, 5000);
  assert.equal(typeof f.calls[index].body.occurred_at, "number");
  assert(
    f.calls.findIndex((c) => c.data?.privateMetadata.axonPlan === "pro") >
      index,
  );
});
test("database failure retains pending subscription and never marks account Pro", async () => {
  const f = fixture({ backendFailure: true });
  const result = await f.post({ subscriptionId: "sub_fixture" });
  assert.equal(result.status, 503);
  assert.equal(result.body.code, "BILLING_SYNC_PENDING");
  assert.equal(f.metadata.axonPlan, undefined);
  assert.equal(f.metadata.razorpayPendingSubscriptionId, "sub_fixture");
});
test("activation retry uses saved subscription without creating a payment", async () => {
  const f = fixture({
    metadata: { razorpayPendingSubscriptionId: "sub_fixture" },
  });
  const result = await f.post();
  assert.equal(result.body.success, true);
  assert.equal(f.metadata.razorpaySubscriptionId, "sub_fixture");
  assert(
    !f.calls.some(
      (c) => c.method === "POST" && c.url?.includes("api.razorpay.com"),
    ),
  );
});
test("reject another user subscription without changing billing", async () => {
  const f = fixture({
    subscription: { notes: { clerk_user_id: "someone_else" } },
  });
  const result = await f.post({ subscriptionId: "sub_fixture" });
  assert.equal(result.status, 403);
  assert(!f.calls.some((c) => c.type === "billing"));
});
test("invalid signature cannot activate an owned subscription", async () => {
  const f = fixture();
  const result = await f.post({
    razorpay_subscription_id: "sub_fixture",
    razorpay_payment_id: "pay_fixture",
    razorpay_signature: "0".repeat(64),
  });
  assert.equal(result.status, 400);
  assert.equal(result.body.code, "SIGNATURE_INVALID");
  assert.equal(f.metadata.axonPlan, undefined);
});
for (const [label, subscription] of [
  ["unpaid", { paid_count: 0 }],
  ["inactive", { status: "authenticated" }],
  ["missing dates", { current_start: null, current_end: null }],
  ["legacy plan", { plan_id: "plan_legacy" }],
]) {
  test(label + " never grants new Pro quota", async () => {
    const f = fixture({ subscription });
    const result = await f.post({ subscriptionId: "sub_fixture" });
    assert.equal(result.status, 503);
    assert.equal(f.metadata.axonPlan, undefined);
  });
}
test("ignored backend update is pending, not a false success", async () => {
  const f = fixture({ ignored: true });
  const result = await f.post({ subscriptionId: "sub_fixture" });
  assert.equal(result.status, 202);
  assert.equal(result.body.success, undefined);
  assert.equal(f.metadata.axonPlan, undefined);
});
test("existing paid subscription prevents another checkout", async () => {
  const f = fixture({
    metadata: { razorpayPendingSubscriptionId: "sub_fixture" },
  });
  const result = await f.load("app/webhook/razorpay-subscribe/route.ts").POST(
    new Request("https://axon.example/webhook/razorpay-subscribe", {
      method: "POST",
      headers: { origin: "https://axon.example" },
    }),
  );
  assert.equal(result.status, 409);
  assert.equal(result.body.code, "SUBSCRIPTION_EXISTS");
  assert(
    !f.calls.some(
      (c) => c.method === "POST" && c.url?.includes("api.razorpay.com"),
    ),
  );
});
test("missing recovery ID asks for subscription reference without charging", async () => {
  const f = fixture();
  const result = await f.post();
  assert.equal(result.status, 400);
  assert.equal(result.body.code, "SUBSCRIPTION_REQUIRED");
  assert.equal(f.calls.length, 0);
});

async function webhook(f, event, valid = true) {
  const raw = JSON.stringify({
    event,
    created_at: f.now,
    payload: {
      subscription: {
        entity: { id: "sub_fixture", notes: { clerk_user_id: "user_fixture" } },
      },
    },
  });
  const signature = valid
    ? crypto.createHmac("sha256", "test_webhook").update(raw).digest("hex")
    : "invalid";
  return f.load("app/webhook/razorpay/route.ts").POST(
    new Request("https://axon.example/webhook/razorpay", {
      method: "POST",
      headers: { "x-razorpay-signature": signature },
      body: raw,
    }),
  );
}
test("signed renewal syncs billing dates and saves the recoverable subscription", async () => {
  const f = fixture();
  const result = await webhook(f, "subscription.charged");
  assert.equal(result.status, 200);
  assert.equal(f.metadata.razorpaySubscriptionId, "sub_fixture");
  assert.equal(
    f.calls.find((c) => c.type === "billing").body.period_start,
    f.subscription.current_start,
  );
});
test("delayed cancellation uses current active provider state", async () => {
  const f = fixture();
  await webhook(f, "subscription.cancelled");
  assert.equal(f.calls.find((c) => c.type === "billing").body.plan, "pro");
});
test("cancellation of a different subscription cannot downgrade the current one", async () => {
  const f = fixture({
    metadata: { razorpaySubscriptionId: "sub_newer" },
    subscription: { status: "cancelled" },
  });
  await webhook(f, "subscription.cancelled");
  assert(!f.calls.some((c) => c.type === "billing"));
});
test("unsigned webhook makes no provider or backend requests", async () => {
  const f = fixture();
  const result = await webhook(f, "subscription.charged", false);
  assert.equal(result.status, 401);
  assert.equal(f.calls.length, 0);
});

const cancel = (f, body = { subscriptionId: "sub_fixture", confirmed: true }) =>
  f.load("app/webhook/razorpay-cancel/route.ts").POST(
    new Request("https://axon.example/webhook/razorpay-cancel", {
      method: "POST",
      headers: {
        origin: "https://axon.example",
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    }),
  );
test("cancellation requires sign-in and explicit confirmation", async () => {
  const signedOut = fixture({ signedOut: true });
  assert.equal((await cancel(signedOut)).status, 401);
  assert.equal(signedOut.calls.length, 0);
  const f = fixture();
  assert.equal(
    (await cancel(f, { subscriptionId: "sub_fixture" })).status,
    400,
  );
  assert.equal(f.calls.length, 0);
});
test("cancel renewal uses end-of-cycle and preserves paid entitlement", async () => {
  const f = fixture({
    metadata: { axonPlan: "pro", razorpaySubscriptionId: "sub_fixture" },
  });
  const result = await cancel(f);
  assert.equal(result.body.success, true);
  assert.equal(result.body.effectiveAt, f.subscription.current_end);
  const request = f.calls.find((c) => c.url?.endsWith("/cancel"));
  assert.equal(request.method, "POST");
  assert.equal(request.body.cancel_at_cycle_end, true);
  assert.equal(f.metadata.axonPlan, "pro");
  assert(!f.calls.some((c) => c.type === "billing"));
});
test("another user cannot cancel a subscription", async () => {
  const f = fixture({
    subscription: { notes: { clerk_user_id: "someone_else" } },
  });
  const result = await cancel(f);
  assert.equal(result.status, 403);
  assert(!f.calls.some((c) => c.url?.endsWith("/cancel")));
});
test("scheduled cancellation repeated does not send another cancellation", async () => {
  const f = fixture();
  await cancel(f);
  await cancel(f);
  assert.equal(f.calls.filter((c) => c.url?.endsWith("/cancel")).length, 1);
});
test("provider failure never reports cancellation success", async () => {
  const f = fixture({ cancelFailure: true });
  const result = await cancel(f);
  assert.equal(result.status, 503);
  assert.equal(f.metadata.razorpayCancellation, undefined);
});
test("legacy paid subscriptions can also stop renewal", async () => {
  const f = fixture({ subscription: { plan_id: "plan_legacy" } });
  assert.equal((await cancel(f)).body.success, true);
});
test("already cancelled subscription returns without another provider mutation", async () => {
  const f = fixture({ subscription: { status: "cancelled" } });
  const result = await cancel(f);
  assert.equal(result.body.alreadyCancelled, true);
  assert(!f.calls.some((c) => c.url?.endsWith("/cancel")));
});
test("scheduled cancellation remains visible after a page reload", async () => {
  const f = fixture({ metadata: { razorpaySubscriptionId: "sub_fixture" } });
  await cancel(f);
  const result = await f
    .load("app/webhook/subscription/route.ts")
    .GET({ url: "https://axon.example/webhook/subscription" });
  assert.equal(result.body.subscription.cancellationScheduled, true);
  assert.equal(result.body.subscription.canCancel, false);
});

test("usage exposes the authoritative Pro plan", async () => {
  const f = fixture({ metadata: { axonApiKey: "test_key" } });
  const result = await f
    .load("app/webhook/usage/route.ts")
    .GET(new Request("https://axon.example/webhook/usage"));
  assert.equal(result.body.plan, "pro");
  assert.equal(result.body.request_limit, 5000);
});
for (const data of [
  [],
  null,
  { request_limit: 5000 },
  { plan: "unknown", request_limit: 5000 },
]) {
  test(
    "missing or invalid backend plan never becomes a fake Free plan: " +
      JSON.stringify(data),
    async () => {
      const f = fixture({
        metadata: { axonApiKey: "test_key" },
        usageResponse: data,
      });
      const result = await f
        .load("app/webhook/usage/route.ts")
        .GET(new Request("https://axon.example/webhook/usage"));
      assert.equal(result.status, 503);
      assert.equal(result.body.plan, undefined);
    },
  );
}

test("a completed signed webhook replay does not repeat provider or entitlement work", async () => {
  const f = fixture();
  await webhook(f, "subscription.charged");
  const before = f.calls.length;
  const again = await webhook(f, "subscription.charged");
  assert.equal(again.body.duplicate, true);
  assert.equal(f.calls.length, before);
});

test("checkout refuses an uninitialized account before any provider call", async () => {
  const f = fixture({ usageResponse: null });
  const r = await f.load("app/webhook/razorpay-subscribe/route.ts").POST(
    new Request("https://axon.example/webhook/razorpay-subscribe", {
      method: "POST",
      headers: { origin: "https://axon.example" },
    }),
  );
  assert.equal(r.status, 503);
  assert.equal(f.calls.length, 0);
});
test("simultaneous free-account checkouts create one intended provider subscription", async () => {
  const f = fixture({ usageResponse: { plan: "free" } });
  const create = () =>
    f.load("app/webhook/razorpay-subscribe/route.ts").POST(
      new Request("https://axon.example/webhook/razorpay-subscribe", {
        method: "POST",
        headers: { origin: "https://axon.example" },
      }),
    );
  const results = await Promise.all([create(), create()]);
  assert.equal(results.filter((r) => r.status === 200).length, 1);
  assert.equal(
    f.calls.filter(
      (c) =>
        c.method === "POST" &&
        c.url === "https://api.razorpay.com/v1/subscriptions",
    ).length,
    1,
  );
});

test("unconfigured checkout returns a clear 503 without provider calls or checkout creation", async () => {
  const f = fixture({
    usageResponse: { plan: "free" },
    env: { RAZORPAY_KEY_ID: "", RAZORPAY_KEY_SECRET: "", RAZORPAY_PLAN_ID: "" },
  });
  const r = await f.load("app/webhook/razorpay-subscribe/route.ts").POST(
    new Request("https://axon.example/webhook/razorpay-subscribe", {
      method: "POST",
      headers: { origin: "https://axon.example" },
    }),
  );
  assert.equal(r.status, 503);
  assert.equal(r.body.code, "PAYMENTS_UNAVAILABLE");
  assert.match(r.body.error, /No payment has been taken/);
  assert.equal(f.calls.filter((c) => c.type === "fetch").length, 0);
});

test("a free account without a subscription has empty history even with payments disabled", async () => {
  const f = fixture({ env: { RAZORPAY_KEY_ID: "", RAZORPAY_KEY_SECRET: "" } });
  const r = await f.load("app/webhook/billing-history/route.ts").GET();
  assert.equal(r.status, 200);
  assert.equal(r.body.invoices.length, 0);
  assert.equal(f.calls.filter((c) => c.type === "fetch").length, 0);
});

test("history uses a durable subscription when the Clerk metadata copy is absent", async () => {
  const f = fixture({ savedCheckout: { subscription_id: "sub_durable" } });
  const r = await f.load("app/webhook/billing-history/route.ts").GET();
  assert.equal(r.status, 200);
  assert(
    f.calls.some(
      (c) =>
        c.type === "fetch" && c.url.includes("subscription_id=sub_durable"),
    ),
  );
});

test("existing subscription history fails visibly when provider credentials are absent", async () => {
  const f = fixture({
    savedCheckout: { subscription_id: "sub_durable" },
    env: { RAZORPAY_KEY_ID: "", RAZORPAY_KEY_SECRET: "" },
  });
  const r = await f.load("app/webhook/billing-history/route.ts").GET();
  assert.equal(r.status, 503);
  assert.equal(r.body.code, "PAYMENTS_UNAVAILABLE");
  assert.equal(f.calls.filter((c) => c.type === "fetch").length, 0);
});

for (const status of ["cancelled", "halted", "expired", "completed"]) {
  test(
    "canonical " +
      status +
      " state downgrades only the matching subscription at cycle end",
    async () => {
      const f = fixture({
        metadata: { razorpaySubscriptionId: "sub_fixture" },
        subscription: {
          status,
          current_end: Math.floor(Date.now() / 1000) - 60,
        },
      });
      const r = await webhook(
        f,
        "subscription." + (status === "halted" ? "halted" : status),
      );
      assert.equal(r.status, 200);
      const billing = f.calls.filter((c) => c.type === "billing");
      assert.equal(billing.length, 1);
      assert.equal(billing[0].body.plan, "free");
      assert.equal(billing[0].body.request_limit, 100);
    },
  );
}
test("an active provider state with expired paid dates does not grant a new paid period", async () => {
  const f = fixture({
    subscription: { current_end: Math.floor(Date.now() / 1000) - 60 },
  });
  const r = await webhook(f, "subscription.charged");
  assert.equal(r.status, 500);
  assert(!f.calls.some((c) => c.type === "billing"));
});
test("refund events cannot invent a new paid allowance or silently cancel a subscription", async () => {
  const f = fixture();
  const r = await webhook(f, "refund.processed");
  assert.equal(r.status, 200);
  assert(!f.calls.some((c) => c.type === "billing"));
  assert(
    !f.calls.some(
      (c) => c.method === "POST" && c.url?.includes("api.razorpay.com"),
    ),
  );
});

const migrationIssuer = "https://clerk.example.com";
function migrated(options = {}) {
  return fixture({clerkUserId:"user_NewOwner",issuer:migrationIssuer,...options,env:{
    AXON_IDENTITY_MIGRATION_ISSUER:migrationIssuer,
    AXON_IDENTITY_MIGRATION_MAP:JSON.stringify([{clerkUserId:"user_NewOwner",accountOwnerId:"user_fixture"}]),
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY:"pk_live_"+Buffer.from("clerk.example.com$").toString("base64"),
    ...options.env,
  }});
}
test("migrated activation preserves the legacy paid owner and billing dates while updating only the new Clerk identity", async () => {
  const f=migrated({metadata:{razorpayPendingSubscriptionId:"sub_fixture"}});
  const r=await f.post();
  assert.equal(r.status,200);
  const billing=f.calls.find(c=>c.type==="billing").body;
  assert.equal(billing.user_id,"user_fixture");
  assert.equal(billing.period_start,f.subscription.current_start);
  assert.equal(billing.period_end,f.subscription.current_end);
  assert(f.identities.length>0);
  assert(f.identities.every(c=>c.id==="user_NewOwner"));
  assert(f.ownershipReads.every(c=>c.owner==="user_fixture"));
});
test("migrated signed renewal resolves the current Clerk identity from legacy provider notes",async()=>{
  const f=migrated();const r=await webhook(f,"subscription.charged");
  assert.equal(r.status,200);
  assert.equal(f.calls.find(c=>c.type==="billing").body.user_id,"user_fixture");
  assert(f.identities.every(c=>c.id==="user_NewOwner"));
});
test("migrated status, cancellation and history retain provider ownership and current Clerk metadata",async()=>{
  for(const route of ["status","cancel","history"]){
    const f=migrated({metadata:{razorpaySubscriptionId:"sub_fixture"}});
    const r=route==="status"?await f.load("app/webhook/subscription/route.ts").GET({url:"https://axon.example/webhook/subscription"}):route==="cancel"?await cancel(f):await f.load("app/webhook/billing-history/route.ts").GET();
    assert.equal(r.status,200,route);
    assert(f.identities.length>0);
    assert(f.identities.every(c=>c.id==="user_NewOwner"),route);
    assert(f.ownershipReads.every(c=>c.owner==="user_fixture"),route);
  }
});
test("migrated checkout writes stable account ownership into new provider notes",async()=>{
  const f=migrated({usageResponse:{plan:"free"}});
  const r=await f.load("app/webhook/razorpay-subscribe/route.ts").POST(new Request("https://axon.example/webhook/razorpay-subscribe",{method:"POST",headers:{origin:"https://axon.example"}}));
  assert.equal(r.status,200);
  assert.equal(f.calls.find(c=>c.method==="POST"&&c.url.endsWith("/v1/subscriptions")).body.notes.clerk_user_id,"user_fixture");
  assert(f.identities.every(c=>c.id==="user_NewOwner"));
});
test("an unrelated production user cannot activate a migrated owner's subscription",async()=>{
  const f=migrated({clerkUserId:"user_Unrelated"});const r=await f.post({subscriptionId:"sub_fixture"});
  assert.equal(r.status,403);assert(!f.calls.some(c=>c.type==="billing"));
});


test("restore preserves a cancelled subscription's confirmed current paid cycle without charging", async () => {
  const f = fixture({ subscription: { status: "cancelled" }, metadata: { razorpaySubscriptionId: "sub_fixture" } });
  const r = await f.post({ subscriptionId: "sub_fixture" });
  assert.equal(r.status, 200);
  assert.equal(r.body.plan, "pro");
  const billing = f.calls.find(c => c.type === "billing").body;
  assert.equal(billing.period_start, f.subscription.current_start);
  assert.equal(billing.period_end, f.subscription.current_end);
  assert(!f.calls.some(c => c.method !== "GET" && c.url?.includes("api.razorpay.com")));
});

test("cancellation webhook preserves the matching subscription's unexpired paid period", async () => {
  const f = fixture({ subscription: { status: "cancelled" }, metadata: { razorpaySubscriptionId: "sub_fixture" } });
  const r = await webhook(f, "subscription.cancelled");
  assert.equal(r.status, 200);
  const billing = f.calls.filter(c => c.type === "billing");
  assert.equal(billing.length, 1);
  assert.equal(billing[0].body.plan, "pro");
  assert.equal(billing[0].body.period_start, f.subscription.current_start);
  assert.equal(billing[0].body.period_end, f.subscription.current_end);
});

for (const [label, changes] of [
  ["expired", {current_end: Math.floor(Date.now()/1000)-1}],
  ["unpaid", {paid_count: 0}],
  ["future", {current_start: Math.floor(Date.now()/1000)+100}],
  ["undated", {current_start:null,current_end:null}],
]) test("cancelled " + label + " subscription cannot restore Pro", async () => {
  const f = fixture({subscription:{status:"cancelled",...changes}});
  const r = await f.post({subscriptionId:"sub_fixture"});
  assert.equal(r.status,503);
  assert.equal(r.body.code,"ACTIVATION_PENDING");
  assert(!f.calls.some(c=>c.type==="billing"));
});


test("a delayed charge after cancellation still restores its verified unexpired paid cycle", async () => {
  const f=fixture({subscription:{status:"cancelled"}});
  const r=await webhook(f,"subscription.charged");
  assert.equal(r.status,200);
  assert.equal(f.calls.find(c=>c.type==="billing").body.plan,"pro");
  assert.equal(f.metadata.razorpaySubscriptionId,"sub_fixture");
});


test("Clerk metadata-copy failures cannot block or misreport a saved paid entitlement", async () => {
  const f=fixture({metadataFailure:true,savedCheckout:{subscription_id:"sub_fixture"}});
  const r=await f.post({subscriptionId:"sub_fixture"});
  assert.equal(r.status,200);assert.equal(r.body.success,true);assert.equal(r.body.plan,"pro");
  const billing=f.calls.filter(c=>c.type==="billing");assert.equal(billing.length,1);
  assert.equal(billing[0].body.period_start,f.subscription.current_start);
  assert.equal(billing[0].body.period_end,f.subscription.current_end);
});


test("signed-in plan check is read only, private, redacted and performs one provider GET", async () => {
  const f = fixture({env:{RAZORPAY_KEY_ID:"rzp_live_fixture",VERCEL_ENV:"production"}});
  const r = await f.load("app/webhook/razorpay-subscribe/route.ts").GET();
  assert.equal(r.status,200);
  assert.equal(r.headers["Cache-Control"],"private, no-store");
  assert.equal(r.body.verified,true);
  assert.equal(r.body.readOnly,true);
  assert.equal(r.body.mode,"live");
  assert.equal(r.body.amountPaise,79900);
  assert.equal(r.body.currency,"INR");
  assert.equal(r.body.period,"monthly");
  assert.equal(r.body.interval,1);
  assert(!JSON.stringify(r.body).includes("fixture"));
  assert(!JSON.stringify(r.body).includes("secret"));
  const network=f.calls.filter(c=>c.type==="fetch");
  assert.equal(network.length,1);
  assert.equal(network[0].method,"GET");
  assert(network[0].url.endsWith("/v1/plans/plan_current"));
  assert.equal(f.identities.length,0);
  assert.equal(f.calls.filter(c=>c.type==="billing"||c.type==="metadata").length,0);
});
for(const [label,opts,status,code] of [
  ["signed out",{signedOut:true},401,"UNAUTHORIZED"],
  ["rate limited",{rateLimited:true},429,"RATE_LIMITED"],
  ["Test key in production",{env:{VERCEL_ENV:"production"}},503,"PAYMENTS_UNAVAILABLE"],
  ["missing config",{env:{RAZORPAY_KEY_SECRET:""}},503,"PAYMENTS_UNAVAILABLE"],
  ["invalid mode",{env:{RAZORPAY_KEY_ID:"unknown"}},503,"PAYMENTS_UNAVAILABLE"],
  ["wrong amount",{plan:{item:{currency:"INR",amount:299900}}},503,"PLAN_MISMATCH"],
  ["wrong currency",{plan:{item:{currency:"USD",amount:79900}}},503,"PLAN_MISMATCH"],
  ["wrong cadence",{plan:{interval:12}},503,"PLAN_MISMATCH"],
  ["wrong plan identity",{plan:{id:"plan_wrong"}},503,"PLAN_MISMATCH"],
  ["provider unavailable",{planStatus:503},502,"PLAN_UNAVAILABLE"],
  ["transport failure",{planNetworkFailure:true},502,"PLAN_UNAVAILABLE"],
  ["malformed body",{planRaw:"not-json"},502,"PLAN_UNAVAILABLE"],
  ["oversized body",{planRaw:"x".repeat(17000)},502,"PLAN_UNAVAILABLE"],
]) test("read-only plan check fails closed: "+label,async()=>{
  const f=fixture(opts),r=await f.load("app/webhook/razorpay-subscribe/route.ts").GET();
  assert.equal(r.status,status);assert.equal(r.body.code,code);
  assert.equal(r.headers["Cache-Control"],"private, no-store");
  assert(!JSON.stringify(r.body).includes("test_secret"));
  assert(!f.calls.some(c=>c.type==="fetch"&&c.method!=="GET"));
  assert(!f.calls.some(c=>c.type==="billing"||c.type==="metadata"));
  if([401,429].includes(status)||code==="PAYMENTS_UNAVAILABLE")assert.equal(f.calls.length,0);
});

for (const [label, options] of [
  ["wrong pricing", {plan:{item:{currency:"INR",amount:299900}}}],
  ["provider outage", {planStatus:503}],
  ["Test key on Production", {env:{VERCEL_ENV:"production"}}],
]) test("checkout shares strict pricing gate before any subscription write: "+label, async()=>{
  const f=fixture({...options,usageResponse:{plan:"free",period_active:false}});
  const r=await f.load("app/webhook/razorpay-subscribe/route.ts").POST(new Request("https://axon.example/webhook/razorpay-subscribe",{method:"POST",headers:{origin:"https://axon.example"}}));
  assert(r.status>=400);
  assert(!f.calls.some(c=>c.type==="fetch"&&c.method!=="GET"));
  assert(!f.calls.some(c=>c.type==="billing"||c.type==="metadata"));
  assert.equal(f.identities.length,0);
});
