// Shared server/operator identity rules. No API calls or user data mutations.
const ERROR = "IDENTITY_CONTINUITY_REVIEW_REQUIRED";
function reject() { throw new Error(ERROR); }
const validId = (id) => typeof id === "string" && /^user_[A-Za-z0-9]{1,100}$/.test(id);
function review(migration, verifiedIssuer) {
  let issuer;
  try { issuer = new URL(migration.issuer); } catch { return reject(); }
  if (issuer.protocol !== "https:" || issuer.origin !== migration.issuer || issuer.username || issuer.password ||
      verifiedIssuer !== migration.issuer || !Array.isArray(migration.mappings) || migration.mappings.length > 100) reject();
  const byClerk = new Map(), byOwner = new Map();
  for (const entry of migration.mappings) {
    if (!entry || !validId(entry.clerkUserId) || !validId(entry.accountOwnerId) ||
        entry.clerkUserId === entry.accountOwnerId || byClerk.has(entry.clerkUserId) || byOwner.has(entry.accountOwnerId)) reject();
    byClerk.set(entry.clerkUserId, entry.accountOwnerId);
    byOwner.set(entry.accountOwnerId, entry.clerkUserId);
  }
  for (const owner of byOwner.keys()) if (byClerk.has(owner)) reject();
  return { byClerk, byOwner };
}
function resolveAccountIdentity(clerkUserId, verifiedIssuer, migration) {
  if (!validId(clerkUserId)) reject();
  if (!migration) return { clerkUserId, accountOwnerId: clerkUserId };
  const { byClerk, byOwner } = review(migration, verifiedIssuer);
  const mapped = byClerk.get(clerkUserId);
  if (mapped) return { clerkUserId, accountOwnerId: mapped };
  if (byOwner.has(clerkUserId)) reject();
  return { clerkUserId, accountOwnerId: clerkUserId };
}
function configuredMigration(env) {
  const issuer = env.AXON_IDENTITY_MIGRATION_ISSUER, raw = env.AXON_IDENTITY_MIGRATION_MAP;
  if (!issuer && !raw) return undefined;
  if (!issuer || !raw || raw.length > 65536) reject();
  const key = env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  if (typeof key !== "string" || !/^pk_(live|test)_/.test(key)) reject();
  let host, mappings;
  try {
    host = Buffer.from(key.split("_").slice(2).join("_"), "base64").toString("utf8").replace(/\$$/, "");
    mappings = JSON.parse(raw);
  } catch { return reject(); }
  if (issuer !== "https://" + host) reject();
  const migration = { issuer, mappings };
  review(migration, issuer);
  return migration;
}
function accountIdentityFromSession(clerkUserId, verifiedIssuer, env) {
  const migration = configuredMigration(env);
  // The caller supplies the user ID from verified Clerk auth, never a request field.
  if (!migration) return { clerkUserId, accountOwnerId: clerkUserId };
  if (typeof verifiedIssuer !== "string") reject();
  return resolveAccountIdentity(clerkUserId, verifiedIssuer, migration);
}
function clerkIdentityForOwner(accountOwnerId, env) {
  const migration = configuredMigration(env);
  if (!migration) return { clerkUserId: accountOwnerId, accountOwnerId };
  if (!validId(accountOwnerId)) reject();
  const { byClerk, byOwner } = review(migration, migration.issuer);
  if (byClerk.has(accountOwnerId)) reject();
  return { clerkUserId: byOwner.get(accountOwnerId) || accountOwnerId, accountOwnerId };
}
module.exports = { resolveAccountIdentity, accountIdentityFromSession, clerkIdentityForOwner };
