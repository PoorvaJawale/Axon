/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { processRequest } = require('../backend/operations/privacy-worker.cjs');
test('worker failures expose only actionable allowlisted codes', () => {
  const { classifyFailure } = require('../backend/operations/privacy-worker.cjs');
  assert.equal(classifyFailure({ stderr: 'The paid period has not ended.' }), 'SUBSCRIPTION_CLOSURE_REQUIRED');
  assert.equal(classifyFailure({ stderr: 'Resolve the ambiguous checkout with Razorpay.' }), 'CHECKOUT_REVIEW_REQUIRED');
  assert.equal(classifyFailure(Error('VERIFIED_EMAIL_REQUIRED')), 'VERIFIED_EMAIL_REQUIRED');
  assert.equal(classifyFailure({ stderr: 'private token and user content' }), 'PROCESSING_REQUIRES_ATTENTION');
  assert.equal(classifyFailure({ stderr: 'Payment-provider operator configuration is required.' }), 'PAYMENT_PROVIDER_ACCESS_REQUIRED');
  assert.equal(classifyFailure({ stderr: 'Deletion requires operator review (PAYMENT_VERIFICATION_UNAVAILABLE).' }), 'PAYMENT_VERIFICATION_UNAVAILABLE');
});
function fixture(kind = 'export') {
  const calls = [], request = { id: 'request-A', user_id: 'owner-A', kind, state: 'pending', automation_requested: true };
  const services = {
    db: { query: async (sql, values) => { calls.push({ sql, values }); return { rows: [] }; } },
    identity: async owner => { assert.equal(owner, 'owner-A'); return { email: 'verified@example.test', verified: true }; },
    send: async mail => { calls.push({ mail }); },
    exportData: async r => { assert.equal(r.user_id, 'owner-A'); return Buffer.from('{"synthetic":true}'); },
    deleteAccount: async () => true, support: 'support@example.test',
  };
  return { request, services, calls };
}
test('export goes to the verified identity, then completes only after mail acceptance', async () => {
  const f = fixture(); await processRequest(f.request, f.services);
  const mails = f.calls.filter(c => c.mail).map(c => c.mail);
  assert.equal(mails.length, 2); assert.equal(mails[1].to, 'verified@example.test');
  assert.equal(mails[1].attachments[0].content.toString(), '{"synthetic":true}');
  assert.match(f.calls.at(-1).sql, /state='completed'/);
});
test('unverified identity cannot export or delete', async () => {
  for (const kind of ['export', 'delete']) {
    const f = fixture(kind); f.services.identity = async () => ({ email: 'unverified@example.test', verified: false });
    await assert.rejects(processRequest(f.request, f.services), /VERIFIED_EMAIL_REQUIRED/);
    assert.equal(f.calls.length, 0);
  }
});
test('failed email never marks an export complete', async () => {
  const f = fixture(); f.request.support_notified_at = new Date();
  f.services.send = async () => { throw Error('SMTP unavailable'); };
  await assert.rejects(processRequest(f.request, f.services), /SMTP unavailable/);
  assert(!f.calls.some(c => c.sql?.includes("state='completed'")));
});
test('draining deletion does not send a completion message', async () => {
  const f = fixture('delete'); f.request.support_notified_at = new Date();
  f.services.deleteAccount = async () => false;
  await processRequest(f.request, f.services);
  assert(!f.calls.some(c => c.mail));
});
test('completed deletion resumes notification without querying a deleted identity', async () => {
  const f = fixture('delete'); Object.assign(f.request, { state: 'completed', support_notified_at: new Date(), delivery_email: 'verified@example.test' });
  f.services.identity = async () => { throw Error('Must not query deleted identity'); };
  await processRequest(f.request, f.services);
  assert.equal(f.calls.find(c => c.mail).mail.to, 'verified@example.test');
  assert.match(f.calls.at(-1).sql, /delivery_email=NULL/);
});
test('legacy support-review requests notify support without automatic fulfillment', async () => {
  const f = fixture('delete'); f.request.automation_requested = false;
  f.services.deleteAccount = async () => { throw Error('Must not delete a legacy request'); };
  await processRequest(f.request, f.services);
  assert.equal(f.calls.filter(c => c.mail).length, 1);
});
test('automation migration preserves legacy consent and safely reapplies', async () => {
  const fs = require('node:fs');
  const { PGlite } = require('@electric-sql/pglite');
  const db = new PGlite();
  try {
    await db.exec(fs.readFileSync('backend/migrations/001_control_security.sql', 'utf8'));
    await db.query("INSERT INTO axon_security.privacy_requests(user_id,kind) VALUES('synthetic','delete')");
    const migration = fs.readFileSync('backend/migrations/012_privacy_automation.sql', 'utf8');
    await db.exec(migration); await db.exec(migration);
    const row = (await db.query('SELECT automation_requested,delivery_email FROM axon_security.privacy_requests')).rows[0];
    assert.equal(row.automation_requested, false); assert.equal(row.delivery_email, null);
  } finally { await db.close(); }
});
