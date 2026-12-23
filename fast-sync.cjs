// ============================================================
// RDS Project Hub — FAST SYNC (changed rows only, every 5 seconds)
//   Local PostgreSQL  <-->  Supabase
//
//   PUSH: rows changed locally since the last check -> Supabase
//   PULL: rows changed in Supabase since the last check -> local DB
//
// • Uses normal REST calls (NO Supabase Realtime -> no Realtime message charges)
// • Reads only rows whose updated_at is newer than the last cursor (usually 0 rows)
// • The newer updated_at always wins (never overwrites a newer row)
// • Deletes done ONLINE are mirrored to offline about once a minute (tasks, projects, task_revisions);
//   offline never brings an online-deleted row back
//
// Start:  pm2 start fast-sync.cjs --name rds-fast-sync   then   pm2 save
// Logs:   pm2 logs rds-fast-sync
// ============================================================

const { Pool, types } = require("pg");
const fs   = require("fs");
const path = require("path");

// DATE / TIME columns come back as plain strings ("2026-12-11") -> no timezone shifting
types.setTypeParser(1082, v => v);
types.setTypeParser(1083, v => v);

const SUPA_URL  = "https://xypcbioltukahipkqqzc.supabase.co";
let SUPA_KEY = "";
try {
  const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, "sync-config.json"), "utf8"));
  SUPA_KEY = cfg.service_key || "";
} catch {}
if (!SUPA_KEY) { console.error("sync-config.json with service_key is required"); process.exit(1); }

const pool = new Pool({
  host: "localhost", port: 5432, database: "rds_local", user: "postgres", password: "rds2026",
  options: "-c timezone=UTC",
});

const TABLES   = ["tasks", "projects", "clients", "users", "task_revisions"];
const INTERVAL = 5000;      // 5 seconds
const BATCH    = 100;       // max rows per table per cycle
const STATE_FILE = path.join(__dirname, "fast-sync-state.json");

let state = {};
try { state = JSON.parse(fs.readFileSync(STATE_FILE, "utf8")); } catch {}
function saveState() { try { fs.writeFileSync(STATE_FILE, JSON.stringify(state)); } catch {} }

const schemaCache = {};
async function localColumns(table) {
  if (schemaCache[table]) return schemaCache[table];
  const r = await pool.query(
    "SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1", [table]);
  schemaCache[table] = new Set(r.rows.map(x => x.column_name));
  return schemaCache[table];
}

const H = { apikey: SUPA_KEY, Authorization: "Bearer " + SUPA_KEY };
async function cloud(pathAndQuery, opts = {}) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 15000);
  try {
    return await fetch(SUPA_URL + "/rest/v1/" + pathAndQuery, { ...opts, headers: { ...H, ...(opts.headers || {}) }, signal: ctl.signal });
  } finally { clearTimeout(t); }
}

const TS_SQL = `to_char("updated_at" AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;
const ms = s => new Date(s).getTime();

// ── first run: start from "now" on both sides (the 5-min full sync covers older differences)
async function initCursors(table) {
  state[table] = state[table] || {};
  if (!state[table].push) {
    const r = await pool.query(`SELECT ${TS_SQL} AS ts FROM "${table}" WHERE updated_at IS NOT NULL ORDER BY updated_at DESC LIMIT 1`);
    state[table].push = r.rows[0]?.ts || "1970-01-01T00:00:00.000000Z";
  }
  if (!state[table].pull) {
    const res = await cloud(`${table}?select=updated_at&order=updated_at.desc&limit=1`);
    if (!res.ok) throw new Error(`init ${table}: HTTP ${res.status}`);
    const d = await res.json();
    state[table].pull = d[0]?.updated_at || "1970-01-01T00:00:00+00:00";
  }
  saveState();
}

// ── PUSH: local -> Supabase
async function push(table) {
  const r = await pool.query(
    `SELECT *, ${TS_SQL} AS "_ts" FROM "${table}" WHERE updated_at > $1::timestamptz ORDER BY updated_at ASC LIMIT ${BATCH}`,
    [state[table].push]);
  if (!r.rows.length) return 0;
  const rows = r.rows;
  const lastTs = rows[rows.length - 1]._ts;

  // what does Supabase already have for these ids?
  const cloudTs = {};
  const ids = rows.map(x => x.id);
  for (let i = 0; i < ids.length; i += 50) {
    const chunk = ids.slice(i, i + 50);
    const res = await cloud(`${table}?select=id,updated_at&id=in.(${chunk.join(",")})`);
    if (!res.ok) throw new Error(`timestamp check ${table}: HTTP ${res.status}`);
    (await res.json()).forEach(x => { cloudTs[x.id] = x.updated_at; });
  }

  const toPush = rows.filter(x => !cloudTs[x.id] || ms(x._ts) > ms(cloudTs[x.id])).map(x => {
    const out = {};
    for (const [k, v] of Object.entries(x)) {
      if (k === "_ts") continue;
      out[k] = k === "updated_at" ? x._ts : (v instanceof Date ? v.toISOString() : v);
    }
    return out;
  });

  if (toPush.length) {
    // Normalise array-like columns (e.g. tags): Supabase wants a real JSON array
    const fixArrayKey = (o, key) => {
      const v = o[key];
      if (v === null || v === undefined || Array.isArray(v)) return;
      if (typeof v === "string") {
        const t = v.trim();
        try { const j = JSON.parse(t); if (Array.isArray(j)) { o[key] = j; return; } } catch {}
        if (t === "" || t === "{}" || t === "[]") { o[key] = []; return; }
        if (t.startsWith("{") && t.endsWith("}")) {            // postgres array literal {a,b}
          o[key] = t.slice(1, -1).split(",").map(x => x.replace(/^"|"$/g, "").trim()).filter(Boolean); return;
        }
        o[key] = [t]; return;
      }
      o[key] = [];
    };
    const arrayKeys = new Set(["tags"]);
    toPush.forEach(o => arrayKeys.forEach(k => { if (k in o) fixArrayKey(o, k); }));

    const send = async (rows) => {
      let payload = rows;
      for (let attempt = 0; attempt < 8; attempt++) {
        const res = await cloud(`${table}?on_conflict=id`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" },
          body: JSON.stringify(payload),
        });
        if (res.ok) return null;
        const txt = await res.text();
        const col = txt.match(/Could not find the '([^']+)' column/);
        if (col) { payload = payload.map(o => { const c = { ...o }; delete c[col[1]]; return c; }); continue; }
        const arr = txt.match(/See the value of key \\?"([^"\\]+)\\?"[\s\S]*expected JSON array/);
        if (arr) { payload = payload.map(o => { const c = { ...o }; fixArrayKey(c, arr[1]); if (!Array.isArray(c[arr[1]]) && c[arr[1]] !== null) c[arr[1]] = []; return c; }); continue; }
        return `HTTP ${res.status} ${txt.slice(0, 160)}`;
      }
      return "too many retries";
    };

    let err = await send(toPush);
    let pushed = toPush.length;
    if (err) {
      // one bad row must never block the others: send row by row, skip (and log) the bad ones
      pushed = 0;
      for (const row of toPush) {
        const e1 = await send([row]);
        if (e1) console.log(`⚠️  ${table}: skipped row ${row.id} (${e1.slice(0, 120)})`); else pushed++;
      }
    }
    if (pushed) console.log(`⬆  ${table}: pushed ${pushed} row(s)`);
  }
  state[table].push = lastTs;
  saveState();
  return toPush.length;
}

// ── PULL: Supabase -> local
async function pull(table) {
  const res = await cloud(
    `${table}?select=*&updated_at=gt.${encodeURIComponent(state[table].pull)}&order=updated_at.asc&limit=${BATCH}`);
  if (!res.ok) throw new Error(`pull ${table}: HTTP ${res.status}`);
  const rows = await res.json();
  if (!Array.isArray(rows) || !rows.length) return 0;

  const localCols = await localColumns(table);
  const cols = Object.keys(rows[0]).filter(c => localCols.has(c));
  const sets = cols.filter(c => c !== "id").map(c => `"${c}" = EXCLUDED."${c}"`);
  const conflict = `ON CONFLICT ("id") DO UPDATE SET ${sets.join(", ")} WHERE "${table}"."updated_at" IS NULL OR "${table}"."updated_at" < EXCLUDED."updated_at"`;

  const pgc = await pool.connect();
  let applied = 0;
  try {
    await pgc.query("BEGIN");
    await pgc.query("SET LOCAL rds.keep_ts = 'on'");   // keep Supabase's own updated_at
    for (const row of rows) {
      const vals = cols.map(c => {
        const v = row[c];
        return (v !== null && v !== undefined && typeof v === "object") ? JSON.stringify(v) : v;
      });
      const r = await pgc.query(
        `INSERT INTO "${table}" (${cols.map(c => `"${c}"`).join(", ")}) VALUES (${cols.map((_, i) => "$" + (i + 1)).join(", ")}) ${conflict}`,
        vals);
      applied += r.rowCount || 0;
    }
    await pgc.query("COMMIT");
  } catch (e) {
    try { await pgc.query("ROLLBACK"); } catch {}
    throw new Error(`pull ${table}: ${e.message.slice(0, 140)}`);
  } finally { pgc.release(); }

  state[table].pull = rows[rows.length - 1].updated_at;
  saveState();
  if (applied) console.log(`⬇  ${table}: pulled ${applied} row(s)`);
  return applied;
}

// ── RULE: deletes done ONLINE are mirrored to the offline DB (offline never brings them back)
// A local row is removed only when ALL are true:
//   - it is missing from Supabase (full id list read successfully)
//   - it was already pushed (its updated_at is not newer than the push cursor), so brand-new
//     offline rows that are still waiting to be pushed are never touched
//   - the number of rows to delete is small (safety stop if the cloud list looks wrong)
const MIRROR_TABLES = ["task_revisions", "tasks", "projects"];
async function mirrorDeletes(table) {
  const ids = new Set();
  for (let from = 0; ; from += 1000) {
    const res = await cloud(`${table}?select=id&order=id.asc&limit=1000&offset=${from}`);
    if (!res.ok) throw new Error(`mirror ${table}: HTTP ${res.status}`);
    const page = await res.json();
    if (!Array.isArray(page)) throw new Error(`mirror ${table}: bad response`);
    page.forEach(x => ids.add(x.id));
    if (page.length < 1000) break;
  }
  if (ids.size === 0) return 0;                       // never wipe local data on an empty answer
  const loc = await pool.query(`SELECT id, ${TS_SQL} AS "_ts" FROM "${table}"`);
  const gone = loc.rows.filter(r => !ids.has(r.id) && r._ts && ms(r._ts) <= ms(state[table].push)).map(r => r.id);
  if (!gone.length) return 0;
  if (gone.length > Math.max(20, loc.rows.length * 0.2)) {
    console.log(`⚠️  mirror ${table}: ${gone.length} rows look deleted - too many, skipped for safety`);
    return 0;
  }
  const r = await pool.query(`DELETE FROM "${table}" WHERE id = ANY($1::uuid[])`, [gone]);
  console.log(`🗑  ${table}: ${r.rowCount} row(s) deleted online -> removed offline`);
  return r.rowCount || 0;
}

// ── main loop
let lastErr = "", errCount = 0, lastBeat = Date.now(), cycles = 0;
async function cycle() {
  if (cycles % 12 === 0) {            // about once a minute
    for (const t of MIRROR_TABLES) {
      try { await initCursors(t); await mirrorDeletes(t); } catch (e) { console.log("⚠️  " + e.message.slice(0, 160)); }
    }
  }
  for (const t of TABLES) {
    try {
      await initCursors(t);
      await pull(t);   // pull first, so a newer cloud edit is never overwritten by an older local row
      await push(t);
    } catch (e) {
      errCount++;
      if (e.message !== lastErr || errCount % 60 === 0) {
        console.log(`⚠️  ${new Date().toISOString()}  ${e.message}`);
        lastErr = e.message;
      }
    }
  }
  cycles++;
  if (Date.now() - lastBeat > 5 * 60 * 1000) {
    console.log(`♥ fast-sync alive: ${cycles} cycles, ${errCount} errors`);
    lastBeat = Date.now(); cycles = 0; errCount = 0;
  }
}

(async () => {
  console.log("⚡ RDS fast sync started (every " + INTERVAL / 1000 + "s, tables: " + TABLES.join(", ") + ")");
  while (true) {
    const started = Date.now();
    try { await cycle(); } catch (e) { console.log("cycle error: " + e.message); }
    const wait = Math.max(500, INTERVAL - (Date.now() - started));
    await new Promise(r => setTimeout(r, wait));
  }
})();
