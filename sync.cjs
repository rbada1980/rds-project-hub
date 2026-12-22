// ============================================================
// RDS Project Hub — Sync Agent
// Direction: BIDIRECTIONAL (Supabase ↔ Local PostgreSQL)
//   Phase 1: Supabase → Local  (pull / download)
//   Phase 2: Local → Supabase  (push / upload)
// Runs automatically at 2 AM IST every night via server.cjs
// Can also be run manually: node sync.cjs
// ============================================================

const { Pool, types: pgTypes } = require("pg");
// Keep DATE (1082) as plain "YYYY-MM-DD" text so leave/permission dates never shift by a day when synced
pgTypes.setTypeParser(1082, v => v);
const { createClient} = require("@supabase/supabase-js");
const fs              = require("fs");
const path            = require("path");

// ── Supabase credentials ─────────────────────────────────────
const SUPA_URL  = "https://xypcbioltukahipkqqzc.supabase.co";
const SUPA_ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh5cGNiaW9sdHVrYWhpcGtxcXpjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk0MzEzNjUsImV4cCI6MjA5NTAwNzM2NX0.DG5sv2bpx8j3Mmz0mqIsoDVaCMP2TmWqh-OQUfSZFRw";

// ── Load service key from sync-config.json if available ──────
let SUPA_KEY = SUPA_ANON;
const CFG_PATH = path.join(__dirname, "sync-config.json");
if (fs.existsSync(CFG_PATH)) {
  try {
    const cfg = JSON.parse(fs.readFileSync(CFG_PATH, "utf8"));
    if (cfg.service_key) { SUPA_KEY = cfg.service_key; console.log("🔑 Using service key from sync-config.json"); }
  } catch {}
}

const supabase = createClient(SUPA_URL, SUPA_KEY);

// ── Local PostgreSQL ─────────────────────────────────────────
const pool = new Pool({
  host: "localhost", port: 5432,
  database: "rds_local", user: "postgres", password: "rds2026",
  options: '-c timezone=UTC'  // Read/write dates as UTC to avoid IST timezone shift
});

// ── Table sync config ────────────────────────────────────────
// conflict       = column(s) for ON CONFLICT upsert
// excludeFromRow = columns to strip when pushing TO Supabase
// excludeFromPull= columns to strip when pulling FROM Supabase
//                  (defaults to excludeFromRow if not set)
const TABLE_CONFIG = [
  { table: "users",              conflict: "id", deleteOrphans: true },
  { table: "clients",            conflict: "id", deleteOrphans: true },
  { table: "projects",           conflict: "id", deleteOrphans: true },
  { table: "tasks",              conflict: "id", deleteOrphans: true },
  { table: "workflows",          conflict: "id" },
  { table: "settings",           conflict: "key", excludeFromRow: ["id"], excludeFromPull: ["id"] },
  { table: "attendance",         conflict: "id", pushConflict: "user_id,date", skipPull: true },
  { table: "breaks",             conflict: "id", excludeFromRow: ["created_at"], skipPull: true },
  { table: "time_logs",          conflict: "id" },
  { table: "task_revisions",     conflict: "id", deleteOrphans: true },
  { table: "leave_requests",     conflict: "id" },
];

// ── Helper: get local column names & types ───────────────────
async function getLocalSchema(table) {
  try {
    const r = await pool.query(
      `SELECT column_name, data_type FROM information_schema.columns
       WHERE table_schema='public' AND table_name=$1`, [table]
    );
    const schema = {};
    for (const row of r.rows) schema[row.column_name] = row.data_type;
    return schema;
  } catch { return null; }
}

// ── Phase 1: Pull FROM Supabase → Local ─────────────────────
async function pullTable({ table, conflict, pullConflict, excludeFromRow = [], excludeFromPull, deleteOrphans = false, skipPull = false }) {
  if (skipPull) {
    console.log(`   ⏭  ← ${table.padEnd(24)} skipped (push-only table)`);
    return { table, pulled: 0, failed: 0, total: 0, note: "push-only" };
  }
  const skipCols    = excludeFromPull !== undefined ? excludeFromPull : excludeFromRow;
  const effectivePullConflict = pullConflict || conflict;
  const conflictCols = effectivePullConflict.split(",").map(c => c.trim());

  // Check local table exists
  const localSchema = await getLocalSchema(table);
  if (!localSchema || Object.keys(localSchema).length === 0) {
    console.log(`   ⏭  ← ${table.padEnd(24)} not in local DB, skipping`);
    return { table, pulled: 0, failed: 0, total: 0, note: "no local table" };
  }

  // Fetch all rows via direct REST API
  let allRows = [];
  const PAGE = 1000;
  let offset = 0;
  // STABLE ORDER is mandatory: offset pagination without ORDER BY skips/duplicates rows when rows are
  // edited between pages (>1000 rows). That left stale local rows that were later pushed over fresh data.
  const orderQs = conflictCols.map(c => `${encodeURIComponent(c)}.asc`).join(",");
  while (true) {
    const url = `${SUPA_URL}/rest/v1/${table}?select=*&order=${orderQs}&limit=${PAGE}&offset=${offset}`;
    const res = await fetch(url, {
      headers: { "apikey": SUPA_KEY, "Authorization": `Bearer ${SUPA_KEY}` }
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`HTTP ${res.status}: ${txt.slice(0, 120)}`);
    }
    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) break;
    allRows = allRows.concat(data);
    if (data.length < PAGE) break;
    offset += PAGE;
  }

  if (!allRows.length) {
    return { table, pulled: 0, failed: 0, total: 0, note: "empty" };
  }

  // Only use columns that exist in BOTH Supabase response AND local table
  const supabaseCols = Object.keys(allRows[0]);
  const cols = supabaseCols.filter(c => !skipCols.includes(c) && localSchema.hasOwnProperty(c));

  if (!cols.length) return { table, pulled: 0, failed: 0, total: allRows.length, note: "no matching cols" };

  // When conflict is NOT on "id", never overwrite the local primary key in the SET clause
  const neverUpdate = conflictCols.includes("id") ? [] : ["id"];
  const sets = cols
    .filter(c => !conflictCols.includes(c) && !neverUpdate.includes(c))
    .map(c => `"${c}" = EXCLUDED."${c}"`);
  const conflictClause = `ON CONFLICT (${conflictCols.map(c => `"${c}"`).join(", ")})`;
  // TIMESTAMP GUARD: never overwrite a local row that is newer than (or equal to) the Supabase copy.
  // Without this, a task saved on the offline site was reverted by the next pull before it could be pushed.
  const tsGuard = (cols.includes("updated_at") && localSchema.hasOwnProperty("updated_at") && conflictCols.length === 1 && conflictCols[0] === "id")
    ? ` WHERE "${table}"."updated_at" IS NULL OR "${table}"."updated_at" < EXCLUDED."updated_at"`
    : "";
  const updateClause   = sets.length ? `DO UPDATE SET ${sets.join(", ")}${tsGuard}` : "DO NOTHING";

  let pulled = 0, failed = 0;
  const BATCH = 100;

  for (let i = 0; i < allRows.length; i += BATCH) {
    const batch = allRows.slice(i, i + BATCH);
    try {
      const values = [], rowPhs = [];
      let counter = 1;

      for (const row of batch) {
        const ph = [];
        for (const c of cols) {
          let v = row[c];
          // Convert JS arrays/objects → JSON string (avoids pg sending as PG array literal)
          if (v !== null && v !== undefined && typeof v === "object" && !(v instanceof Date)) {
            v = JSON.stringify(v);
          } else if (v instanceof Date) {
            // For date-only columns, use local date to avoid IST→UTC shift
            const DATE_COLS_L = ['due_date', 'client_sub_date', 'deadline'];
            v = DATE_COLS_L.includes(c)
              ? `${v.getFullYear()}-${String(v.getMonth()+1).padStart(2,'0')}-${String(v.getDate()).padStart(2,'0')}`
              : v.toISOString();
          }
          values.push(v);
          ph.push(`$${counter++}`);
        }
        rowPhs.push(`(${ph.join(", ")})`);
      }

      const sql = `
        INSERT INTO "${table}" (${cols.map(c => `"${c}"`).join(", ")})
        VALUES ${rowPhs.join(", ")}
        ${conflictClause} ${updateClause}
      `;
      // keep_ts: tell the updated_at trigger NOT to stamp NOW() on pulled rows, so a pulled row keeps
      // Supabase's own updated_at and is never mistaken for a "newer local edit" and pushed back.
      const pgc = await pool.connect();
      try {
        await pgc.query("BEGIN");
        await pgc.query("SET LOCAL rds.keep_ts = 'on'");
        await pgc.query(sql, values);
        await pgc.query("COMMIT");
      } catch (txe) {
        try { await pgc.query("ROLLBACK"); } catch {}
        throw txe;
      } finally { pgc.release(); }
      pulled += batch.length;
    } catch (e) {
      console.log(`   ⚠️  ${table} pull batch ${Math.floor(i/BATCH)+1}: ${e.message.slice(0, 120)}`);
      failed += batch.length;
    }
  }

  // ── Delete local orphans (rows deleted from Supabase) ──────
  let deleted = 0;
  if (deleteOrphans && allRows.length > 0 && conflictCols.length === 1 && conflictCols[0] === "id") {
    try {
      const supabaseIds = allRows.map(r => r.id).filter(Boolean);
      const result = await pool.query(
        `DELETE FROM "${table}" WHERE id <> ALL($1::uuid[])`,
        [supabaseIds]
      );
      deleted = result.rowCount || 0;
      if (deleted > 0)
        console.log(`   🗑  ← ${table.padEnd(24)} ${deleted} orphan(s) deleted (no longer in Supabase)`);
    } catch (e) {
      console.log(`   ⚠️  ${table} orphan delete: ${e.message.slice(0, 100)}`);
    }
  }

  const icon = failed === 0 ? "✅" : (pulled > 0 ? "⚠️ " : "❌");
  console.log(`   ${icon} ← ${table.padEnd(24)} ${pulled}/${allRows.length} pulled`
    + (failed ? `, ${failed} failed` : "")
    + (deleted ? `, ${deleted} orphans removed` : ""));
  return { table, pulled, failed, total: allRows.length, deleted };
}

// ── Phase 2: Push FROM Local → Supabase ─────────────────────
async function pushTable({ table, conflict, pushConflict, excludeFromRow = [], skipPush = false }) {
  const effectiveConflict = pushConflict || conflict;
  if (skipPush) {
    console.log(`   ⏭  → ${table.padEnd(24)} skipped (pull-only table)`);
    return { table, synced: 0, failed: 0, total: 0, note: "pull-only" };
  }
  const r = await pool.query(`SELECT * FROM "${table}"`);
  const rows = r.rows;

  if (!rows.length) {
    return { table, synced: 0, failed: 0, total: 0, note: "empty" };
  }

  const cleaned = rows.map(row => {
    const out = {};
    for (const [k, v] of Object.entries(row)) {
      if (excludeFromRow.includes(k)) continue;
      // For date-only columns, use local date (getFullYear/getDate) to avoid IST→UTC shift
      const DATE_COLS = ['due_date', 'client_sub_date', 'deadline'];
      out[k] = v instanceof Date
        ? (DATE_COLS.includes(k)
            ? `${v.getFullYear()}-${String(v.getMonth()+1).padStart(2,'0')}-${String(v.getDate()).padStart(2,'0')}`
            : v.toISOString())
        : v;
    }
    return out;
  });

  // ── Timestamp-aware push: only overwrite Supabase rows when local is newer ──
  // This prevents the 10s sync from reverting online changes made on hub-rdsprojects.com
  let toPush = cleaned;
  const hasUpdatedAt = cleaned.length > 0 && cleaned[0].updated_at !== undefined;
  if (hasUpdatedAt && effectiveConflict === "id") {
    try {
      // Fetch current updated_at timestamps from Supabase
      const supaTimestamps = {};
      const PAGE = 1000;
      let offset = 0;
      while (true) {
        const res = await fetch(`${SUPA_URL}/rest/v1/${table}?select=id,updated_at&order=id.asc&limit=${PAGE}&offset=${offset}`, {
          headers: { "apikey": SUPA_KEY, "Authorization": `Bearer ${SUPA_KEY}` }
        });
        // If the timestamp list cannot be read completely we MUST NOT push blindly (that overwrites newer cloud data)
        if (!res.ok) throw new Error(`timestamp fetch HTTP ${res.status}`);
        const data = await res.json();
        if (!Array.isArray(data) || !data.length) break;
        data.forEach(r => { supaTimestamps[r.id] = r.updated_at; });
        if (data.length < PAGE) break;
        offset += PAGE;
      }
      // Only push local rows that are NEW or NEWER than what's in Supabase
      const before = cleaned.length;
      toPush = cleaned.filter(row => {
        const supaTime = supaTimestamps[row.id];
        if (!supaTime) return true;              // not in Supabase yet → push
        if (!row.updated_at) return true;        // no local timestamp → push
        return new Date(row.updated_at) > new Date(supaTime);
      });
      const skipped = before - toPush.length;
      if (skipped > 0)
        console.log(`   ⏭  → ${table.padEnd(24)} skipped ${skipped} row(s) (Supabase is newer)`);
    } catch (e) {
      // SAFE FAIL: skip this table's push this cycle instead of overwriting Supabase with possibly stale rows.
      console.log(`   ⚠️  ${table} timestamp check failed: ${e.message.slice(0,80)} — push SKIPPED (safe)`);
      return { table, synced: 0, failed: 0, total: rows.length, note: "push skipped (timestamp check failed)" };
    }
  }

  if (!toPush.length) {
    console.log(`   ✅ → ${table.padEnd(24)} 0 rows to push (Supabase up-to-date)`);
    return { table, synced: 0, failed: 0, total: rows.length };
  }

  let synced = 0, failed = 0;
  const BATCH = 100;

  for (let i = 0; i < toPush.length; i += BATCH) {
    const batch = toPush.slice(i, i + BATCH);
    const { error } = await supabase
      .from(table)
      .upsert(batch, { onConflict: effectiveConflict, ignoreDuplicates: false });

    if (error) {
      console.log(`   ⚠️  ${table} push batch ${Math.floor(i/BATCH)+1}: ${error.message.slice(0, 100)}`);
      failed += batch.length;
    } else {
      synced += batch.length;
    }
  }

  const icon = failed === 0 ? "✅" : (synced > 0 ? "⚠️ " : "❌");
  console.log(`   ${icon} → ${table.padEnd(24)} ${synced}/${rows.length} pushed${failed ? `, ${failed} failed` : ""}`);
  return { table, synced, failed, total: rows.length };
}

// ── Pull MISSING attendance days (and their breaks) from Supabase ─────────
// Attendance is push-only in the main sync, so days that exist only online (e.g. a manager clocked in on the
// online site) never reached the offline site. This inserts ONLY rows that are missing locally
// (ON CONFLICT DO NOTHING) - it never changes an attendance row that already exists locally.
async function pullMissingAttendance() {
  const from = new Date(Date.now() - 95 * 86400000).toISOString().slice(0, 10);
  const fetchAll = async (tbl, qs) => {
    let out = [], offset = 0;
    while (true) {
      const res = await fetch(`${SUPA_URL}/rest/v1/${tbl}?select=*&${qs}&limit=1000&offset=${offset}`,
        { headers: { apikey: SUPA_KEY, Authorization: `Bearer ${SUPA_KEY}` } });
      if (!res.ok) throw new Error(`${tbl} HTTP ${res.status}`);
      const d = await res.json();
      if (!Array.isArray(d) || !d.length) break;
      out = out.concat(d);
      if (d.length < 1000) break;
      offset += 1000;
    }
    return out;
  };
  const insertMissing = async (tbl, rows) => {
    if (!rows.length) return 0;
    const schema = await getLocalSchema(tbl);
    if (!schema || !Object.keys(schema).length) return 0;
    const cols = Object.keys(rows[0]).filter(c => schema.hasOwnProperty(c));
    let added = 0;
    for (const row of rows) {
      const vals = cols.map(c => {
        const v = row[c];
        return (v !== null && v !== undefined && typeof v === "object") ? JSON.stringify(v) : v;
      });
      try {
        const r = await pool.query(
          `INSERT INTO "${tbl}" (${cols.map(c => `"${c}"`).join(",")}) VALUES (${cols.map((_, i) => "$" + (i + 1)).join(",")}) ON CONFLICT DO NOTHING`,
          vals);
        added += r.rowCount || 0;
      } catch (e) { /* skip a row that cannot be inserted */ }
    }
    return added;
  };
  const att = await fetchAll("attendance", `date=gte.${from}&order=date.asc,id.asc`);
  const addedAtt = await insertMissing("attendance", att);
  let addedBrk = 0;
  const ids = att.map(a => a.id);
  for (let i = 0; i < ids.length; i += 50) {
    const brk = await fetchAll("breaks", `attendance_id=in.(${ids.slice(i, i + 50).join(",")})&order=id.asc`);
    addedBrk += await insertMissing("breaks", brk);
  }
  console.log(`   ✅ ← attendance (missing days)    ${addedAtt} added, ${addedBrk} breaks added`);
}

// ── Main sync function ───────────────────────────────────────
async function runSync() {
  const start = new Date();
  const istStr = new Date(start.getTime() + 5.5*60*60*1000)
    .toISOString().replace("T"," ").slice(0,19) + " IST";

  console.log(`\n${"═".repeat(52)}`);
  console.log(`🔄  RDS Bidirectional Sync — ${istStr}`);
  console.log(`${"═".repeat(52)}`);

  await pool.query("SELECT 1");
  console.log("✅  Local DB connected\n");

  // Make sure the updated_at trigger honours rds.keep_ts (pulled rows keep Supabase's timestamp)
  try {
    await pool.query(`
      CREATE OR REPLACE FUNCTION _rds_set_updated_at()
      RETURNS TRIGGER AS $$
      BEGIN
        IF current_setting('rds.keep_ts', true) = 'on' THEN RETURN NEW; END IF;
        NEW.updated_at = NOW(); RETURN NEW;
      END;
      $$ LANGUAGE plpgsql`);
  } catch (e) { console.log("⚠️  trigger fn update: " + e.message.slice(0, 80)); }

  // ── Phase 1: Pull Supabase → Local ──────────────────────────
  console.log("📥  Phase 1: Supabase → Local (pull)\n");
  let totalPulled = 0, pullFailed = 0;
  const pullResults = [];

  for (const cfg of TABLE_CONFIG) {
    try {
      const res = await pullTable(cfg);
      totalPulled += res.pulled;
      pullFailed  += res.failed;
      pullResults.push(res);
    } catch (e) {
      console.log(`   ❌ ${cfg.table}: ${e.message}`);
      pullResults.push({ table: cfg.table, pulled: 0, failed: 0, total: 0, error: e.message });
    }
  }

  try { await pullMissingAttendance(); }
  catch (e) { console.log(`   ⚠️  attendance (missing days): ${e.message.slice(0, 100)}`); }

  // ── Phase 2: Push Local → Supabase ──────────────────────────
  console.log(`\n📤  Phase 2: Local → Supabase (push)\n`);
  let totalSynced = 0, totalFailed = 0;
  const tableResults = [];

  for (const cfg of TABLE_CONFIG) {
    try {
      const res = await pushTable(cfg);
      totalSynced += res.synced;
      totalFailed += res.failed;
      // Merge pull stats into the table result
      const pull = pullResults.find(p => p.table === cfg.table) || {};
      tableResults.push({ ...res, pulled: pull.pulled || 0 });
    } catch (e) {
      console.log(`   ❌ ${cfg.table}: ${e.message}`);
      tableResults.push({ table: cfg.table, synced: 0, failed: 0, total: 0, pulled: 0, error: e.message });
    }
  }

  const duration = ((new Date() - start) / 1000).toFixed(1);

  console.log(`\n${"─".repeat(52)}`);
  console.log(`🎉  Sync complete in ${duration}s`);
  console.log(`    ↓ Pulled  ${totalPulled} records from Supabase`);
  console.log(`    ↑ Pushed  ${totalSynced} records to Supabase`);
  if (totalFailed + pullFailed > 0)
    console.log(`    ⚠️  ${totalFailed + pullFailed} failures total`);
  console.log(`${"─".repeat(52)}\n`);

  const report = {
    timestamp:     start.toISOString(),
    ist_time:      istStr,
    duration_sec:  parseFloat(duration),
    total_synced:  totalSynced + totalPulled,   // combined for dashboard badge
    total_pushed:  totalSynced,
    total_pulled:  totalPulled,
    total_failed:  totalFailed + pullFailed,
    status:        (totalFailed + pullFailed) === 0 ? "success"
                   : (totalSynced + totalPulled > 0 ? "partial" : "failed"),
    tables:        tableResults,
  };

  const reportPath = path.join(__dirname, "last-sync-report.json");
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log(`📄  Report saved → last-sync-report.json`);

  // Save to Supabase so the dashboard can read it
  try {
    await supabase.from("settings").upsert(
      { key: "last_sync_report", value: JSON.stringify(report) },
      { onConflict: "key" }
    );
    console.log(`☁️   Report saved → Supabase settings\n`);
  } catch(e) { console.warn("⚠️  Supabase report save failed:", e.message, "\n"); }

  return report;
}

// ── Run directly (node sync.cjs) ─────────────────────────────
if (require.main === module) {
  runSync()
    .then(() => pool.end())
    .catch(e => { console.error("Fatal:", e.message); pool.end(); process.exit(1); });
}

module.exports = { runSync };
