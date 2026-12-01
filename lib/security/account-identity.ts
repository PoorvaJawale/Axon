import "server-only";
import { accountIdentityFromSession as resolveSession, clerkIdentityForOwner as resolveOwner } from "@/lib/security/identity-map.cjs";
export { resolveAccountIdentity } from "@/lib/security/identity-map.cjs";
export type { IdentityMigration, AccountIdentity } from "@/lib/security/identity-map.cjs";

/** Only verified Clerk auth claims and server-controlled migration configuration are trusted. */
export function accountIdentityFromSession(clerkUserId: string, verifiedIssuer: unknown) {
  return resolveSession(clerkUserId, verifiedIssuer, process.env);
}
/** Signed/canonically verified payment notes and recorded SQL owners use the stable owner ID. */
export function clerkIdentityForOwner(accountOwnerId: string) {
  return resolveOwner(accountOwnerId, process.env);
}
