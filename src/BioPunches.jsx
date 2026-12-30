// Biometric punches (Easy Time Pro) - read-only views used by the Timings page, the Dashboard and the Leaves page.
// Data tables (same on the online and the offline site): bio_daily, bio_employees, bio_punches. Times are Indian time kept as text.
import { useState, useEffect, useMemo } from "react";

const LATE_AFTER = 585; // minutes after midnight: 09:45 (office starts 09:30 with 15 min grace)
const toMin = t => (t ? +t.slice(0, 2) * 60 + +t.slice(3, 5) : null);
const hm = m => { m = Math.round(m || 0); if (m <= 0) return "0h 00m"; return Math.floor(m / 60) + "h " + String(m % 60).padStart(2, "0") + "m"; };
const t12 = t => { if (!t) return "-"; const h = +t.slice(0, 2), m = t.slice(3, 5); return (h % 12 || 12) + ":" + m + " " + (h >= 12 ? "PM" : "AM"); };
const istDate = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const istMin = () => { const t = new Date().toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata", hour12: false }); return +t.slice(0, 2) * 60 + +t.slice(3, 5); };
const normId = s => String(s || "").replace(/\D/g, "").replace(/^0+/, "");
const nameToks = s => String(s || "").toLowerCase().replace(/[^a-z]/g, " ").split(/\s+/).filter(Boolean);
const isActiveU = u => u.is_active !== false && u.is_active !== 0 && u.is_active !== "false";
const noLateRole = () => false; // Late is shown for everyone (Managers and Team Leaders too). Leave deductions still follow the Hub leave rules.
const fmtDay = d => { const [y, m, dd] = d.split("-"); return dd + "/" + m + "/" + y; };
const dow = d => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(d + "T12:00:00").getDay()];

// Link each Easy Time Pro employee to a Hub user: Emp ID first, then name
function linkUsers(users, emps) {
  const act = users.filter(u => u.role !== "Client" && isActiveU(u));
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

function useBio(db, from, to) {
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
        if (ok) setSt({ loading: false, daily, emps, err: "" });
      } catch (e) { if (ok) setSt({ loading: false, daily: [], emps: [], err: String(e.message || e) }); }
    })();
    return () => { ok = false; };
  }, [db, from, to, tick]);
  return st;
}

// hours for one day row (a day that is still open today counts up to now)
function dayMin(r, today) {
  if (!r) return 0;
  if (r.punches > 1) return r.work_min || 0;
  if (r.punch_date === today && r.first_in) return Math.max(0, istMin() - toMin(r.first_in));
  return 0;
}
function monthStats(rows, user, today) {
  let work = 0, days = 0, late = 0, noOut = 0;
  rows.forEach(r => {
    days++; work += dayMin(r, today);
    if (r.punches <= 1 && r.punch_date !== today) noOut++;
    if (!noLateRole(user) && toMin(r.first_in) > LATE_AFTER) late++;
  });
  return { work, days, late, noOut };
}

const Note = ({ C, children }) => <div style={{ background: C.card, border: "1px solid " + C.border, borderRadius: 12, padding: 18, color: C.t2, fontSize: 13, lineHeight: 1.6 }}>{children}</div>;
const Chip = ({ color, children }) => <span style={{ background: color + "22", color, border: "1px solid " + color + "55", borderRadius: 6, padding: "1px 8px", fontSize: 11, fontWeight: 700, whiteSpace: "nowrap" }}>{children}</span>;

// ───────────────────────── Dashboard / Leaves card ─────────────────────────
export function BioDashCard({ db, C, me, users, showTeam, mode }) {
  const today = istDate(), month = today.slice(0, 7);
  const { loading, daily, emps, err } = useBio(db, mode === "today" ? today : month + "-01", month + "-31");
  const link = useMemo(() => linkUsers(users, emps), [users, emps]);
  if (loading || err || !emps.length) return null;
  const myCode = [...link.entries()].find(([, u]) => u.id === me.id);
  const code = myCode && myCode[0];
  const mine = code ? daily.filter(r => r.emp_code === code) : [];
  const todayRow = mine.find(r => r.punch_date === today);
  const ms = monthStats(mine, me, today);
  const box = (label, main, sub, col) => <div key={label} style={{ flex: "1 1 150px", minWidth: 140, background: C.surface, borderRadius: 8, padding: "8px 12px" }}><div style={{ fontSize: 11, color: C.t3 }}>{label}</div><div style={{ fontSize: 20, fontWeight: 800, color: col }}>{main}</div><div style={{ fontSize: 11, color: C.t3 }}>{sub}</div></div>;
  const teamRows = showTeam ? [...link.entries()].map(([c, u]) => ({ u, r: daily.find(x => x.emp_code === c && x.punch_date === today) })).filter(x => x.u.role !== "Admin") : [];
  const present = teamRows.filter(x => x.r), absent = teamRows.filter(x => !x.r), lateNow = present.filter(x => !noLateRole(x.u) && toMin(x.r.first_in) > LATE_AFTER);
  return (
    <div style={{ background: C.card, border: "1px solid " + C.border, borderRadius: 12, padding: 16, marginBottom: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
        <div style={{ fontWeight: 700, fontSize: 14, color: C.t1 }}>🖐 {mode === "month" ? "My punches this month" : "Punches (biometric)"}</div>
        <div style={{ fontSize: 12, color: C.t3 }}>From the office machine · Indian time</div>
      </div>
      {code && <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        {mode !== "month" && box("Today In", todayRow ? t12(todayRow.first_in) : "-", todayRow ? (todayRow.punches > 1 ? "Out " + t12(todayRow.last_out) : "still in / no Out yet") : "no punch yet", todayRow && !noLateRole(me) && toMin(todayRow.first_in) > LATE_AFTER ? "#ef4444" : "#22c55e")}
        {mode !== "month" && box("Today hours", todayRow ? hm(dayMin(todayRow, today)) : "-", "first to last punch", "#3b82f6")}
        {box("Total hours (month)", hm(ms.work), ms.days + " days present", "#f59e0b")}
        {noLateRole(me) ? box("Late punches", "n/a", "tracked by total hours", C.t2) : box("Late punches (month)", ms.late, "after 9:45 AM", ms.late > 0 ? "#ef4444" : C.t2)}
      </div>}
      {!code && !showTeam && <div style={{ fontSize: 12, color: C.t3 }}>Your punch code is not linked yet. Ask the Admin to set your Employee ID to match the machine code.</div>}
      {showTeam && mode !== "month" && (
        <div style={{ marginTop: code ? 12 : 0, background: C.surface, borderRadius: 8, padding: "10px 14px", fontSize: 12.5, color: C.t2, lineHeight: 1.7 }}>
          <div><b style={{ color: C.t1 }}>Team today:</b> {present.length} punched in, {absent.length} not yet.</div>
          {lateNow.length > 0 && <div>⏰ Late (after 9:45): {lateNow.map(x => x.u.name + " " + t12(x.r.first_in)).join(", ")}</div>}
          {absent.length > 0 && <div>⌛ No punch yet: {absent.map(x => x.u.name).join(", ")}</div>}
        </div>
      )}
    </div>
  );
}

// ───────────────────────── Timings page tab ─────────────────────────
export function BioPunchesPage({ db, C, me, users, seeAll, defaultMonth }) {
  const today = istDate();
  const [mode, setMode] = useState("day");
  const [date, setDate] = useState(today);
  const [month, setMonth] = useState(defaultMonth || today.slice(0, 7));
  const [pick, setPick] = useState(null);       // emp_code opened in month detail
  const [raw, setRaw] = useState(null);         // {code, date, rows}
  const from = mode === "day" ? date : month + "-01", to = mode === "day" ? date : month + "-31";
  const { loading, daily, emps, err } = useBio(db, from, to);
  const link = useMemo(() => linkUsers(users, emps), [users, emps]);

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

  const visible = [...link.entries()].filter(([, u]) => u.role !== "Admin" && (seeAll || u.id === me.id)).sort((a, b) => (a[1].name || "").localeCompare(b[1].name || ""));
  const unlinked = seeAll ? emps.filter(e => e.active !== false && !link.has(e.emp_code)) : [];
  const byCode = {}; daily.forEach(r => { (byCode[r.emp_code] = byCode[r.emp_code] || []).push(r); });

  const modeBtn = (k, l) => <button key={k} onClick={() => { setMode(k); setPick(null); }} style={{ background: mode === k ? C.accent : "transparent", border: "none", borderRadius: 7, padding: "6px 16px", color: mode === k ? "#fff" : C.t2, fontWeight: mode === k ? 700 : 500, fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}>{l}</button>;

  let body;
  if (mode === "day") {
    const rows = visible.map(([code, u]) => ({ code, u, r: (byCode[code] || [])[0] }));
    const present = rows.filter(x => x.r).length;
    body = (<>
      <div style={{ fontSize: 12, color: C.t3, marginBottom: 8 }}>{present} of {rows.length} punched on {fmtDay(date)} ({dow(date)})</div>
      <div style={{ overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr><TH>Employee</TH><TH>Role</TH><TH c>In</TH><TH c>Out</TH><TH c>Hours</TH><TH c>Punches</TH><TH c>Status</TH></tr></thead>
        <tbody>{rows.map(({ code, u, r }) => {
          const late = r && !noLateRole(u) && toMin(r.first_in) > LATE_AFTER;
          return (<tr key={code} onClick={() => r && openRaw(code, date)} style={{ cursor: r ? "pointer" : "default" }}>
            <TD s={{ fontWeight: 700 }}>{u.name}</TD><TD s={{ color: C.t3 }}>{u.role}</TD>
            <TD c s={{ color: late ? "#ef4444" : "#22c55e", fontWeight: 700 }}>{r ? t12(r.first_in) : "-"}</TD>
            <TD c>{r && r.punches > 1 ? t12(r.last_out) : "-"}</TD>
            <TD c s={{ fontWeight: 700 }}>{r ? hm(dayMin(r, today)) : "-"}</TD>
            <TD c>{r ? r.punches : "-"}</TD>
            <TD c>{!r ? <Chip color={C.t3}>No punch</Chip> : late ? <Chip color="#ef4444">Late</Chip> : r.punches <= 1 && date !== today ? <Chip color="#f59e0b">No Out</Chip> : <Chip color="#22c55e">OK</Chip>}</TD>
          </tr>);
        })}</tbody></table></div>
    </>);
  } else if (pick) {
    const u = link.get(pick), rows = (byCode[pick] || []).sort((a, b) => a.punch_date.localeCompare(b.punch_date)), ms = monthStats(rows, u, today);
    body = (<>
      <button onClick={() => setPick(null)} style={{ background: "none", border: "1px solid " + C.border, borderRadius: 8, padding: "5px 12px", color: C.t2, cursor: "pointer", fontFamily: "inherit", fontSize: 12, marginBottom: 10 }}>← Back to all</button>
      <div style={{ fontWeight: 800, color: C.t1, marginBottom: 8 }}>{u && u.name} · {hm(ms.work)} total · {ms.days} days{noLateRole(u) ? "" : " · " + ms.late + " late"}</div>
      <div style={{ overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr><TH>Date</TH><TH c>In</TH><TH c>Out</TH><TH c>Hours</TH><TH c>Punches</TH><TH c>Status</TH></tr></thead>
        <tbody>{rows.map(r => { const late = !noLateRole(u) && toMin(r.first_in) > LATE_AFTER; return (
          <tr key={r.punch_date} onClick={() => openRaw(pick, r.punch_date)} style={{ cursor: "pointer" }}>
            <TD>{fmtDay(r.punch_date)} <span style={{ color: C.t3 }}>{dow(r.punch_date)}</span></TD>
            <TD c s={{ color: late ? "#ef4444" : "#22c55e", fontWeight: 700 }}>{t12(r.first_in)}</TD><TD c>{r.punches > 1 ? t12(r.last_out) : "-"}</TD>
            <TD c s={{ fontWeight: 700 }}>{hm(dayMin(r, today))}</TD><TD c>{r.punches}</TD>
            <TD c>{late ? <Chip color="#ef4444">Late</Chip> : r.punches <= 1 && r.punch_date !== today ? <Chip color="#f59e0b">No Out</Chip> : <Chip color="#22c55e">OK</Chip>}</TD></tr>); })}</tbody></table></div>
    </>);
  } else {
    body = (<div style={{ overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse" }}>
      <thead><tr><TH>Employee</TH><TH>Role</TH><TH c>Days present</TH><TH c>Total hours</TH><TH c>Avg In</TH><TH c>Late punches</TH><TH c>No Out</TH></tr></thead>
      <tbody>{visible.map(([code, u]) => { const rows = byCode[code] || [], ms = monthStats(rows, u, today); const avg = rows.length ? Math.round(rows.reduce((t, r) => t + toMin(r.first_in), 0) / rows.length) : null;
        return (<tr key={code} onClick={() => setPick(code)} style={{ cursor: "pointer" }}>
          <TD s={{ fontWeight: 700 }}>{u.name}</TD><TD s={{ color: C.t3 }}>{u.role}</TD><TD c>{ms.days}</TD><TD c s={{ fontWeight: 700 }}>{hm(ms.work)}</TD>
          <TD c>{avg == null ? "-" : t12(String(Math.floor(avg / 60)).padStart(2, "0") + ":" + String(avg % 60).padStart(2, "0"))}</TD>
          <TD c s={{ color: ms.late > 0 ? "#ef4444" : C.t2, fontWeight: 700 }}>{noLateRole(u) ? "n/a" : ms.late}</TD><TD c>{ms.noOut}</TD></tr>); })}</tbody></table></div>);
  }

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
        <div style={{ display: "flex", gap: 4, background: C.surface, borderRadius: 9, padding: 3 }}>{modeBtn("day", "Day")}{modeBtn("month", "Month")}</div>
        {mode === "day"
          ? <input type="date" value={date} max={today} onChange={e => e.target.value && setDate(e.target.value)} style={{ background: C.surface, border: "1px solid " + C.border, borderRadius: 8, padding: "6px 12px", color: C.t1, fontSize: 13, fontFamily: "inherit" }} />
          : <input type="month" value={month} onChange={e => { e.target.value && setMonth(e.target.value); setPick(null); }} style={{ background: C.surface, border: "1px solid " + C.border, borderRadius: 8, padding: "6px 12px", color: C.t1, fontSize: 13, fontFamily: "inherit" }} />}
        <span style={{ fontSize: 11.5, color: C.t3 }}>In = first punch, Out = last punch. Late = first punch after 9:45 AM (shown for everyone). Click a row for details.</span>
      </div>
      <div style={{ background: C.card, border: "1px solid " + C.border, borderRadius: 12, padding: 14 }}>{body}</div>
      {unlinked.length > 0 && <div style={{ marginTop: 12, fontSize: 12, color: C.t3 }}>Not linked to a Hub user ({unlinked.length}): {unlinked.map(e => (e.name || "?") + " (" + e.emp_code + ")").join(", ")}. Set the Hub Employee ID to the machine code to link them.</div>}
      {raw && (
        <div onClick={() => setRaw(null)} style={{ position: "fixed", inset: 0, background: "#0008", zIndex: 9000, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div onClick={e => e.stopPropagation()} style={{ background: C.card, border: "1px solid " + C.border, borderRadius: 12, padding: 18, width: 340, maxHeight: "80vh", overflowY: "auto" }}>
            <div style={{ fontWeight: 800, color: C.t1, marginBottom: 2 }}>{(link.get(raw.code) || {}).name || raw.code}</div>
            <div style={{ fontSize: 12, color: C.t3, marginBottom: 10 }}>All punches on {fmtDay(raw.date)}</div>
            {raw.rows == null ? <div style={{ color: C.t3 }}>Loading…</div> : raw.rows.length === 0 ? <div style={{ color: C.t3 }}>No punches found.</div> :
              raw.rows.map((p, i) => <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "5px 0", borderBottom: "1px solid " + C.border + "55", fontSize: 13, color: C.t1 }}><span>{t12(p.punch_time.slice(11))}</span><span style={{ color: C.t3 }}>{p.terminal || ""}</span></div>)}
            <button onClick={() => setRaw(null)} style={{ marginTop: 12, background: "none", border: "1px solid " + C.border, borderRadius: 8, padding: "6px 14px", color: C.t2, cursor: "pointer", fontFamily: "inherit" }}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
