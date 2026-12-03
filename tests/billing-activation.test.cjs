/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  vm = require("node:vm"),
  ts = require("typescript");
function fixture(responses) {
  const calls = [],
    pauses = [],
    exports = {};
  vm.runInNewContext(
    ts.transpileModule(fs.readFileSync("lib/billing-activation.ts", "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText,
    {
      exports,
      AbortSignal,
      setTimeout,
      fetch: async (url, init) => {
        calls.push({ url, body: JSON.parse(init.body), method: init.method });
        const r = responses.shift();
        if (r instanceof Error) throw r;
        return {
          ok: r.status >= 200 && r.status < 300,
          status: r.status,
          json: async () => r.body,
        };
      },
    },
  );
  return {
    calls,
    pauses,
    run: (payload) =>
      exports.verifySubscriptionActivation(payload, async (ms) => {
        pauses.push(ms);
      }),
  };
}
test("normal payment activation needs one verification and no new checkout", async () => {
  const f = fixture([{ status: 200, body: { success: true } }]);
  const r = await f.run({ razorpay_subscription_id: "sub_test" });
  assert.equal(r.success, true);
  assert.equal(f.calls.length, 1);
  assert.equal(f.calls[0].url, "/webhook/razorpay-verify");
});
test("transient saving failures retry the identical signed callback at most three times", async () => {
  const f = fixture([
    { status: 503, body: { code: "BILLING_SYNC_PENDING" } },
    { status: 503, body: { code: "PROVIDER_UNAVAILABLE" } },
    { status: 200, body: { success: true } },
  ]);
  const payload = {
    razorpay_subscription_id: "sub_test",
    razorpay_payment_id: "pay_test",
    razorpay_signature: "fixture",
  };
  const r = await f.run(payload);
  assert.equal(r.success, true);
  assert.equal(f.calls.length, 3);
  assert(
    f.calls.every(
      (c) =>
        JSON.stringify(c.body) === JSON.stringify(payload) &&
        c.url === "/webhook/razorpay-verify" &&
        c.method === "POST",
    ),
  );
  assert.deepEqual(f.pauses, [1000, 2500]);
});
test("provider activation pending is rechecked without treating 202 as success", async () => {
  const f = fixture([
    { status: 202, body: { code: "ACTIVATION_PENDING" } },
    { status: 200, body: { success: true } },
  ]);
  assert.equal((await f.run({ subscriptionId: "sub_test" })).success, true);
  assert.equal(f.calls.length, 2);
});
for (const [status, code] of [
  [403, "SUBSCRIPTION_OWNERSHIP"],
  [400, "SIGNATURE_INVALID"],
  [503, "LEGACY_PLAN"],
  [401, "UNAUTHORIZED"],
])
  test(code + " stops immediately rather than silently retrying", async () => {
    const f = fixture([{ status, body: { code, error: "Needs review" } }]);
    const r = await f.run({ subscriptionId: "sub_test" });
    assert.equal(r.success, false);
    assert.equal(f.calls.length, 1);
    assert.equal(f.pauses.length, 0);
  });
test("network failures stop after three verification attempts and keep a no-payment recovery message", async () => {
  const f = fixture([
    new Error("network"),
    new Error("network"),
    new Error("network"),
  ]);
  const r = await f.run({ subscriptionId: "sub_test" });
  assert.equal(r.success, false);
  assert.equal(f.calls.length, 3);
  assert.match(r.error, /without making another payment/);
});
