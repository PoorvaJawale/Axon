type ActivationResponse = { success?: boolean; code?: string; error?: string };
export type ActivationResult =
  { success: true } | { success: false; error: string };
const retryableCodes = new Set([
  "ACTIVATION_PENDING",
  "BILLING_SYNC_PENDING",
  "PROVIDER_UNAVAILABLE",
]);
/** Retry verification only. This function cannot create, charge or cancel a subscription. */
export async function verifySubscriptionActivation(
  payload: Record<string, string | undefined>,
  pause: (milliseconds: number) => Promise<void> = (milliseconds) =>
    new Promise((resolve) => setTimeout(resolve, milliseconds)),
): Promise<ActivationResult> {
  let error =
    "Activation is still pending. Check activation again without making another payment.";
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch("/webhook/razorpay-verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15_000),
      });
      const data: ActivationResponse | null = await response
        .json()
        .catch(() => null);
      if (response.ok && data?.success === true) return { success: true };
      error = data?.error || error;
      const retryable =
        response.status === 429 ||
        (data?.code ? retryableCodes.has(data.code) : response.status >= 500);
      if ([400, 401, 403, 404].includes(response.status) || !retryable)
        return { success: false, error };
    } catch {
      error =
        "The activation check was interrupted. Check activation again without making another payment.";
    }
    if (attempt < 2) await pause(attempt === 0 ? 1_000 : 2_500);
  }
  return { success: false, error };
}
