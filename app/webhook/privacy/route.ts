import { accountRoute } from "@/lib/account";
import { query } from "@/lib/db";
import { readObject, HttpError } from "@/lib/security/http";
export async function GET(request: Request) {
  return accountRoute(request, async (userId) => ({
    requests: await query(
      `SELECT r.id,r.kind,r.state,r.created_at,r.completed_at,
       COALESCE((to_jsonb(r)->>'automation_requested')::boolean,false) AS automation_requested,
       CASE WHEN r.state NOT IN ('pending','processing') THEN NULL
        WHEN r.kind='delete' AND q.plan<>'free' AND q.period_end>now() THEN 'PAID_PERIOD_ACTIVE'
        WHEN to_jsonb(r)->>'last_error' IN ('SUBSCRIPTION_CLOSURE_REQUIRED','CHECKOUT_REVIEW_REQUIRED','VERIFIED_EMAIL_REQUIRED','RECOVERY_REVIEW_REQUIRED','PAYMENT_PROVIDER_ACCESS_REQUIRED','PAYMENT_VERIFICATION_UNAVAILABLE') THEN to_jsonb(r)->>'last_error'
        WHEN to_jsonb(r)->>'last_error' IS NOT NULL THEN 'PROCESSING_REQUIRES_ATTENTION'
        ELSE NULL END AS processing_issue
       FROM axon_security.privacy_requests r
       LEFT JOIN public.axon_account_quota q ON q.user_id=r.user_id
       WHERE r.user_id=$1 ORDER BY r.created_at DESC LIMIT 20`,
      [userId],
    ),
  }));
}
export async function POST(request: Request) {
  return accountRoute(
    request,
    async (userId) => {
      if (process.env.AXON_PRIVACY_AUTOMATION_ENABLED !== "true")
        throw new HttpError(503, "PRIVACY_AUTOMATION_UNAVAILABLE", "Account data processing is temporarily unavailable. Contact axonapiai2026@gmail.com.");
      const b = await readObject(request);
      if (
        !["export", "delete"].includes(String(b.kind)) ||
        b.confirmed !== true || b.automatic !== true
      )
        throw new HttpError(
          400,
          "CONFIRMATION_REQUIRED",
          "Confirm whether you are requesting an export or deletion.",
        );
      const rows = await query(
        "INSERT INTO axon_security.privacy_requests(user_id,kind,automation_requested) VALUES($1,$2,true) ON CONFLICT(user_id,kind) WHERE state IN ('pending','processing') DO UPDATE SET automation_requested=true RETURNING id,kind,state",
        [userId, b.kind],
      );
      return {
        request: rows[0],
        message: "Your request is queued for automatic processing. Export delivery goes to your verified account email. Deletion waits until subscription closure and active validation work have cleared.",
      };
    },
    { write: true, scope: "privacy-request", maximum: 3 },
  );
}
