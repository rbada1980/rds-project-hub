// ============================================================
// RDS Project Hub - EASY TIME PRO (biometric) SYNC
//   Easy Time Pro (office PC) --> local PostgreSQL (bio_punches, bio_employees) --> Supabase
//
// • Logs in to the Easy Time Pro API every cycle (the access code only lasts a few minutes)
// • Fetches only NEW punches (from the day of the last punch) and saves them without duplicates
// • Fetches the employee list (codes and names) about every 30 minutes
// • Ignores punches of inactive / resigned employees (anyone not in the active Easy Time Pro employee list)
// • Builds a daily summary per person (first In, last Out, hours) in bio_daily
// • If the internet is down the punches stay in the local DB and are pushed later
// • Times are kept as plain text in Indian time ("2026-12-30 08:45:49") so they never shift
//
// Needs etp-config.json next to this file (see etp-config.example.json). Never commit it.
// Start:  pm2 start etp-sync.cjs --name rds-etp-sync   then   pm2 save
// Logs:   pm2 logs rds-etp-sync
// ============================================================
const { Pool } = require("pg");
const fs = require("fs");
const path = require("path");

const SUPA_URL = "https://xypcbioltukahipkqqzc.supabase.co";
let SUPA_KEY = "", CFG = {};
try { SUPA_KEY = JSON.parse(fs.readFileSync(path.join(__dirname, "sync-config.json"), "utf8")).service_key || ""; } catch {}
try { CFG = JSON.parse(fs.readFileSync(path.join(__dirname, "etp-config.json"), "utf8")); } catch {}
if (!CFG.base || !CFG.username || !CFG.password) { console.error("etp-config.json with base, username and password is required"); process.exit(1); }
const BASE = String(CFG.base).replace(/\/+$/, "");

const pool = new Pool({ host: "localhost", port: 5432, database: "rds_local", user: "postgres", password: "rds2026", options: "-c timezone=UTC" });
const INTERVAL = 120000;           // every 2 minutes
const EMP_EVERY = 30 * 60000;      // employees every 30 minutes
const PAGE = 500;
const FIRST_FROM = "2026-11-01";   // first run: fetch punches from this date
const STATE_FILE = path.join(__dirname, "etp-sync-state.json");
let state = {};
try { state = JSON.parse(fs.readFileSync(STATE_FILE, "utf8")); } catch {}
const saveState = () => { try { fs.writeFileSync(STATE_FILE, JSON.stringify(state)); } catch {} };
const log = (...a) => console.log(new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }), "|", ...a);

async function setup() {
  await pool.query(`CREATE TABLE IF NOT EXISTS bio_punches (
    id BIGSERIAL PRIMARY KEY, emp_code TEXT NOT NULL, punch_date TEXT NOT NULL, punch_time TEXT NOT NULL,
    terminal TEXT, cloud_ok BOOLEAN DEFAULT FALSE, UNIQUE (emp_code, punch_time))`);
  await pool.query(`CREATE INDEX IF NOT EXISTS bio_punches_date_idx ON bio_punches (punch_date)`);
  await pool.query(`CREATE TABLE IF NOT EXISTS bio_employees (
    emp_code TEXT PRIMARY KEY, name TEXT, dept TEXT, active BOOLEAN DEFAULT TRUE, updated_at TIMESTAMPTZ DEFAULT NOW(), cloud_ok BOOLEAN DEFAULT FALSE)`);
  await pool.query(`ALTER TABLE bio_employees ADD COLUMN IF NOT EXISTS active BOOLEAN DEFAULT TRUE`);
  await pool.query(`CREATE TABLE IF NOT EXISTS bio_daily (
    emp_code TEXT NOT NULL, punch_date TEXT NOT NULL, first_in TEXT, last_out TEXT, punches INT DEFAULT 0, work_min INT DEFAULT 0,
    cloud_ok BOOLEAN DEFAULT FALSE, PRIMARY KEY (emp_code, punch_date))`);
  await pool.query(`CREATE INDEX IF NOT EXISTS bio_daily_date_idx ON bio_daily (punch_date)`);
  await pool.query(`ALTER TABLE bio_daily ADD COLUMN IF NOT EXISTS break_min INT DEFAULT 0`);
}

async function http(url, opts = {}, ms = 20000) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try { return await fetch(url, { ...opts, signal: ctl.signal }); } finally { clearTimeout(t); }
}
let access = "";
async function login() {
  const r = await http(BASE + "/jwt-api-token-auth/", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: CFG.username, password: CFG.password }) });
  if (!r.ok) throw new Error("Easy Time Pro login failed (" + r.status + ")");
  const j = await r.json(); access = j.access || j.token || "";
  if (!access) throw new Error("Easy Time Pro login gave no access code");
}
async function api(url) {
  let r = await http(url, { headers: { Authorization: "JWT " + access } });
  if (r.status === 401) { await login(); r = await http(url, { headers: { Authorization: "JWT " + access } }); }
  if (!r.ok) throw new Error("Easy Time Pro API " + r.status + " for " + url.split("?")[0]);
  return r.json();
}
const two = n => String(n).padStart(2, "0");
const ymd = d => d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate());
const addDays = (s, n) => { const d = new Date(s + "T12:00:00"); d.setDate(d.getDate() + n); return ymd(d); };

let ACTIVE = new Set();
async function loadActive() { const r = await pool.query(`SELECT emp_code FROM bio_employees WHERE active IS NOT FALSE`); ACTIVE = new Set(r.rows.map(x => x.emp_code)); }
async function pullPunches() {
  const from = state.lastDate ? addDays(state.lastDate, -1) : FIRST_FROM;     // one day overlap, duplicates are ignored
  const to = addDays(ymd(new Date()), 1);
  let url = `${BASE}/iclock/api/transactions/?page_size=${PAGE}&start_time=${encodeURIComponent(from + " 00:00:00")}&end_time=${encodeURIComponent(to + " 23:59:59")}`;
  let got = 0, skipped = 0, maxDate = state.lastDate || ""; const touched = new Set();
  while (url) {
    const j = await api(url);
    const all = (j.data || j.results || []).filter(x => x.emp_code && x.punch_time);
    const rows = all.filter(x => ACTIVE.has(String(x.emp_code).trim()));
    skipped += all.length - rows.length;
    if (rows.length) {
      const codes = [], dates = [], times = [], terms = [];
      for (const x of rows) {
        const pt = String(x.punch_time).replace("T", " ").slice(0, 19);
        codes.push(String(x.emp_code).trim()); times.push(pt); dates.push(pt.slice(0, 10)); terms.push(x.terminal_alias || x.terminal_sn || "");
        touched.add(pt.slice(0, 10));
        if (pt.slice(0, 10) > maxDate) maxDate = pt.slice(0, 10);
      }
      await pool.query(`INSERT INTO bio_punches (emp_code, punch_date, punch_time, terminal)
        SELECT * FROM unnest($1::text[], $2::text[], $3::text[], $4::text[]) ON CONFLICT (emp_code, punch_time) DO NOTHING`, [codes, dates, times, terms]);
      got += rows.length;
    }
    url = j.next || null;
  }
  if (maxDate) { state.lastDate = maxDate; saveState(); }
  if (touched.size) await buildDaily([...touched]);
  return { got, skipped };
}

async function pullEmployees() {
  let url = `${BASE}/personnel/api/employees/?page_size=200`, n = 0; const seen = [];
  while (url) {
    const j = await api(url);
    for (const e of (j.data || j.results || [])) {
      if (!e.emp_code) continue;
      const name = [e.first_name, e.last_name].filter(Boolean).join(" ").trim();
      const dept = e.department && e.department.dept_name ? e.department.dept_name : "";
      const active = (e.status === 0 || e.status === undefined || e.status === null) && e.enable_att !== false;
      const code = String(e.emp_code).trim(); seen.push(code);
      await pool.query(`INSERT INTO bio_employees (emp_code, name, dept, active, updated_at, cloud_ok) VALUES ($1,$2,$3,$4,NOW(),FALSE)
        ON CONFLICT (emp_code) DO UPDATE SET name=EXCLUDED.name, dept=EXCLUDED.dept, active=EXCLUDED.active, updated_at=NOW(), cloud_ok=FALSE
        WHERE bio_employees.name IS DISTINCT FROM EXCLUDED.name OR bio_employees.dept IS DISTINCT FROM EXCLUDED.dept OR bio_employees.active IS DISTINCT FROM EXCLUDED.active`, [code, name, dept, active]);
      n++;
    }
    url = j.next || null;
  }
  // anyone who is no longer in the Easy Time Pro list (resigned / deleted) becomes inactive
  if (seen.length) await pool.query(`UPDATE bio_employees SET active=FALSE, cloud_ok=FALSE, updated_at=NOW() WHERE active IS NOT FALSE AND emp_code <> ALL($1::text[])`, [seen]);
  state.empAt = Date.now(); saveState(); await loadActive();
  return n;
}

// Works out In / Out for every punch of one day and the real break time (punches alternate In, Out, In, Out ...).
// Repeat taps are ignored: taps under 60 s apart, taps within 5 min after the first punch, and within 5 min before the last punch.
// Odd count: the last punch is only the final Out. Returns {brk (minutes), lab: [In|Out|tap per punch], back: {index: minutes away before this In}}
function secOf(t) { return +t.slice(11, 13) * 3600 + +t.slice(14, 16) * 60 + +t.slice(17, 19); }
function classifyDay(times) {
  const s = times.map(secOf), lab = times.map(() => "tap"), back = {};
  let keep = [], last = -1e9;
  s.forEach((x, i) => { if (x - last >= 60) { keep.push(i); last = x; } });
  if (keep.length >= 2) { const f = keep[0]; keep = [f, ...keep.slice(1).filter(i => s[i] - s[f] >= 300)]; }
  if (keep.length >= 2) { const f = keep[0], l = keep[keep.length - 1]; keep = [f, ...keep.slice(1, -1).filter(i => s[l] - s[i] >= 300), l]; }
  const n = keep.length;
  if (n < 2) { if (n) lab[keep[0]] = "In"; return { brk: 0, lab, back }; }
  const lim = n % 2 === 0 ? n - 1 : n - 2;
  keep.forEach((idx, k) => { lab[idx] = k % 2 === 0 && k <= lim ? "In" : "Out"; });
  let brk = 0;
  for (let k = 1; k < lim; k += 2) { const g = s[keep[k + 1]] - s[keep[k]]; brk += g; back[keep[k + 1]] = Math.round(g / 60); }
  return { brk: Math.round(brk / 60), lab, back };
}
async function buildDaily(dates) {
  const r = await pool.query(`SELECT emp_code, punch_date, punch_time FROM bio_punches WHERE punch_date = ANY($1::text[]) ORDER BY emp_code, punch_date, punch_time`, [dates]);
  const g = new Map();
  for (const x of r.rows) { const k = x.emp_code + "|" + x.punch_date; if (!g.has(k)) g.set(k, []); g.get(k).push(x.punch_time); }
  for (const [k, t] of g) {
    const [code, date] = k.split("|"), mn = t[0], mx = t[t.length - 1], c = t.length;
    const span = c > 1 ? Math.floor((secOf(mx) - secOf(mn)) / 60) : 0;
    const brk = c > 1 ? classifyDay(t).brk : 0;
    await pool.query(`INSERT INTO bio_daily (emp_code, punch_date, first_in, last_out, punches, work_min, break_min, cloud_ok)
      VALUES ($1,$2,$3,$4,$5,$6,$7,FALSE)
      ON CONFLICT (emp_code, punch_date) DO UPDATE SET first_in=EXCLUDED.first_in, last_out=EXCLUDED.last_out, punches=EXCLUDED.punches, work_min=EXCLUDED.work_min, break_min=EXCLUDED.break_min, cloud_ok=FALSE
      WHERE bio_daily.first_in IS DISTINCT FROM EXCLUDED.first_in OR bio_daily.last_out IS DISTINCT FROM EXCLUDED.last_out OR bio_daily.punches IS DISTINCT FROM EXCLUDED.punches OR bio_daily.break_min IS DISTINCT FROM EXCLUDED.break_min OR bio_daily.work_min IS DISTINCT FROM EXCLUDED.work_min`,
      [code, date, mn.slice(11, 19), mx.slice(11, 19), c, span, brk]);
  }
}
async function cloud(pathAndQuery, body, prefer) {
  const r = await http(SUPA_URL + "/rest/v1/" + pathAndQuery, { method: "POST", headers: { apikey: SUPA_KEY, Authorization: "Bearer " + SUPA_KEY, "Content-Type": "application/json", Prefer: prefer }, body: JSON.stringify(body) }, 30000);
  if (!r.ok) throw new Error("Supabase " + r.status + " " + (await r.text()).slice(0, 200));
}
async function pushCloud() {
  let total = 0;
  for (;;) {
    const r = await pool.query(`SELECT id, emp_code, punch_date, punch_time, terminal FROM bio_punches WHERE cloud_ok=FALSE ORDER BY id LIMIT 500`);
    if (!r.rows.length) break;
    await cloud("bio_punches?on_conflict=emp_code,punch_time", r.rows.map(x => ({ emp_code: x.emp_code, punch_date: x.punch_date, punch_time: x.punch_time, terminal: x.terminal })), "resolution=ignore-duplicates,return=minimal");
    await pool.query(`UPDATE bio_punches SET cloud_ok=TRUE WHERE id = ANY($1::bigint[])`, [r.rows.map(x => x.id)]);
    total += r.rows.length;
  }
  for (;;) {
    const d = await pool.query(`SELECT emp_code, punch_date, first_in, last_out, punches, work_min, break_min FROM bio_daily WHERE cloud_ok=FALSE LIMIT 500`);
    if (!d.rows.length) break;
    try { await cloud("bio_daily?on_conflict=emp_code,punch_date", d.rows, "resolution=merge-duplicates,return=minimal"); }
    catch (e) {   // online table has no break_min column yet: send without it (run the ALTER TABLE in Supabase to get real breaks online)
      if (!/break_min/.test(String(e.message))) throw e;
      await cloud("bio_daily?on_conflict=emp_code,punch_date", d.rows.map(({ break_min, ...o }) => o), "resolution=merge-duplicates,return=minimal");
    }
    await pool.query(`UPDATE bio_daily b SET cloud_ok=TRUE FROM unnest($1::text[], $2::text[]) AS t(c, d) WHERE b.emp_code=t.c AND b.punch_date=t.d`, [d.rows.map(x => x.emp_code), d.rows.map(x => x.punch_date)]);
    total += d.rows.length;
  }
  const e = await pool.query(`SELECT emp_code, name, dept, active FROM bio_employees WHERE cloud_ok=FALSE`);
  if (e.rows.length) {
    await cloud("bio_employees?on_conflict=emp_code", e.rows.map(x => ({ emp_code: x.emp_code, name: x.name, dept: x.dept, active: x.active })), "resolution=merge-duplicates,return=minimal");
    await pool.query(`UPDATE bio_employees SET cloud_ok=TRUE WHERE emp_code = ANY($1::text[])`, [e.rows.map(x => x.emp_code)]);
    total += e.rows.length;
  }
  return total;
}

let busy = false;
async function cycle() {
  if (busy) return; busy = true;
  try {
    await login();
    let n = 0; if (!state.empAt || Date.now() - state.empAt > EMP_EVERY || !ACTIVE.size) n = await pullEmployees();
    if (!ACTIVE.size) throw new Error("no active employees found yet, punches not fetched");
    const pr = await pullPunches(), p = pr.got;
    let c = 0; try { c = await pushCloud(); } catch (e) { log("cloud push waiting:", e.message); }
    if (p || n || c || pr.skipped) log(`punches saved ${p} (inactive skipped ${pr.skipped}), employees ${n}, sent to cloud ${c}`);
  } catch (e) { log("sync error:", e.message); }
  busy = false;
}
(async () => { await setup(); await loadActive(); log("Easy Time Pro sync started");
  if (state.brkV4 !== true) {   // one time: work out the real break for every old day too
    try {
      const dd = await pool.query(`SELECT DISTINCT punch_date FROM bio_punches`);
      const all = dd.rows.map(x => x.punch_date);
      for (let i = 0; i < all.length; i += 20) await buildDaily(all.slice(i, i + 20));
      await pool.query(`UPDATE bio_daily SET cloud_ok=FALSE`);
      state.brkV4 = true; saveState(); log("real break time worked out for", all.length, "days");
    } catch (e) { log("break backfill error:", e.message); }
  } await cycle(); setInterval(cycle, INTERVAL); })();
