/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  vm = require("node:vm");
async function fixture(options = {}) {
  const lines = [],
    errors = [],
    warnings = [],
    state = { calls: 0 };
  const env = options.empty
    ? {}
    : {
        VERCEL_ENV: "production",
        RAZORPAY_KEY_ID: options.testMode
          ? "rzp_test_fixture"
          : "rzp_live_fixture",
        RAZORPAY_KEY_SECRET: "NEVER_PRINT_THIS_PROVIDER_SECRET",
        RAZORPAY_PLAN_ID: "plan_fixture",
      };
  await vm.runInNewContext(
    fs.readFileSync("scripts/provider-preflight.cjs", "utf8"),
    {
      process: {
        env,
        argv: options.build ? ["node", "provider-preflight.cjs"] : ["node", "provider-preflight.cjs", "--require-provider"],
        set exitCode(code) {
          state.exitCode = code;
        },
      },
      Buffer,
      AbortSignal,
      TypeError,
      setTimeout: (callback) => callback(),
      console: {
        log: (s) => lines.push(s),
        warn: (s) => warnings.push(s),
        error: (...s) => errors.push(s.join(" ")),
      },
      fetch: async (url, settings) => {
        state.calls++;
        if (state.calls <= (options.timeouts || 0)) {
          const error = Error("NEVER_PRINT_THIS_PROVIDER_SECRET");
          error.name = "TimeoutError";
          throw error;
        }
        if (options.networkFailure) throw new TypeError("NEVER_PRINT_THIS_PROVIDER_SECRET");
        assert.equal(url, "https://api.razorpay.com/v1/plans/plan_fixture");
        assert.equal(settings.redirect, "error");
        return Response.json(
          {
            period: "monthly",
            interval: 1,
            item: {
              currency: "INR",
              amount: options.wrongPrice ? 299900 : 79900,
            },
          },
          { status: options.unauthorized ? 401 : options.providerFailure ? 503 : 200 },
        );
      },
    },
  );
  assert(
    !JSON.stringify([...lines, ...errors, ...warnings]).includes(
      "NEVER_PRINT_THIS_PROVIDER_SECRET",
    ),
  );
  return { lines, errors, warnings, state };
}
test("deployment payment preflight validates live monthly INR 799 pricing without mutating provider state or logging secrets", async () => {
  const good = await fixture();
  assert.equal(good.state.calls, 1);
  assert.equal(good.state.exitCode, undefined);
  assert(good.lines.some((s) => s.includes('"amountPaise":79900')));
  const bad = await fixture({ wrongPrice: true });
  assert.equal(bad.state.exitCode, 1);
  assert(
    bad.errors.some((s) =>
      s.includes("PAYMENT_PLAN_MUST_BE_MONTHLY_INR_79900"),
    ),
  );
  const failed = await fixture({ providerFailure: true });
  assert.equal(failed.state.exitCode, 1);
  assert(failed.errors.some((s) => s.includes("PAYMENT_PLAN_LOOKUP_FAILED")));
});
test("deployment payment preflight skips unconfigured CI and rejects test credentials in a Production deployment", async () => {
  const empty = await fixture({ empty: true });
  assert.equal(empty.state.calls, 0);
  assert.equal(empty.state.exitCode, undefined);
  const testMode = await fixture({ testMode: true });
  assert.equal(testMode.state.calls, 0);
  assert.equal(testMode.state.exitCode, 1);
});

test("payment preflight retries transient failures within a fixed bound and still fails closed", async () => {
  const recovered = await fixture({ timeouts: 1 });
  assert.equal(recovered.state.calls, 2);
  assert.equal(recovered.state.exitCode, undefined);
  const timeout = await fixture({ timeouts: 3 });
  assert.equal(timeout.state.calls, 3);
  assert.equal(timeout.state.exitCode, 1);
  assert(timeout.errors.some((s) => s.includes("PAYMENT_PLAN_LOOKUP_TIMED_OUT")));
  const network = await fixture({ networkFailure: true });
  assert.equal(network.state.calls, 3);
  assert.equal(network.state.exitCode, 1);
  const unauthorized = await fixture({ unauthorized: true });
  assert.equal(unauthorized.state.calls, 1);
  assert.equal(unauthorized.state.exitCode, 1);
  assert(unauthorized.errors.some((s) => s.includes("PAYMENT_PLAN_LOOKUP_FAILED_HTTP_401")));
  const wrongPrice = await fixture({ wrongPrice: true });
  assert.equal(wrongPrice.state.calls, 1);
  assert.equal(wrongPrice.state.exitCode, 1);
});

test("builds report transient provider unavailability without claiming verification, while configuration errors still block", async () => {
  for (const options of [{ timeouts: 3 }, { networkFailure: true }, { providerFailure: true }]) {
    const result = await fixture({ ...options, build: true });
    assert.equal(result.state.calls, 3);
    assert.equal(result.state.exitCode, undefined);
    assert.equal(result.warnings.length, 1);
    assert.match(result.warnings[0], /NOT verified/);
    assert.equal(result.lines.some((s) => s.includes("Provider configuration:")), false);
  }
  for (const options of [{ unauthorized: true }, { wrongPrice: true }, { testMode: true }]) {
    const result = await fixture({ ...options, build: true });
    assert.equal(result.state.exitCode, 1);
    assert.equal(result.warnings.length, 0);
  }
});
