import { razorpayApiCredentials } from "@/lib/razorpay-credentials";
import { accountIdentityFromSession } from "@/lib/security/account-identity";
import { accountUsage } from "@/lib/account-data";
import {
  savedCheckout,
  beginCheckout,
  finishCheckout,
  ambiguousCheckout,
  clearTerminalCheckout,
} from "@/lib/billing-state";
import {
  assertSameOrigin,
  failure,
  HttpError,
  privateJson,
} from "@/lib/security/http";
import { limitRequest } from "@/lib/security/rate-limit";
import { NextResponse } from "next/server";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { PRO_MONTHLY_PRICE_INR } from "@/lib/plans";
import { fetchSubscription, requireOwnedSubscription } from "@/lib/razorpay";

/**
 * Creates a Razorpay subscription for the signed-in user and returns the ids
 * the browser needs to open Razorpay Checkout. The Clerk user id travels in
 * the subscription notes so webhooks can map payments back to the user.
 */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    return await subscribe();
  } catch (error) {
    return failure(error);
  }
}
/** Read-only plan acceptance; never creates or changes a subscription. */
export async function GET() {
  try {
    const { userId: clerkUserId, sessionClaims } = await auth();
    if (!clerkUserId)
      return privateJson(
        {
          code: "UNAUTHORIZED",
          error: "Sign in to check subscription pricing.",
        },
        401,
      );
    const { accountOwnerId: userId } = accountIdentityFromSession(
      clerkUserId,
      sessionClaims?.iss,
    );
    await limitRequest("payment-plan-check", userId, 3, 300);
    await limitRequest(
      "payment-plan-check-global",
      "configured-provider",
      20,
      60,
    );
    const plan = await verifiedPricing();
    return privateJson({
      verified: true,
      readOnly: true,
      ...plan,
      checkedAt: new Date().toISOString(),
    });
  } catch (error) {
    return failure(error);
  }
}

async function verifiedPricing() {
  const { key: keyId, secret: keySecret } = razorpayApiCredentials();
  const planId = process.env.RAZORPAY_PLAN_ID;
  const mode = keyId?.startsWith("rzp_live_")
    ? "live"
    : keyId?.startsWith("rzp_test_")
      ? "test"
      : undefined;
  if (
    !keyId ||
    !keySecret ||
    !/^plan_[a-zA-Z0-9]+$/.test(planId || "") ||
    !mode ||
    (process.env.VERCEL_ENV === "production" && mode !== "live")
  ) {
    throw new HttpError(
      503,
      "PAYMENTS_UNAVAILABLE",
      "Subscription pricing is not configured correctly.",
    );
  }
  let plan: {
    id?: string;
    period?: string;
    interval?: number;
    item?: { currency?: string; amount?: number };
  };
  try {
    const response = await fetch(
      `https://api.razorpay.com/v1/plans/${encodeURIComponent(planId!)}`,
      {
        method: "GET",
        headers: {
          Authorization:
            "Basic " + Buffer.from(`${keyId}:${keySecret}`).toString("base64"),
        },
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(10000),
      },
    );
    if (!response.ok || !response.body) {
      await response.body?.cancel();
      throw new Error("Provider lookup failed");
    }
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 16_384) throw new Error("Provider response too large");
        chunks.push(value);
      }
    } finally {
      await reader.cancel().catch(() => {});
    }
    plan = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!plan || typeof plan !== "object" || Array.isArray(plan))
      throw new Error("Invalid plan response");
  } catch {
    throw new HttpError(
      502,
      "PLAN_UNAVAILABLE",
      "Could not verify subscription pricing. No payment was started.",
    );
  }
  if (
    plan.id !== planId ||
    plan.period !== "monthly" ||
    plan.interval !== 1 ||
    plan.item?.currency !== "INR" ||
    plan.item?.amount !== PRO_MONTHLY_PRICE_INR * 100
  ) {
    throw new HttpError(
      503,
      "PLAN_MISMATCH",
      "Pro checkout is being updated. Please try again later.",
    );
  }
  return {
    provider: "Razorpay",
    mode,
    period: "monthly",
    interval: 1,
    currency: "INR",
    amountPaise: PRO_MONTHLY_PRICE_INR * 100,
  };
}

async function subscribe() {
  const { userId: clerkUserId, sessionClaims } = await auth();
  if (!clerkUserId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { accountOwnerId: userId } = accountIdentityFromSession(
    clerkUserId,
    sessionClaims?.iss,
  );
  await limitRequest("checkout", userId, 5);
  const usage = await accountUsage(userId);
  if (usage.plan !== "free" && usage.period_active)
    throw new HttpError(
      409,
      "SUBSCRIPTION_EXISTS",
      "Your paid plan is already active. Manage the existing subscription before starting another checkout.",
    );
  const { key: keyId, secret: keySecret } = razorpayApiCredentials();
  const planId = process.env.RAZORPAY_PLAN_ID;
  if (!keyId || !keySecret || !planId) {
    throw new HttpError(
      503,
      "PAYMENTS_UNAVAILABLE",
      "Checkout is temporarily unavailable. No payment has been taken. Please try again later.",
    );
  }

  // Checkout and the read-only acceptance route use the same strict plan gate.
  await verifiedPricing();
  const authorization =
    "Basic " + Buffer.from(`${keyId}:${keySecret}`).toString("base64");

  const client = await clerkClient();
  const user = await client.users.getUser(clerkUserId);
  const email = user.primaryEmailAddress?.emailAddress ?? "";
  const durable = await savedCheckout(userId);
  const existingId =
    durable?.subscription_id ||
    user.privateMetadata.razorpayPendingSubscriptionId ||
    user.privateMetadata.razorpaySubscriptionId;
  if (typeof existingId === "string") {
    try {
      const existing = await fetchSubscription(existingId);
      requireOwnedSubscription(existing, userId);
      if (
        existing.status === "active" ||
        (existing.paid_count > 0 &&
          (!["cancelled", "completed", "expired"].includes(existing.status) ||
            (existing.current_end || 0) > Math.floor(Date.now() / 1000)))
      ) {
        return NextResponse.json(
          {
            code: "SUBSCRIPTION_EXISTS",
            error:
              "An existing payment needs activation. Restore your subscription without paying again.",
          },
          { status: 409 },
        );
      }
      if (
        existing.plan_id === planId &&
        ["created", "authenticated"].includes(existing.status)
      ) {
        return NextResponse.json({ subscriptionId: existing.id, keyId });
      }
      if (["cancelled", "completed", "expired"].includes(existing.status))
        await clearTerminalCheckout(userId, existing.id);
    } catch {
      return NextResponse.json(
        {
          code: "SUBSCRIPTION_EXISTS",
          error:
            "An existing subscription could not be checked. Restore it before starting another payment.",
        },
        { status: 503 },
      );
    }
  }

  const operationId = await beginCheckout(userId, planId);
  try {
    const res = await fetch("https://api.razorpay.com/v1/subscriptions", {
      method: "POST",
      headers: {
        Authorization: authorization,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        plan_id: planId,
        total_count: 60, // bill monthly for up to 5 years unless cancelled
        customer_notify: 1,
        notes: { clerk_user_id: userId, email, axon_operation_id: operationId },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });

    if (!res.ok) {
      console.error("Razorpay subscription create failed", res.status);
      await ambiguousCheckout(userId, operationId);
      return NextResponse.json(
        { error: "Could not create subscription" },
        { status: 502 },
      );
    }

    const subscription = await res.json();
    if (
      typeof subscription.id !== "string" ||
      !/^sub_[a-zA-Z0-9]+$/.test(subscription.id)
    )
      throw new Error("Invalid provider response");
    await finishCheckout(userId, operationId, subscription.id);
    await client.users
      .updateUserMetadata(clerkUserId, {
        privateMetadata: { razorpayPendingSubscriptionId: subscription.id },
      })
      .catch(() => console.error("Checkout metadata needs reconciliation"));
    return NextResponse.json({ subscriptionId: subscription.id, keyId });
  } catch (error) {
    await ambiguousCheckout(userId, operationId);
    throw error;
  }
}
