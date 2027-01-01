import { razorpayApiCredentials } from "@/lib/razorpay-credentials";
import { setUserPlan } from "@/lib/axon";
import { PRO_VALIDATION_LIMIT } from "@/lib/plans";

export type RazorpaySubscription = {
  id: string;
  plan_id: string;
  status: string;
  paid_count: number;
  current_start: number | null;
  current_end: number | null;
  notes?: Record<string, string>;
};
export class BillingSyncError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
export async function fetchSubscription(
  id: string,
): Promise<RazorpaySubscription> {
  const { key, secret } = razorpayApiCredentials();
  if (!key || !secret)
    throw new BillingSyncError(
      "PAYMENTS_CONFIGURATION",
      "Payments are not configured",
    );
  if (!/^sub_[a-zA-Z0-9]+$/.test(id))
    throw new BillingSyncError(
      "INVALID_SUBSCRIPTION",
      "Invalid subscription ID",
    );
  const response = await fetch(
    `https://api.razorpay.com/v1/subscriptions/${encodeURIComponent(id)}`,
    {
      headers: {
        Authorization:
          "Basic " + Buffer.from(`${key}:${secret}`).toString("base64"),
      },
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    },
  );
  if (!response.ok)
    throw new BillingSyncError(
      "PROVIDER_UNAVAILABLE",
      "Could not confirm the subscription with Razorpay",
    );
  const subscription = await response.json();
  if (subscription.id !== id)
    throw new BillingSyncError(
      "INVALID_SUBSCRIPTION",
      "Subscription ID mismatch",
    );
  return subscription;
}
export function requireOwnedSubscription(
  subscription: RazorpaySubscription,
  userId: string,
) {
  if (subscription.notes?.clerk_user_id !== userId) {
    throw new BillingSyncError(
      "SUBSCRIPTION_OWNERSHIP",
      "This subscription does not belong to the signed-in account",
    );
  }
}
/** Cancellation stops renewal; a confirmed, unexpired paid cycle still grants access. */
export function hasCurrentPaidAccess(subscription: RazorpaySubscription) {
  const now = Math.floor(Date.now() / 1000);
  return (
    ["active", "cancelled"].includes(subscription.status) &&
    Number.isSafeInteger(subscription.paid_count) &&
    subscription.paid_count > 0 &&
    Number.isSafeInteger(subscription.current_start) &&
    Number.isSafeInteger(subscription.current_end) &&
    !!subscription.current_start &&
    !!subscription.current_end &&
    subscription.current_start <= now &&
    subscription.current_end > now &&
    subscription.current_end > subscription.current_start
  );
}
export async function activateSubscription(
  subscription: RazorpaySubscription,
  userId: string,
  occurredAt: number,
) {
  requireOwnedSubscription(subscription, userId);
  if (subscription.plan_id !== process.env.RAZORPAY_PLAN_ID) {
    throw new BillingSyncError(
      "LEGACY_PLAN",
      "This subscription needs a separate plan migration. Contact support; do not pay again.",
    );
  }
  if (!hasCurrentPaidAccess(subscription)) {
    throw new BillingSyncError(
      "ACTIVATION_PENDING",
      "Razorpay has not confirmed a current paid billing period yet",
    );
  }
  return setUserPlan(userId, "pro", PRO_VALIDATION_LIMIT, {
    period_start: subscription.current_start!,
    period_end: subscription.current_end!,
    occurred_at: occurredAt,
  });
}
