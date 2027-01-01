// Side effects are injected so the same state machine can be exercised offline.
async function processRequest(request, services) {
  const { db, identity, send, exportData, deleteAccount, support } = services;
  if (!['pending', 'processing', 'completed'].includes(request.state)) return;
  if (request.state === 'completed' && request.completion_notified_at) return;
  let email = request.delivery_email;
  let profile;
  if (request.state !== 'completed') {
    profile = await identity(request.user_id);
    if (profile.missing && request.kind === 'delete' && request.state === 'processing' && email) {
      // Resume an interrupted identity deletion using the previously verified recipient.
    } else {
      if (!profile.verified || !profile.email) throw Error('VERIFIED_EMAIL_REQUIRED');
      email = profile.email;
    }
    await db.query('UPDATE axon_security.privacy_requests SET delivery_email=$2 WHERE id=$1', [request.id, email]);
  }
  if (!request.support_notified_at) {
    await send({ to: support, subject: 'Axon account data request', text: `Request ${request.id}: ${request.kind}. Account contact: ${email}`, messageId: `<privacy-${request.id}-support@guardwithaxon.com>` });
    await db.query('UPDATE axon_security.privacy_requests SET support_notified_at=now() WHERE id=$1', [request.id]);
  }
  if (!request.automation_requested) return;
  if (request.kind === 'export') {
    if (request.state === 'completed') return;
    const document = await exportData(request, profile);
    await send({ to: email, subject: 'Your Axon account data export', text: 'Attached is your Axon application data and identity profile. Payment-provider and support correspondence records are held separately; contact support for those records.', attachments: [{ filename: 'axon-account-data.json', content: document, contentType: 'application/json' }], messageId: `<privacy-${request.id}-export@guardwithaxon.com>` });
    await db.query("UPDATE axon_security.privacy_requests SET state='completed',completed_at=now(),completion_notified_at=now(),delivery_email=NULL,last_error=NULL WHERE id=$1", [request.id]);
  } else {
    if (request.state !== 'completed' && !(await deleteAccount(request))) return;
    await send({ to: email, subject: 'Your Axon account has been deleted', text: 'Your Axon application account and login have been deleted. Minimal deletion recovery receipts and independently retained provider, billing or backup records may remain under their retention rules.', messageId: `<privacy-${request.id}-deleted@guardwithaxon.com>` });
    await db.query('UPDATE axon_security.privacy_requests SET completion_notified_at=now(),delivery_email=NULL,last_error=NULL WHERE id=$1', [request.id]);
  }
}
function classifyFailure(error) {
  if (error?.message === 'VERIFIED_EMAIL_REQUIRED') return 'VERIFIED_EMAIL_REQUIRED';
  const diagnostic = typeof error?.stderr === 'string' ? error.stderr : '';
  if (/PAYMENT_PROVIDER_ACCESS_REQUIRED|Payment-provider operator configuration is required/.test(diagnostic)) return 'PAYMENT_PROVIDER_ACCESS_REQUIRED';
  if (/PAYMENT_VERIFICATION_UNAVAILABLE/.test(diagnostic)) return 'PAYMENT_VERIFICATION_UNAVAILABLE';
  if (/paid period has not ended|Cancel\/close every linked subscription/.test(diagnostic)) return 'SUBSCRIPTION_CLOSURE_REQUIRED';
  if (/ambiguous checkout|Subscription reference needs manual review/.test(diagnostic)) return 'CHECKOUT_REVIEW_REQUIRED';
  if (/recovery key|deletion ledger|Deletion ledger|deletion receipt/i.test(diagnostic)) return 'RECOVERY_REVIEW_REQUIRED';
  return 'PROCESSING_REQUIRES_ATTENTION';
}
module.exports = { processRequest, classifyFailure };
