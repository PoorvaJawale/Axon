/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const core = require("../lib/security/identity-map.cjs");
const resolve = (...args) => JSON.parse(JSON.stringify(core.resolveAccountIdentity(...args)));
const issuer = "https://clerk.example.com";
const migration = { issuer, mappings: [
  {clerkUserId: "user_NewOwner", accountOwnerId: "user_OldOwner"},
  {clerkUserId: "user_NewTester", accountOwnerId: "user_OldTester"},
] };
test("identity preparation preserves default ownership without migration configuration", () => {
  assert.deepEqual(resolve("user_Existing", issuer), {clerkUserId: "user_Existing", accountOwnerId: "user_Existing"});
});
test("verified destination identities retain separate Clerk and legacy database owners", () => {
  assert.deepEqual(resolve("user_NewOwner", issuer, migration), {clerkUserId: "user_NewOwner", accountOwnerId: "user_OldOwner"});
  assert.equal(resolve("user_NewTester", issuer, migration).accountOwnerId, "user_OldTester");
  assert.equal(resolve("user_Unrelated", issuer, migration).accountOwnerId, "user_Unrelated");
  assert.equal(migration.mappings[0].accountOwnerId, "user_OldOwner");
});
test("wrong issuer or an unmapped legacy identity cannot claim the old account", () => {
  assert.throws(() => resolve("user_NewOwner", "https://foreign.example", migration), /IDENTITY_CONTINUITY_REVIEW_REQUIRED/);
  assert.throws(() => resolve("user_OldOwner", issuer, migration));
});
test("duplicate ownership, duplicate subjects, chains and cycles are rejected", () => {
  for (const mappings of [
    [...migration.mappings, {clerkUserId:"user_Other",accountOwnerId:"user_OldOwner"}],
    [...migration.mappings, {clerkUserId:"user_NewOwner",accountOwnerId:"user_Different"}],
    [{clerkUserId:"user_A",accountOwnerId:"user_B"},{clerkUserId:"user_B",accountOwnerId:"user_C"}],
    [{clerkUserId:"user_A",accountOwnerId:"user_B"},{clerkUserId:"user_B",accountOwnerId:"user_A"}],
  ]) assert.throws(() => resolve("user_NewOwner", issuer, {issuer,mappings}));
});
test("malformed mappings fail without leaking IDs in their error messages", () => {
  for (const badIssuer of ["http://clerk.example.com",issuer+"/path",issuer+"?q=1", "https://name:password@clerk.example.com"])
    assert.throws(() => resolve("user_NewOwner",badIssuer,{...migration,issuer:badIssuer}));
  for (const mappings of [null, [{clerkUserId:"not-an-id",accountOwnerId:"user_X"}], [{clerkUserId:"user_X",accountOwnerId:"user_X"}]]) {
    assert.throws(() => resolve("user_NewOwner",issuer,{issuer,mappings}), (error) => error.message === "IDENTITY_CONTINUITY_REVIEW_REQUIRED");
  }
});

function environment(mappings = migration.mappings) {
  return {
    AXON_IDENTITY_MIGRATION_ISSUER: issuer,
    AXON_IDENTITY_MIGRATION_MAP: JSON.stringify(mappings),
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "pk_live_" + Buffer.from("clerk.example.com$").toString("base64"),
  };
}
test("configured sessions and delayed billing/operator events use opposite sides of the same reviewed mapping", () => {
  const env = environment();
  assert.deepEqual(core.accountIdentityFromSession("user_NewOwner", issuer, env), {clerkUserId:"user_NewOwner",accountOwnerId:"user_OldOwner"});
  assert.deepEqual(core.clerkIdentityForOwner("user_OldOwner", env), {clerkUserId:"user_NewOwner",accountOwnerId:"user_OldOwner"});
  assert.equal(core.clerkIdentityForOwner("user_NewCustomer", env).clerkUserId,"user_NewCustomer");
  assert.throws(()=>core.clerkIdentityForOwner("user_NewOwner",env));
});
test("migration requires complete configuration, the matching publishable host and a verified session issuer", () => {
  for(const env of [
    {...environment(),AXON_IDENTITY_MIGRATION_ISSUER:""},
    {...environment(),AXON_IDENTITY_MIGRATION_MAP:""},
    {...environment(),AXON_IDENTITY_MIGRATION_MAP:"not json"},
    {...environment(),NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY:"pk_live_invalid"},
    {...environment(),NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY:""},
  ]) assert.throws(()=>core.accountIdentityFromSession("user_NewOwner",issuer,env),e=>e.message==="IDENTITY_CONTINUITY_REVIEW_REQUIRED");
  assert.throws(()=>core.accountIdentityFromSession("user_NewOwner",undefined,environment()));
  assert.throws(()=>core.accountIdentityFromSession("user_NewOwner","https://other.example",environment()));
  assert.deepEqual(core.accountIdentityFromSession("legacy-fixture",undefined,{}),{clerkUserId:"legacy-fixture",accountOwnerId:"legacy-fixture"});
});
