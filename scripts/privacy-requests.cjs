/* eslint-disable @typescript-eslint/no-require-imports */
// Local operator-only queue inspection. Never processes, changes or emails a request.
const { Pool } = require("pg");
async function main() {
  const details = process.argv.slice(2).includes("--details");
  if (process.argv.slice(2).some((arg) => arg !== "--details")) throw Error("Use --details only when reviewing the private request queue.");
  const connectionString = process.env.AXON_MAINTENANCE_DATABASE_URL;
  if (!connectionString || new URL(connectionString).searchParams.get("sslmode") !== "verify-full") throw Error("Configure the dedicated verified-TLS maintenance database URL.");
  const pool = new Pool({ connectionString, max: 1, connectionTimeoutMillis: 5000, statement_timeout: 10000 });
  let db;
  try {
    db = await pool.connect();
    await db.query("BEGIN READ ONLY");
    const sql = details
      ? "SELECT id,user_id,kind,state,created_at,started_at FROM axon_security.privacy_requests WHERE state IN ('pending','processing') ORDER BY created_at LIMIT 100"
      : "SELECT kind,state,count(*)::int AS count FROM axon_security.privacy_requests WHERE state IN ('pending','processing') GROUP BY kind,state ORDER BY kind,state";
    const result = await db.query(sql);
    await db.query("COMMIT");
    console.log(JSON.stringify({ readOnly: true, details, limit: details ? 100 : null, requests: result.rows }));
  } catch {
    if (db) await db.query("ROLLBACK").catch(() => {});
    throw Error("Could not inspect the privacy queue. Check maintenance access; request data was not changed.");
  } finally { if (db) db.release(); await pool.end(); }
}
main().catch((e) => { console.error(e.message); process.exitCode = 1; });
