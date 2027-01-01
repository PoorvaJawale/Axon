// Read-only cloud build check. Provider secrets stay in their deployment env.
// --require-provider also blocks on temporary provider/network unavailability.
// Retry only transient read failures; never accept an unverified plan.
async function lookupPlan(key, secret, id) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(
        "https://api.razorpay.com/v1/plans/" + encodeURIComponent(id),
        {
          headers: {
            Authorization: "Basic " + Buffer.from(key + ":" + secret).toString("base64"),
          },
          redirect: "error",
          signal: AbortSignal.timeout(15000),
        },
      );
      if (!response.ok) {
        await response.body?.cancel();
        if ((response.status === 429 || response.status >= 500) && attempt < 2) {
          await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
          continue;
        }
        throw Error("PAYMENT_PLAN_LOOKUP_FAILED_HTTP_" + response.status);
      }
      let text = "", size = 0;
      for await (const chunk of response.body) {
        size += chunk.byteLength;
        if (size > 16384) {
          throw Error("PAYMENT_PLAN_RESPONSE_TOO_LARGE");
        }
        text += Buffer.from(chunk).toString("utf8");
      }
      try { return JSON.parse(text); }
      catch { throw Error("PAYMENT_PLAN_RESPONSE_INVALID"); }
    } catch (error) {
      const timeout = error.name === "TimeoutError" || error.name === "AbortError";
      const transient = timeout || error instanceof TypeError;
      if (!transient) throw error;
      if (attempt === 2) {
        throw Error(timeout ? "PAYMENT_PLAN_LOOKUP_TIMED_OUT" : "PAYMENT_PLAN_LOOKUP_UNAVAILABLE");
      }
      await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
    }
  }
}

async function main() {
  const rotating = !!(process.env.RAZORPAY_API_KEY_ID || process.env.RAZORPAY_API_KEY_SECRET);
  const key = rotating ? process.env.RAZORPAY_API_KEY_ID : process.env.RAZORPAY_KEY_ID,
    secret = rotating ? process.env.RAZORPAY_API_KEY_SECRET : process.env.RAZORPAY_KEY_SECRET,
    id = process.env.RAZORPAY_PLAN_ID;
  if (!key && !secret && !id && process.env.VERCEL_ENV !== "production") {
    console.log(
      "Provider preflight skipped: no payment configuration in this build.",
    );
    return;
  }
  if (!key || !secret || !id || !/^plan_[a-zA-Z0-9]+$/.test(id))
    throw Error("PAYMENT_CONFIGURATION_INCOMPLETE");
  const mode = key.startsWith("rzp_live_")
    ? "live"
    : key.startsWith("rzp_test_")
      ? "test"
      : "unknown";
  if (process.env.VERCEL_ENV === "production" && mode !== "live")
    throw Error("PRODUCTION_PAYMENTS_REQUIRE_LIVE_MODE");
  if (mode === "unknown") throw Error("PAYMENT_KEY_MODE_INVALID");
  let plan;
  try {
    plan = await lookupPlan(key, secret, id);
  } catch (error) {
    const unavailable = /^(PAYMENT_PLAN_LOOKUP_TIMED_OUT|PAYMENT_PLAN_LOOKUP_UNAVAILABLE|PAYMENT_PLAN_LOOKUP_FAILED_HTTP_(429|5[0-9]{2}))$/.test(error.message);
    if (!unavailable || process.argv.includes("--require-provider")) throw error;
    console.warn(
      "Provider verification deferred: " + error.message +
      ". Payment availability and pricing are NOT verified by this build. " +
      "Checkout independently requires provider plan verification before creating a subscription. " +
      "Run npm run payments:verify for the strict read-only provider check.",
    );
    return;
  }
  const summary = {
      provider: "Razorpay",
      mode,
      period: plan.period,
      interval: plan.interval,
      currency: plan.item?.currency,
      amountPaise: plan.item?.amount,
      readOnly: true,
    };
  console.log("Provider configuration: " + JSON.stringify(summary));
  if (
    mode === "unknown" ||
    plan.period !== "monthly" ||
    plan.interval !== 1 ||
    plan.item?.currency !== "INR" ||
    plan.item?.amount !== 79900
  )
    throw Error("PAYMENT_PLAN_MUST_BE_MONTHLY_INR_79900");
}
main().catch((e) => {
  console.error("Provider preflight failed:", e.message);
  process.exitCode = 1;
});
