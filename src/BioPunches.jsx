// Biometric punches (Easy Time Pro) - read-only views used by the Timings page, the Dashboard and the Leaves page.
// Data tables (same on the online and the offline site): bio_daily, bio_employees, bio_punches. Times are Indian time kept as text.
import { useState, useEffect, useMemo } from "react";
import * as XLSX from "xlsx";

// Late = first punch after start time + 15 min grace. Office 09:30 (late after 09:45). HR & Finance work 10:00 to 06:00 (late after 10:15).
const lateLimit = u => (u && u.role === "HR & Finance" ? 615 : 585);
const isLate = (u, t) => !!t && toMin(t) > lateLimit(u);
const toMin = t => (t ? +t.slice(0, 2) * 60 + +t.slice(3, 5) : null);
const hm = m => { m = Math.round(m || 0); if (m <= 0) return "0h 00m"; return Math.floor(m / 60) + "h " + String(m % 60).padStart(2, "0") + "m"; };
const t12 = t => { if (!t) return "-"; const h = +t.slice(0, 2), m = t.slice(3, 5); return (h % 12 || 12) + ":" + m + " " + (h >= 12 ? "PM" : "AM"); };
const istDate = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const istMin = () => { const t = new Date().toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata", hour12: false }); return +t.slice(0, 2) * 60 + +t.slice(3, 5); };
const normId = s => String(s || "").replace(/\D/g, "").replace(/^0+/, "");
const nameToks = s => String(s || "").toLowerCase().replace(/[^a-z]/g, " ").split(/\s+/).filter(Boolean);
const isActiveU = u => u.is_active !== false && u.is_active !== 0 && u.is_active !== "false";
const fmtDay = d => { const [y, m, dd] = d.split("-"); return dd + "/" + m + "/" + y; };
const dow = d => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(d + "T12:00:00").getDay()];

// Link each Easy Time Pro employee to a Hub user: Emp ID first, then name
export function linkUsers(users, emps) {
  const act = users.filter(u => u.role !== "Client" && u.role !== "Out Source" && isActiveU(u)); // Out Source is a project tag, not an employee
  const byId = new Map(), bySorted = new Map();
  act.forEach(u => { const k = normId(u.employee_id); if (k) byId.set(k, u); bySorted.set(nameToks(u.name).sort().join(" "), u); });
  const map = new Map();
  emps.forEach(e => {
    let u = byId.get(normId(e.emp_code));
    const toks = nameToks(e.name);
    if (!u && toks.length) u = bySorted.get([...toks].sort().join(" "));
    if (!u && toks.length) { const c = act.filter(x => { const t = nameToks(x.name); return toks.every(w => t.includes(w)); }); if (c.length === 1) u = c[0]; }
    if (u) map.set(e.emp_code, u);
  });
  return map;
}

// the logged-in user may be a different object than the one in the users list (id/username/name), so compare loosely
const sameUser = (a, b) => !!a && !!b && (String(a.id) === String(b.id) || (a.username && b.username && String(a.username).toLowerCase() === String(b.username).toLowerCase()) || nameToks(a.name).sort().join(" ") === nameToks(b.name).sort().join(" "));
function linkWithMe(users, emps, me) {
  const list = (users || []).some(u => sameUser(u, me)) ? users : [...(users || []), { ...me, is_active: true }];
  return linkUsers(list, emps);
}

// Manager / HR & Finance / Admin can correct a day; the corrections are stored by the app (see attEditSave in App.jsx)
let EDIT_API = null;
export const setBioEditApi = a => { EDIT_API = a; };
const tmin = t => +t.slice(0, 2) * 60 + +t.slice(3, 5);
function overlayEdits(daily, edits) {
  if (!edits || !edits.length) return daily;
  const ek = new Set(edits.map(e => e.code + "|" + e.date));
  const out = daily.filter(r => !ek.has(r.emp_code + "|" + r.punch_date));
  edits.filter(e => !e.absent && e.code && e.in).forEach(e => {
    const span = e.out ? Math.max(0, tmin(e.out) - tmin(e.in)) : 0;
    out.push({ emp_code: e.code, punch_date: e.date, first_in: e.in + ":00", last_out: (e.out || e.in) + ":00", punches: e.out ? 2 : 1, work_min: span, break_min: Math.min(+e.brk || 0, span), _edited: true, _note: e.note || "", _by: e.by || "" });
  });
  return out.sort((a, b) => a.punch_date.localeCompare(b.punch_date) || a.emp_code.localeCompare(b.emp_code));
}

async function fetchAll(db, table, build) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await build(db.from(table).select("*")).range(from, from + 999);
    if (error) throw new Error(error.message || "query failed");
    if (!data || !data.length) break;
    out.push(...data);
    if (data.length < 1000) break;
  }
  return out;
}

function useBio(db, from, to, ver) {
  const [st, setSt] = useState({ loading: true, daily: [], emps: [], err: "" });
  const [tick, setTick] = useState(0);
  useEffect(() => { const id = setInterval(() => setTick(t => t + 1), 120000); return () => clearInterval(id); }, []);
  useEffect(() => {
    let ok = true;
    (async () => {
      try {
        const [daily, emps] = await Promise.all([
          fetchAll(db, "bio_daily", q => q.gte("punch_date", from).lte("punch_date", to).order("punch_date").order("emp_code")),
          fetchAll(db, "bio_employees", q => q.order("emp_code")),
        ]);
        let edits = []; try { if (EDIT_API) edits = await EDIT_API.load(from, to); } catch (_) {}
        if (ok) setSt({ loading: false, daily: overlayEdits(daily, edits), emps, err: "", edits });
      } catch (e) { if (ok) setSt({ loading: false, daily: [], emps: [], err: String(e.message || e) }); }
    })();
    return () => { ok = false; };
  }, [db, from, to, tick, ver]);
  return st;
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

// hours for one day row (a day that is still open today counts up to now)
function dayMin(r, today) {
  if (!r) return 0;
  if (r.punches > 1) return Math.max(0, (r.work_min || 0) - (r.break_min || 0));
  if (r.punch_date === today && r.first_in) return Math.max(0, istMin() - toMin(r.first_in));
  return 0;
}
function monthStats(rows, user, today) {
  let work = 0, days = 0, late = 0, noOut = 0;
  rows.forEach(r => {
    days++; work += dayMin(r, today);
    if (r.punches <= 1 && r.punch_date !== today) noOut++;
    if (isLate(user, r.first_in)) late++;
  });
  return { work, days, late, noOut };
}

const Note = ({ C, children }) => <div style={{ background: C.card, border: "1px solid " + C.border, borderRadius: 12, padding: 18, color: C.t2, fontSize: 13, lineHeight: 1.6 }}>{children}</div>;
const Chip = ({ color, children }) => <span style={{ background: color + "22", color, border: "1px solid " + color + "55", borderRadius: 6, padding: "1px 8px", fontSize: 11, fontWeight: 700, whiteSpace: "nowrap" }}>{children}</span>;

// ───────────────────────── Dashboard / Leaves card ─────────────────────────
export function BioDashCard({ db, C, me, users, showTeam, mode }) {
  const today = istDate(), month = today.slice(0, 7);
  const { loading, daily, emps, err } = useBio(db, mode === "today" ? today : month + "-01", month + "-31");
  const link = useMemo(() => linkWithMe(users, emps, me), [users, emps, me]);
  if (loading || err || !emps.length) return null;
  const myCode = [...link.entries()].find(([, u]) => sameUser(u, me));
  const code = myCode && myCode[0];
  const mine = code ? daily.filter(r => r.emp_code === code) : [];
  const todayRow = mine.find(r => r.punch_date === today);
  const ms = monthStats(mine, me, today);
  const box = (label, main, sub, col) => <div key={label} style={{ flex: "1 1 150px", minWidth: 140, background: C.surface, borderRadius: 8, padding: "8px 12px" }}><div style={{ fontSize: 11, color: C.t3 }}>{label}</div><div style={{ fontSize: 20, fontWeight: 800, color: col }}>{main}</div><div style={{ fontSize: 11, color: C.t3 }}>{sub}</div></div>;
  const teamRows = showTeam ? [...link.entries()].map(([c, u]) => ({ u, r: daily.find(x => x.emp_code === c && x.punch_date === today) })).filter(x => x.u.role !== "Admin") : [];
  const present = teamRows.filter(x => x.r), absent = teamRows.filter(x => !x.r), lateNow = present.filter(x => isLate(x.u, x.r.first_in));
  return (
    <div style={{ background: C.card, border: "1px solid " + C.border, borderRadius: 12, padding: 16, marginBottom: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
        <div style={{ fontWeight: 700, fontSize: 14, color: C.t1 }}>🖐 {mode === "month" ? "My punches this month" : "Punches (biometric)"}</div>
        <div style={{ fontSize: 12, color: C.t3 }}>From the office machine · Indian time</div>
      </div>
      {code && <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        {mode !== "month" && box("Today In", todayRow ? t12(todayRow.first_in) : "-", todayRow ? (todayRow.punches > 1 ? "Out " + t12(todayRow.last_out) : "still in / no Out yet") : "no punch yet", todayRow && isLate(me, todayRow.first_in) ? "#ef4444" : "#22c55e")}
        {mode !== "month" && box("Today hours", todayRow ? hm(dayMin(todayRow, today)) : "-", "first to last punch", "#3b82f6")}
        {box("Total hours (month)", hm(ms.work), ms.days + " days present", "#f59e0b")}
        {box("Late punches (month)", ms.late, "after " + (lateLimit(me) === 615 ? "10:15" : "9:45") + " AM", ms.late > 0 ? "#ef4444" : C.t2)}
      </div>}
      {!code && !showTeam && <div style={{ fontSize: 12, color: C.t3 }}>Your punch code is not linked yet. Ask the Admin to set your Employee ID to match the machine code.</div>}
      {showTeam && mode !== "month" && (
        <div style={{ marginTop: code ? 12 : 0, background: C.surface, borderRadius: 8, padding: "10px 14px", fontSize: 12.5, color: C.t2, lineHeight: 1.7 }}>
          <div><b style={{ color: C.t1 }}>Team today:</b> {present.length} punched in, {absent.length} not yet.</div>
          {lateNow.length > 0 && <div>⏰ Late: {lateNow.map(x => x.u.name + " " + t12(x.r.first_in)).join(", ")}</div>}
          {absent.length > 0 && <div>⌛ No punch yet: {absent.map(x => x.u.name).join(", ")}</div>}
        </div>
      )}
    </div>
  );
}

// ───────────────────────── Timings page tab ─────────────────────────
export function BioPunchesPage({ db, C, me, users, seeAll, canEditAtt, defaultMonth, focusUserId }) {
  const today = istDate();
  const [mode, setMode] = useState(seeAll ? "day" : "month"); // employees see their own month straight away
  const [date, setDate] = useState(today);
  const [month, setMonth] = useState(defaultMonth || today.slice(0, 7));
  const [pick, setPick] = useState(null);       // emp_code opened in month detail
  const [raw, setRaw] = useState(null);         // {code, date, rows}
  const from = mode === "day" ? date : month + "-01", to = mode === "day" ? date : month + "-31";
  const [ver, setVer] = useState(0);
  const [edit, setEdit] = useState(null);       // {code, u, date, row}
  const { loading, daily, emps, err, edits } = useBio(db, from, to, ver);
  const link = useMemo(() => linkWithMe(users, emps, me), [users, emps, me]);
  useEffect(() => { if (!focusUserId) return; const e = [...link.entries()].find(([, u]) => u.id === focusUserId); if (e) { setMode("month"); setPick(e[0]); } }, [focusUserId, link]);

  async function openRaw(code, d) {
    setRaw({ code, date: d, rows: null });
    try {
      const { data } = await db.from("bio_punches").select("*").eq("emp_code", code).eq("punch_date", d).order("punch_time");
      setRaw({ code, date: d, rows: data || [] });
    } catch (e) { setRaw({ code, date: d, rows: [] }); }
  }
  const TH = ({ children, c }) => <th style={{ textAlign: c ? "center" : "left", padding: "8px 12px", color: C.t3, fontWeight: 700, fontSize: 11, textTransform: "uppercase", letterSpacing: ".05em", borderBottom: "1px solid " + C.border, whiteSpace: "nowrap" }}>{children}</th>;
  const TD = ({ children, c, s }) => <td style={{ padding: "8px 12px", textAlign: c ? "center" : "left", fontSize: 13, color: C.t1, borderBottom: "1px solid " + C.border + "55", ...s }}>{children}</td>;

  if (err) return <Note C={C}>Punch data is not available yet. {/relation|bio_|does not exist|Unknown table/i.test(err) ? "The punch tables are not set up on this site." : err}</Note>;
  if (loading) return <div style={{ textAlign: "center", padding: 40, color: C.t3 }}>Loading punches…</div>;
  if (!emps.length) return <Note C={C}>No punch data yet. The office sync job has not saved any punches. Check that <b>rds-etp-sync</b> is running on the office server.</Note>;

  const visible = [...link.entries()].filter(([, u]) => u.role !== "Admin" && (seeAll || sameUser(u, me))).sort((a, b) => (a[1].name || "").localeCompare(b[1].name || ""));
  if (!seeAll && !visible.length) return <Note C={C}>Your punch code is not linked yet (Hub name: {me.name}; machine users: {emps.length}). Please tell the Admin.</Note>;
  const unlinked = seeAll ? emps.filter(e => e.active !== false && !link.has(e.emp_code)) : [];
  const byCode = {}; daily.forEach(r => { (byCode[r.emp_code] = byCode[r.emp_code] || []).push(r); });

  const modeBtn = (k, l) => <button key={k} onClick={() => { setMode(k); setPick(null); }} style={{ background: mode === k ? C.accent : "transparent", border: "none", borderRadius: 7, padding: "6px 16px", color: mode === k ? "#fff" : C.t2, fontWeight: mode === k ? 700 : 500, fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}>{l}</button>;

  const pickCode = pick || (!seeAll && visible[0] ? visible[0][0] : null); // an employee has only one person to show
  let body;
  if (mode === "day") {
    const rows = visible.map(([code, u]) => ({ code, u, r: (byCode[code] || [])[0] }));
    const present = rows.filter(x => x.r).length;
    body = (<>
      <div style={{ fontSize: 12, color: C.t3, marginBottom: 8 }}>{present} of {rows.length} punched on {fmtDay(date)} ({dow(date)})</div>
      <div style={{ overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr><TH>Employee</TH><TH>Role</TH><TH c>In</TH><TH c>Out</TH><TH c>Hours</TH><TH c>Punches</TH><TH c>Status</TH>{canEditAtt && <TH c>Edit</TH>}</tr></thead>
        <tbody>{rows.map(({ code, u, r }) => {
          const late = r && isLate(u, r.first_in);
          return (<tr key={code} onClick={() => r && openRaw(code, date)} style={{ cursor: r ? "pointer" : "default" }}>
            <TD s={{ fontWeight: 700 }}>{u.name}</TD><TD s={{ color: C.t3 }}>{u.role}</TD>
            <TD c s={{ color: late ? "#ef4444" : "#22c55e", fontWeight: 700 }}>{r ? t12(r.first_in) : "-"}</TD>
            <TD c>{r && r.punches > 1 ? t12(r.last_out) : "-"}</TD>
            <TD c s={{ fontWeight: 700 }}>{r ? hm(dayMin(r, today)) : "-"}</TD>
            <TD c>{r ? r.punches : "-"}</TD>
            <TD c>{!r ? ((edits || []).some(e => e.code === code && e.date === date && e.absent) ? <Chip color="#ef4444">Absent</Chip> : <Chip color={C.t3}>No punch</Chip>) : late ? <Chip color="#ef4444">Late</Chip> : r.punches <= 1 && date !== today ? <Chip color="#f59e0b">No Out</Chip> : <Chip color="#22c55e">OK</Chip>}</TD>
            {canEditAtt && <TD c><EditBtn onClick={() => setEdit({ code, u, date, row: r })} /></TD>}
          </tr>);
        })}</tbody></table></div>
    </>);
  } else if (pickCode) {
    const u = link.get(pickCode), rows = (byCode[pickCode] || []).sort((a, b) => a.punch_date.localeCompare(b.punch_date)), ms = monthStats(rows, u, today);
    body = (<>
      {seeAll && <button onClick={() => setPick(null)} style={{ background: "none", border: "1px solid " + C.border, borderRadius: 8, padding: "5px 12px", color: C.t2, cursor: "pointer", fontFamily: "inherit", fontSize: 12, marginBottom: 10 }}>← Back to all</button>}
      {canEditAtt && <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 10, flexWrap: "wrap" }}><span style={{ fontSize: 12, color: C.t3 }}>Fix a day that is not listed (missed punches, machine problem):</span><input type="date" id="bio-extra-day" max={today} defaultValue={month + "-01"} style={{ background: C.surface, border: "1px solid " + C.border, borderRadius: 8, padding: "5px 8px", color: C.t1, fontSize: 12, colorScheme: "dark" }} /><button onClick={() => { const d = document.getElementById("bio-extra-day").value; if (d) setEdit({ code: pickCode, u, date: d, row: rows.find(x => x.punch_date === d) || null }); }} style={{ background: C.accent, border: "none", borderRadius: 8, padding: "6px 12px", color: "#fff", fontWeight: 700, fontSize: 12, cursor: "pointer", fontFamily: "inherit" }}>✏️ Edit this day</button></div>}
      <div style={{ fontWeight: 800, color: C.t1, marginBottom: 8 }}>{u && u.name} · {hm(ms.work)} total · {ms.days} days{" · " + ms.late + " late"}</div>
      <div style={{ overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr><TH>Date</TH><TH c>In</TH><TH c>Out</TH><TH c>Hours</TH><TH c>Punches</TH><TH c>Status</TH>{canEditAtt && <TH c>Edit</TH>}</tr></thead>
        <tbody>{rows.map(r => { const late = isLate(u, r.first_in); return (
          <tr key={r.punch_date} onClick={() => openRaw(pickCode, r.punch_date)} style={{ cursor: "pointer" }}>
            <TD>{fmtDay(r.punch_date)} <span style={{ color: C.t3 }}>{dow(r.punch_date)}</span></TD>
            <TD c s={{ color: late ? "#ef4444" : "#22c55e", fontWeight: 700 }}>{t12(r.first_in)}</TD><TD c>{r.punches > 1 ? t12(r.last_out) : "-"}</TD>
            <TD c s={{ fontWeight: 700 }}>{hm(dayMin(r, today))}</TD><TD c>{r.punches}</TD>
            <TD c>{late ? <Chip color="#ef4444">Late</Chip> : r.punches <= 1 && r.punch_date !== today ? <Chip color="#f59e0b">No Out</Chip> : <Chip color="#22c55e">OK</Chip>}</TD>
            {canEditAtt && <TD c><EditBtn onClick={() => setEdit({ code: pickCode, u, date: r.punch_date, row: r })} /></TD>}</tr>); })}</tbody></table></div>
    </>);
  } else {
    body = (<div style={{ overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse" }}>
      <thead><tr><TH>Employee</TH><TH>Role</TH><TH c>Days present</TH><TH c>Total hours</TH><TH c>Avg In</TH><TH c>Late punches</TH><TH c>No Out</TH></tr></thead>
      <tbody>{visible.map(([code, u]) => { const rows = byCode[code] || [], ms = monthStats(rows, u, today); const avg = rows.length ? Math.round(rows.reduce((t, r) => t + toMin(r.first_in), 0) / rows.length) : null;
        return (<tr key={code} onClick={() => setPick(code)} style={{ cursor: "pointer" }}>
          <TD s={{ fontWeight: 700 }}>{u.name}</TD><TD s={{ color: C.t3 }}>{u.role}</TD><TD c>{ms.days}</TD><TD c s={{ fontWeight: 700 }}>{hm(ms.work)}</TD>
          <TD c>{avg == null ? "-" : t12(String(Math.floor(avg / 60)).padStart(2, "0") + ":" + String(avg % 60).padStart(2, "0"))}</TD>
          <TD c s={{ color: ms.late > 0 ? "#ef4444" : C.t2, fontWeight: 700 }}>{ms.late}</TD><TD c>{ms.noOut}</TD></tr>); })}</tbody></table></div>);
  }

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
        <div style={{ display: "flex", gap: 4, background: C.surface, borderRadius: 9, padding: 3 }}>{modeBtn("day", "Day")}{modeBtn("month", "Month")}</div>
        {mode === "day"
          ? <input type="date" value={date} max={today} onChange={e => e.target.value && setDate(e.target.value)} style={{ background: C.surface, border: "1px solid " + C.border, borderRadius: 8, padding: "6px 12px", color: C.t1, fontSize: 13, fontFamily: "inherit" }} />
          : <input type="month" value={month} onChange={e => { e.target.value && setMonth(e.target.value); setPick(null); }} style={{ background: C.surface, border: "1px solid " + C.border, borderRadius: 8, padding: "6px 12px", color: C.t1, fontSize: 13, fontFamily: "inherit" }} />}
        <span style={{ fontSize: 11.5, color: C.t3 }}>In = first punch, Out = last punch. Late = first punch after the start time plus 15 minutes grace. Click a row for details.</span>
      </div>
      <div style={{ background: C.card, border: "1px solid " + C.border, borderRadius: 12, padding: 14 }}>{body}</div>
      {unlinked.length > 0 && <div style={{ marginTop: 12, fontSize: 12, color: C.t3 }}>Not linked to a Hub user ({unlinked.length}): {unlinked.map(e => (e.name || "?") + " (" + e.emp_code + ")").join(", ")}. Set the Hub Employee ID to the machine code to link them.</div>}
      {edit && <DayEditModal C={C} me={me} u={edit.u} code={edit.code} date={edit.date} row={edit.row} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); setVer(v => v + 1); }} />}
      {raw && (
        <div onClick={() => setRaw(null)} style={{ position: "fixed", inset: 0, background: "#0008", zIndex: 9000, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div onClick={e => e.stopPropagation()} style={{ background: C.card, border: "1px solid " + C.border, borderRadius: 12, padding: 18, width: 340, maxHeight: "80vh", overflowY: "auto" }}>
            <div style={{ fontWeight: 800, color: C.t1, marginBottom: 2 }}>{(link.get(raw.code) || {}).name || raw.code}</div>
            <div style={{ fontSize: 12, color: C.t3, marginBottom: 10 }}>All punches on {fmtDay(raw.date)}{raw.rows && raw.rows.length > 0 ? " (break " + classifyDay(raw.rows.map(p => p.punch_time)).brk + " min)" : ""}</div>
            {raw.rows == null ? <div style={{ color: C.t3 }}>Loading…</div> : raw.rows.length === 0 ? <div style={{ color: C.t3 }}>No punches found.</div> :
              (() => { const cl = classifyDay(raw.rows.map(p => p.punch_time)); return raw.rows.map((p, i) => { const L = cl.lab[i], col = L === "In" ? "#22c55e" : L === "Out" ? "#ef4444" : C.t3; return <div key={i} style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "5px 0", borderBottom: "1px solid " + C.border + "55", fontSize: 13, color: C.t1 }}><span>{t12(p.punch_time.slice(11))}</span><span style={{ color: C.t3, fontSize: 11 }}>{cl.back[i] != null ? "break " + cl.back[i] + " min" : ""}</span><span style={{ color: col, fontWeight: 700, minWidth: 70, textAlign: "right" }}>{L === "tap" ? "repeat tap" : L}</span></div>; }); })()}
            <button onClick={() => setRaw(null)} style={{ marginTop: 12, background: "none", border: "1px solid " + C.border, borderRadius: 8, padding: "6px 14px", color: C.t2, cursor: "pointer", fontFamily: "inherit" }}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
}

// Who changed which attendance, when and why (Admin, Manager and HR & Finance can read it)
export function AttEditLogView({ C }) {
  const [month, setMonth] = useState(istDate().slice(0, 7));
  const [rows, setRows] = useState(null);
  useEffect(() => { let ok = true; setRows(null); (async () => { try { const l = EDIT_API && EDIT_API.log ? await EDIT_API.log(month) : []; if (ok) setRows([...l].sort((a, b) => String(b.at).localeCompare(String(a.at)))); } catch (_) { if (ok) setRows([]); } })(); return () => { ok = false; }; }, [month]);
  const when = at => { try { return new Date(at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true }); } catch (_) { return at || ""; } };
  const tmr = v => !v ? "-" : v.absent ? "Absent" : (v.in ? t12(v.in + ":00") : "-") + " to " + (v.out ? t12(v.out + ":00") : "no Out") + ", break " + (v.brk || 0) + " min";
  const oldTxt = l => !l.prev ? "No machine data" : tmr(l.prev) + (l.prev.edited ? " (earlier edit)" : " (machine)");
  const newTxt = l => l.action === "reset" ? "Back to machine data" : l.action === "absent" ? "Marked absent" : tmr({ in: l.in, out: l.out, brk: l.brk });
  function exportX() {
    const D = [["When (IST)", "Edited by", "Employee", "Day", "Before", "After", "Reason"], ...(rows || []).map(l => [when(l.at), l.by, l.name, fmtDay(l.date), oldTxt(l), newTxt(l), l.note || ""])];
    const ws = XLSX.utils.aoa_to_sheet(D); ws["!cols"] = [{ wch: 22 }, { wch: 16 }, { wch: 18 }, { wch: 12 }, { wch: 38 }, { wch: 38 }, { wch: 40 }];
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Attendance edits"); XLSX.writeFile(wb, "Attendance_Edit_Log_" + month + ".xlsx");
  }
  const TH = ({ children }) => <th style={{ textAlign: "left", padding: "8px 12px", color: C.t3, fontWeight: 700, fontSize: 11, textTransform: "uppercase", letterSpacing: ".05em", borderBottom: "1px solid " + C.border, whiteSpace: "nowrap" }}>{children}</th>;
  const TD = ({ children, s: st }) => <td style={{ padding: "8px 12px", fontSize: 12.5, color: C.t1, borderBottom: "1px solid " + C.border + "55", verticalAlign: "top", ...st }}>{children}</td>;
  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
        <input type="month" value={month} onChange={e => e.target.value && setMonth(e.target.value)} style={{ background: C.surface, border: "1px solid " + C.border, borderRadius: 8, padding: "6px 10px", color: C.t1, fontSize: 13, colorScheme: "dark" }} />
        <span style={{ fontSize: 12, color: C.t3 }}>Every change made to an employee's attendance: who changed it, when, what it was before and after, and the reason.</span>
        <button onClick={exportX} disabled={!rows || !rows.length} style={{ marginLeft: "auto", background: "transparent", border: "1px solid " + C.border, borderRadius: 8, padding: "6px 12px", color: C.t1, cursor: "pointer", fontFamily: "inherit", fontSize: 12.5, opacity: rows && rows.length ? 1 : 0.4 }}>⬇ Excel</button>
      </div>
      <div style={{ background: C.card, border: "1px solid " + C.border, borderRadius: 12, padding: 14, overflowX: "auto" }}>
        {rows == null ? <div style={{ textAlign: "center", padding: 30, color: C.t3 }}>Loading…</div> : !rows.length ? <div style={{ textAlign: "center", padding: 30, color: C.t3 }}>No attendance edits in this month.</div> : (
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr><TH>When</TH><TH>Edited by</TH><TH>Employee</TH><TH>Day</TH><TH>Before</TH><TH>After</TH><TH>Reason</TH></tr></thead>
            <tbody>{rows.map((l, i) => <tr key={i}>
              <TD s={{ whiteSpace: "nowrap" }}>{when(l.at)}</TD><TD s={{ fontWeight: 700 }}>{l.by}</TD><TD s={{ fontWeight: 700 }}>{l.name}</TD><TD s={{ whiteSpace: "nowrap" }}>{fmtDay(l.date)} {dow(l.date)}</TD>
              <TD s={{ color: C.t2 }}>{oldTxt(l)}</TD><TD s={{ color: l.action === "absent" ? "#ef4444" : "#22c55e", fontWeight: 600 }}>{newTxt(l)}</TD><TD s={{ color: C.t2 }}>{l.note}</TD></tr>)}</tbody>
          </table>)}
      </div>
    </div>
  );
}

const EditBtn = ({ onClick }) => <button onClick={e => { e.stopPropagation(); onClick(); }} title="Edit this day" style={{ background: "none", border: "1px solid #64748b88", borderRadius: 6, padding: "2px 8px", cursor: "pointer", fontSize: 12, color: "#94a3b8" }}>✏️</button>;

// Manager / HR & Finance / Admin: correct one day of one employee
export function DayEditModal({ C, me, u, code, date, row, onClose, onSaved }) {
  const [ex, setEx] = useState(undefined);   // undefined = loading, null = not edited yet
  useEffect(() => { let ok = true; (async () => { try { const l = EDIT_API ? await EDIT_API.load(date, date, u.id) : []; if (ok) setEx(l.find(e => e.user_id === u.id && e.date === date) || null); } catch (_) { if (ok) setEx(null); } })(); return () => { ok = false; }; }, [u.id, date]);
  const shell = inner => <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "#0008", zIndex: 9100, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}><div onClick={e => e.stopPropagation()} style={{ background: C.card, border: "1px solid " + C.border, borderRadius: 12, padding: 18, width: 360, maxWidth: "94vw" }}>{inner}</div></div>;
  if (me && u.id === me.id) return shell(<><div style={{ fontWeight: 800, color: C.t1, fontSize: 15, marginBottom: 8 }}>✏️ Edit attendance</div><div style={{ fontSize: 13, color: C.t2, marginBottom: 12 }}>You cannot change your own attendance. Ask another Manager or HR.</div><button onClick={onClose} style={{ background: "none", border: "1px solid " + C.border, borderRadius: 8, padding: "8px 14px", color: C.t2, cursor: "pointer", fontFamily: "inherit" }}>Close</button></>);
  if (ex === undefined) return shell(<div style={{ color: C.t3, padding: 20, textAlign: "center" }}>Loading…</div>);
  return <DayEditForm C={C} me={me} u={u} code={code} date={date} row={row} ex={ex} onClose={onClose} onSaved={onSaved} />;
}
function DayEditForm({ C, me, u, code, date, row, ex, onClose, onSaved }) {
  const cut = t => (t ? String(t).slice(0, 5) : "");
  const [tin, setIn] = useState(ex && !ex.absent ? ex.in : cut(row && row.first_in));
  const [tout, setOut] = useState(ex && !ex.absent ? (ex.out || "") : (row && row.punches > 1 ? cut(row.last_out) : ""));
  const [brk, setBrk] = useState(String(ex && !ex.absent ? ex.brk || 0 : row && row.break_min != null ? row.break_min : 0));
  const [note, setNote] = useState(ex ? ex.note || "" : "");
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState("");
  const inp = { background: C.surface, border: "1px solid " + C.border, borderRadius: 8, padding: "7px 10px", color: C.t1, fontSize: 13, outline: "none", colorScheme: "dark", fontFamily: "inherit", width: "100%", boxSizing: "border-box" };
  const lab = { fontSize: 11, color: C.t3, fontWeight: 600, textTransform: "uppercase", marginBottom: 3 };
  async function go(kind) {
    setMsg("");
    const base = { user_id: u.id, name: u.name, code, date, by: me.name || me.username || "", note: note.trim() };
    const prev = ex ? (ex.absent ? { absent: true } : { in: ex.in, out: ex.out || "", brk: ex.brk || 0, edited: true }) : row ? { in: cut(row.first_in), out: row.punches > 1 ? cut(row.last_out) : "", brk: row.break_min || 0 } : null;
    if (kind === "remove") { setBusy(true); try { await EDIT_API.save({ ...base, note: note.trim() || "Back to machine data" }, true, { prev, action: "reset" }); onSaved(); } catch (e) { setMsg("Could not save: " + e.message); } setBusy(false); return; }
    if (kind === "absent") { if (!note.trim()) { setMsg("Please write a reason."); return; } setBusy(true); try { await EDIT_API.save({ ...base, absent: true, in: "", out: "", brk: 0 }, false, { prev, action: "absent" }); onSaved(); } catch (e) { setMsg("Could not save: " + e.message); } setBusy(false); return; }
    if (!tin) { setMsg("In time is required."); return; }
    if (tout && tmin(tout) <= tmin(tin)) { setMsg("Out time must be after In time."); return; }
    if (!note.trim()) { setMsg("Please write a reason."); return; }
    setBusy(true);
    try { await EDIT_API.save({ ...base, absent: false, in: tin, out: tout, brk: Math.max(0, parseInt(brk, 10) || 0) }, false, { prev, action: "edit" }); onSaved(); } catch (e) { setMsg("Could not save: " + e.message); }
    setBusy(false);
  }
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "#0008", zIndex: 9100, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div onClick={e => e.stopPropagation()} style={{ background: C.card, border: "1px solid " + C.border, borderRadius: 12, padding: 18, width: 360, maxWidth: "94vw" }}>
        <div style={{ fontWeight: 800, color: C.t1, fontSize: 15 }}>✏️ Edit attendance</div>
        <div style={{ fontSize: 12.5, color: C.t2, margin: "2px 0 12px" }}>{u.name} · {fmtDay(date)} ({dow(date)}){ex ? " · already edited by " + (ex.by || "?") : ""}</div>
        {row && !ex && <div style={{ fontSize: 11.5, color: C.t3, marginBottom: 10 }}>Machine data: In {t12(row.first_in)}{row.punches > 1 ? ", Out " + t12(row.last_out) : ", no Out"}, {row.punches} punch(es)</div>}
        <div style={{ display: "flex", gap: 10, marginBottom: 10 }}>
          <div style={{ flex: 1 }}><div style={lab}>In time</div><input type="time" value={tin} onChange={e => setIn(e.target.value)} style={inp} /></div>
          <div style={{ flex: 1 }}><div style={lab}>Out time</div><input type="time" value={tout} onChange={e => setOut(e.target.value)} style={inp} /></div>
          <div style={{ width: 80 }}><div style={lab}>Break min</div><input type="number" min="0" value={brk} onChange={e => setBrk(e.target.value)} style={inp} /></div>
        </div>
        <div style={lab}>Reason (required)</div>
        <input value={note} onChange={e => setNote(e.target.value)} placeholder="e.g. forgot to punch, machine not working" style={{ ...inp, marginBottom: 10 }} />
        {msg && <div style={{ color: "#ef4444", fontSize: 12, marginBottom: 8 }}>{msg}</div>}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button disabled={busy} onClick={() => go("save")} style={{ background: C.accent, border: "none", borderRadius: 8, padding: "8px 16px", color: "#fff", fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>Save</button>
          <button disabled={busy} onClick={() => go("absent")} style={{ background: "none", border: "1px solid #ef444488", borderRadius: 8, padding: "8px 12px", color: "#ef4444", cursor: "pointer", fontFamily: "inherit" }}>Mark absent</button>
          {ex && <button disabled={busy} onClick={() => go("remove")} style={{ background: "none", border: "1px solid " + C.border, borderRadius: 8, padding: "8px 12px", color: C.t2, cursor: "pointer", fontFamily: "inherit" }}>Back to machine data</button>}
          <button onClick={onClose} style={{ background: "none", border: "1px solid " + C.border, borderRadius: 8, padding: "8px 12px", color: C.t2, cursor: "pointer", fontFamily: "inherit" }}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

// ───────────────────────── Advanced Attendance: day-wise timings, full / half day ─────────────────────────
// Same rules as the Hub attendance: Full Day = first punch by start+15 min and last punch at/after end-15 min.
// Half Day = at least 4 hours of regular time (after the 45 min lunch). Otherwise Partial. Office 09:30-18:30; HR & Finance 10:00-18:00.
const sched = u => (u && u.role === "HR & Finance" ? { start: 600, end: 1080 } : { start: 570, end: 1110 });
function dayStatus(r, u, holSet, today) {
  const d = new Date(r.punch_date + "T12:00:00").getDay();
  const off = d === 0 || (holSet && holSet.has(r.punch_date));
  const li = toMin(r.first_in), lo = r.punches > 1 ? toMin(r.last_out) : null;
  if (lo == null) return { st: r.punch_date === today ? "Working" : "No Out", reg: 0, ot: 0, gross: 0, off };
  const gross = Math.max(0, lo - li);
  if (off) return { st: "Off-day Work", reg: 0, ot: gross, gross, off };
  const S = sched(u), grace = 15, lunch = 45;
  const regSpan = Math.max(0, Math.min(lo, S.end) - Math.max(li, S.start));
  const reg = Math.max(0, regSpan - (gross >= 300 ? lunch : 0));
  const ot = Math.max(0, Math.min(lo, S.start) - li) + Math.max(0, lo - Math.max(li, S.end));
  const full = li <= S.start + grace && lo >= S.end - grace;
  return { st: full ? "Full Day" : reg >= 240 ? "Half Day" : "Partial", reg, ot, gross, off };
}
const stColor = st => st === "Full Day" ? "#22c55e" : st === "Half Day" ? "#eab308" : st === "Partial" ? "#f59e0b" : st === "Working" ? "#3b82f6" : st === "Off-day Work" ? "#8b5cf6" : "#ef4444";

export function BioAdvancedView({ db, C, users, from, to, fEmp, holSet, me, canEditAtt }) {
  const today = istDate();
  const [ver, setVer] = useState(0);
  const [edit, setEdit] = useState(null);
  const { loading, daily, emps, err } = useBio(db, from, to, ver);
  const link = useMemo(() => linkUsers(users, emps), [users, emps]);
  const [sub, setSub] = useState("summary");
  const [page, setPage] = useState(0);
  useEffect(() => { setPage(0); }, [sub, from, to, fEmp]);
  if (err) return <div style={{ padding: 24, color: C.t2, fontSize: 13 }}>Punch data is not available yet. {/relation|bio_|does not exist|Unknown table/i.test(err) ? "The punch tables are not set up on this site." : err}</div>;
  if (loading) return <div style={{ textAlign: "center", padding: 40, color: C.t3 }}>Loading punches…</div>;
  if (!emps.length) return <div style={{ padding: 24, color: C.t2, fontSize: 13 }}>No punch data yet. Check that the office sync job (rds-etp-sync) is running.</div>;

  const people = [...link.entries()].map(([code, u]) => ({ code, u })).filter(x => x.u.role !== "Admin" && (fEmp === "All" || x.u.name === fEmp)).sort((a, b) => (a.u.name || "").localeCompare(b.u.name || ""));
  const byCode = {}; daily.forEach(r => { (byCode[r.emp_code] = byCode[r.emp_code] || []).push(r); });
  const flat = [], summ = [];
  people.forEach(({ code, u }) => {
    const rows = (byCode[code] || []).sort((a, b) => a.punch_date.localeCompare(b.punch_date));
    const s = { u, days: 0, full: 0, half: 0, partial: 0, noOut: 0, late: 0, off: 0, gross: 0, net: 0, ot: 0 };
    rows.forEach(r => {
      const x = dayStatus(r, u, holSet, today), late = isLate(u, r.first_in);
      s.days++; s.gross += x.gross; s.net += x.reg; s.ot += x.ot; if (late && !x.off) s.late++;
      if (x.st === "Full Day") s.full++; else if (x.st === "Half Day") s.half++; else if (x.st === "Partial") s.partial++; else if (x.st === "No Out") s.noOut++; else if (x.st === "Off-day Work") s.off++;
      flat.push({ u, r, x, late: late && !x.off });
    });
    summ.push(s);
  });

  function exportXlsx() {
    const wb = XLSX.utils.book_new();
    const S = [["Employee", "Role", "Days punched", "Full days", "Half days", "Partial days", "No Out", "Off-day work", "Late punches", "Login hours (first to last)", "Net regular hours", "OT hours"]]
      .concat(summ.map(s => [s.u.name, s.u.role, s.days, s.full, s.half, s.partial, s.noOut, s.off, s.late, +(s.gross / 60).toFixed(2), +(s.net / 60).toFixed(2), +(s.ot / 60).toFixed(2)]));
    const D = [["Employee", "Role", "Date", "Day", "In", "Out", "Login hours", "Net regular hours", "OT hours", "Punches", "Status", "Late"]]
      .concat(flat.map(f => [f.u.name, f.u.role, fmtDay(f.r.punch_date), dow(f.r.punch_date), f.r.first_in, f.r.punches > 1 ? f.r.last_out : "", +(f.x.gross / 60).toFixed(2), +(f.x.reg / 60).toFixed(2), +(f.x.ot / 60).toFixed(2), f.r.punches, f.x.st, f.late ? "Late" : ""]));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(S), "Punch Summary");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(D), "Day-wise Timings");
    XLSX.writeFile(wb, "RDS_Punch_Attendance_" + from + "_to_" + to + ".xlsx");
  }

  const TH = ({ children, c }) => <th style={{ textAlign: c ? "center" : "left", padding: "9px 12px", color: C.t3, fontWeight: 700, fontSize: 11, textTransform: "uppercase", letterSpacing: ".05em", borderBottom: "1px solid " + C.border, whiteSpace: "nowrap" }}>{children}</th>;
  const TD = ({ children, c, s }) => <td style={{ padding: "8px 12px", textAlign: c ? "center" : "left", fontSize: 13, color: C.t1, borderBottom: "1px solid " + C.border + "55", ...s }}>{children}</td>;
  const sb = (k, l) => <button key={k} onClick={() => setSub(k)} style={{ background: sub === k ? C.accent : "transparent", border: "none", borderRadius: 7, padding: "6px 14px", color: sub === k ? "#fff" : C.t2, fontWeight: sub === k ? 700 : 500, fontSize: 12.5, cursor: "pointer", fontFamily: "inherit" }}>{l}</button>;
  const PAGE = 100, pages = Math.max(1, Math.ceil(flat.length / PAGE)), pg = Math.min(page, pages - 1);

  return (
    <div style={{ padding: 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
        <div style={{ display: "flex", gap: 3, background: C.surface, borderRadius: 9, padding: 3 }}>{sb("summary", "Summary")}{sb("days", "Day-wise timings")}</div>
        <button onClick={exportXlsx} style={{ background: "transparent", border: "1px solid " + C.border, borderRadius: 8, padding: "6px 12px", color: C.t1, fontSize: 12.5, cursor: "pointer", fontFamily: "inherit" }}>⬇ Excel (summary + day-wise)</button>
        <span style={{ fontSize: 11.5, color: C.t3 }}>From the office machine. Full Day = in by start+15 min and out at/after end-15 min. Half Day = at least 4 h regular time after 45 min lunch. Office 9:30-6:30 (HR &amp; Finance 10:00-6:00).</span>
      </div>
      {sub === "summary" ? (
        <div style={{ overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr><TH>Employee</TH><TH c>Days</TH><TH c>Full</TH><TH c>Half</TH><TH c>Partial</TH><TH c>No Out</TH><TH c>Late</TH><TH c>Login hours</TH><TH c>Net hours</TH><TH c>OT</TH></tr></thead>
          <tbody>{summ.map(s => <tr key={s.u.id}>
            <TD s={{ fontWeight: 700 }}>{s.u.name}<div style={{ fontSize: 11, color: C.t3, fontWeight: 400 }}>{s.u.role}</div></TD><TD c>{s.days}</TD>
            <TD c s={{ color: "#22c55e", fontWeight: 700 }}>{s.full}</TD><TD c s={{ color: "#eab308", fontWeight: 700 }}>{s.half}</TD><TD c s={{ color: "#f59e0b", fontWeight: 700 }}>{s.partial}</TD>
            <TD c>{s.noOut}</TD><TD c s={{ color: s.late ? "#ef4444" : C.t2, fontWeight: 700 }}>{s.late}</TD><TD c s={{ fontWeight: 700 }}>{hm(s.gross)}</TD><TD c>{hm(s.net)}</TD><TD c>{hm(s.ot)}</TD></tr>)}</tbody></table></div>
      ) : (<>
        <div style={{ overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr><TH>Employee</TH><TH>Date</TH><TH c>In</TH><TH c>Out</TH><TH c>Login hours</TH><TH c>Net</TH><TH c>OT</TH><TH c>Punches</TH><TH c>Status</TH>{canEditAtt && <TH c>Edit</TH>}</tr></thead>
          <tbody>{flat.slice(pg * PAGE, pg * PAGE + PAGE).map((f, i) => <tr key={f.r.emp_code + f.r.punch_date + i}>
            <TD s={{ fontWeight: 700 }}>{f.u.name}</TD><TD>{fmtDay(f.r.punch_date)} <span style={{ color: C.t3 }}>{dow(f.r.punch_date)}</span></TD>
            <TD c s={{ color: f.late ? "#ef4444" : "#22c55e", fontWeight: 700 }}>{t12(f.r.first_in)}</TD><TD c>{f.r.punches > 1 ? t12(f.r.last_out) : "-"}</TD>
            <TD c s={{ fontWeight: 700 }}>{f.r.punches > 1 ? hm(f.x.gross) : "-"}</TD><TD c>{f.r.punches > 1 ? hm(f.x.reg) : "-"}</TD><TD c>{f.x.ot ? hm(f.x.ot) : "-"}</TD><TD c>{f.r.punches}</TD>
            <TD c><span style={{ color: stColor(f.x.st), fontWeight: 700, fontSize: 12 }}>{f.x.st}</span>{f.late && <span style={{ marginLeft: 6, color: "#ef4444", fontSize: 11, fontWeight: 700 }}>Late</span>}</TD>
            {canEditAtt && <TD c><EditBtn onClick={() => setEdit({ code: f.r.emp_code, u: f.u, date: f.r.punch_date, row: f.r })} /></TD>}</tr>)}</tbody></table></div>
        {flat.length === 0 && <div style={{ padding: 20, color: C.t3, textAlign: "center" }}>No punches in this period.</div>}
        {edit && <DayEditModal C={C} me={me} u={edit.u} code={edit.code} date={edit.date} row={edit.row} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); setVer(v => v + 1); }} />}
        {pages > 1 && <div style={{ display: "flex", gap: 8, alignItems: "center", justifyContent: "center", marginTop: 10, fontSize: 12.5, color: C.t2 }}>
          <button disabled={pg === 0} onClick={() => setPage(pg - 1)} style={{ background: "transparent", border: "1px solid " + C.border, borderRadius: 7, padding: "4px 12px", color: C.t2, cursor: "pointer", fontFamily: "inherit", opacity: pg === 0 ? 0.4 : 1 }}>← Prev</button>
          <span>Page {pg + 1} of {pages} ({flat.length} rows)</span>
          <button disabled={pg >= pages - 1} onClick={() => setPage(pg + 1)} style={{ background: "transparent", border: "1px solid " + C.border, borderRadius: 7, padding: "4px 12px", color: C.t2, cursor: "pointer", fontFamily: "inherit", opacity: pg >= pages - 1 ? 0.4 : 1 }}>Next →</button></div>}
      </>)}
    </div>
  );
}
