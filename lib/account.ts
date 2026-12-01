import { accountIdentityFromSession } from "@/lib/security/account-identity";
import "server-only";
import { auth } from "@clerk/nextjs/server";
import {
  privateJson,
  failure,
  assertSameOrigin,
  HttpError,
} from "@/lib/security/http";
import { limitRequest } from "@/lib/security/rate-limit";
export async function accountRoute(
  request: Request,
  run: (accountOwnerId: string, clerkUserId: string) => Promise<unknown>,
  options: { write?: boolean; scope?: string; maximum?: number } = {},
) {
  try {
    if (options.write) assertSameOrigin(request);
    const { userId, sessionClaims } = await auth();
    if (!userId)
      throw new HttpError(401, "UNAUTHORIZED", "Sign in to continue.");
    const identity = accountIdentityFromSession(userId, sessionClaims?.iss);
    await limitRequest(
      options.scope || "account-read",
      identity.accountOwnerId,
      options.maximum || 120,
    );
    return privateJson(await run(identity.accountOwnerId, identity.clerkUserId));
  } catch (error) {
    return failure(error);
  }
}
