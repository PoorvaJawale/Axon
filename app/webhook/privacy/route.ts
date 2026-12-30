import { accountRoute } from "@/lib/account";
import { query } from "@/lib/db";
import { readObject, HttpError } from "@/lib/security/http";
export async function GET(request: Request) {
  return accountRoute(request, async (userId) => ({
    requests: await query(
      "SELECT id,kind,state,created_at,completed_at,COALESCE((to_jsonb(r)->>'automation_requested')::boolean,false) AS automation_requested FROM axon_security.privacy_requests r WHERE user_id=$1 ORDER BY created_at DESC LIMIT 20",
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
