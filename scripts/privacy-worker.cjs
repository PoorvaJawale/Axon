/* eslint-disable @typescript-eslint/no-require-imports */
// Dedicated worker; never run with the web server's database role.
const { Pool } = require('pg');
const { createClerkClient } = require('@clerk/backend');
const nodemailer = require('nodemailer');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { processRequest, classifyFailure } = require('../backend/operations/privacy-worker.cjs');
const { clerkIdentityForOwner } = require('../lib/security/identity-map.cjs');
const run = promisify(execFile);
async function main() {
  const env = process.env;
  for (const name of ['AXON_MAINTENANCE_DATABASE_URL', 'CLERK_SECRET_KEY', 'GMAIL_USER', 'GMAIL_APP_PASSWORD', 'CONTACT_SALES_TO']) if (!env[name]) throw Error('PRIVACY_CONFIGURATION_REQUIRED');
  if (new URL(env.AXON_MAINTENANCE_DATABASE_URL).searchParams.get('sslmode') !== 'verify-full') throw Error('VERIFIED_TLS_REQUIRED');
  if (env.AXON_PRIVACY_RETENTION_REVIEWED !== 'true') throw Error('PRIVACY_RETENTION_CONFIGURATION_REQUIRED');
  const root = path.resolve(__dirname, '..');
  const pool = new Pool({ connectionString: env.AXON_MAINTENANCE_DATABASE_URL, max: 1, connectionTimeoutMillis: 15000, statement_timeout: 10000 });
  const clerk = createClerkClient({ secretKey: env.CLERK_SECRET_KEY });
  const mail = nodemailer.createTransport({ service: 'gmail', auth: { user: env.GMAIL_USER, pass: env.GMAIL_APP_PASSWORD }, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000 });
  pool.on("error", () => console.error("Privacy database connection failed; next scheduled cycle will retry."));
  const db = await pool.connect();
  let connectionLost = false;
  db.on("error", () => { connectionLost = true; });
  try {
    // A session lock prevents concurrent workers and subprocesses processing the same queue.
    const locked = await db.query("SELECT pg_try_advisory_lock(hashtextextended('axon-privacy-worker',0)) AS locked");
    if (!locked.rows[0].locked) return;
    const requests = (await db.query("SELECT * FROM axon_security.privacy_requests WHERE next_attempt_at<=now() AND ((automation_requested AND state IN ('pending','processing')) OR (state IN ('pending','processing') AND support_notified_at IS NULL) OR (automation_requested AND state='completed' AND kind='delete' AND completion_notified_at IS NULL AND delivery_email IS NOT NULL)) ORDER BY created_at LIMIT 10")).rows;
    for (const request of requests) {
      if (connectionLost) throw Error("QUEUE_CONNECTION_LOST");
      try {
        await processRequest(request, {
          db, support: env.CONTACT_SALES_TO,
          identity: async (owner) => {
            let user;
            try { user = await clerk.users.getUser(clerkIdentityForOwner(owner, env).clerkUserId); }
            catch (error) { if (error.status === 404) return { missing: true }; throw error; }
            const primary = user.emailAddresses.find(e => e.id === user.primaryEmailAddressId);
            return { email: primary?.emailAddress, verified: primary?.verification?.status === 'verified', profile: { id: user.id, firstName: user.firstName, lastName: user.lastName, emailAddresses: user.emailAddresses.map(e => ({ email: e.emailAddress, verified: e.verification?.status === 'verified' })), createdAt: user.createdAt } };
          },
          send: async (message) => {
            const result = await mail.sendMail({ from: env.GMAIL_USER, ...message });
            if (!result.accepted?.length || result.rejected?.length) throw Error('MAIL_NOT_ACCEPTED');
          },
          exportData: async (r, profile) => {
            const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'axon-export-'));
            const file = path.join(directory, 'account.enc');
            const key = crypto.randomBytes(32);
            try {
              await run(process.execPath, [path.join(root, 'scripts/privacy-export.cjs'), r.id, file], { cwd: root, env: { ...env, AXON_DATABASE_URL: env.AXON_MAINTENANCE_DATABASE_URL, AXON_EXPORT_KEY: key.toString('hex') }, timeout: 120000, maxBuffer: 16384 });
              if (fs.statSync(file).size > 8 * 1024 * 1024) throw Error('EXPORT_REQUIRES_SECURE_BULK_DELIVERY');
              const bytes = fs.readFileSync(file);
              const decipher = crypto.createDecipheriv('aes-256-gcm', key, bytes.subarray(5, 17));
              decipher.setAuthTag(bytes.subarray(-16));
              const data = JSON.parse(Buffer.concat([decipher.update(bytes.subarray(17, -16)), decipher.final()]).toString('utf8'));
              return Buffer.from(JSON.stringify({ generatedAt: new Date().toISOString(), identity: profile.profile, ...data }));
            } finally {
              key.fill(0);
              if (fs.existsSync(file)) fs.unlinkSync(file);
              fs.rmdirSync(directory);
            }
          },
          deleteAccount: async (r) => {
            await run(process.execPath, [path.join(root, 'scripts/privacy-delete.cjs'), '--request', r.id, '--apply', '--confirm-user', r.user_id, '--provider-retention-reviewed', '--backup-retention-reviewed', '--control-deploy-verified'], { cwd: root, env, timeout: 120000, maxBuffer: 16384 });
            return (await db.query('SELECT state FROM axon_security.privacy_requests WHERE id=$1', [r.id])).rows[0]?.state === 'completed';
          },
        });
      } catch (error) {
        if (connectionLost) throw Error("QUEUE_CONNECTION_LOST");
        // Never log account data, recipient addresses or child-process output.
        await db.query("UPDATE axon_security.privacy_requests SET last_error=$2,next_attempt_at=now()+interval '15 minutes' WHERE id=$1", [request.id, classifyFailure(error)]);
        console.error('A privacy request needs attention; inspect the private queue.');
      }
    }
  } finally { db.release(); await pool.end(); mail.close(); }
}
main().catch(() => { console.error('Privacy worker configuration or queue access failed.'); process.exitCode = 1; });
