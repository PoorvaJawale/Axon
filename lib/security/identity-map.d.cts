export type IdentityMigration = Readonly<{ issuer: string; mappings: ReadonlyArray<Readonly<{ clerkUserId: string; accountOwnerId: string }>> }>;
export type AccountIdentity = Readonly<{ clerkUserId: string; accountOwnerId: string }>;
export function resolveAccountIdentity(clerkUserId: string, verifiedIssuer: string, migration?: IdentityMigration): AccountIdentity;
export function accountIdentityFromSession(clerkUserId: string, verifiedIssuer: unknown, env: Record<string, string | undefined>): AccountIdentity;
export function clerkIdentityForOwner(accountOwnerId: string, env: Record<string, string | undefined>): AccountIdentity;
