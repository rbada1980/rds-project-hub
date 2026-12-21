// /api/cron-weekly-attendance.js
// Vercel Cron: every Monday 09:00 IST (= 03:30 UTC). Emails LAST week (Mon to Sat) attendance
// summary to Ramesh (Admin), Lavanya (HR & Finance) and Narayana (Manager).
// Test manually: /api/cron-weekly-attendance?week=2026-12-07   (any Monday)  and add &dry=1 to only preview.

const SUPA_URL = "https://xypcbioltukahipkqqzc.supabase.co";
const SUPA_KEY = process.env.SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh5cGNiaW9sdHVrYWhpcGtxcXpjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk0MzEzNjUsImV4cCI6MjA5NTAwNzM2NX0.DG5sv2bpx8j3Mmz0mqIsoDVaCMP2TmWqh-OQUfSZFRw";
const NOTIFY_URL = `${SUPA_URL}/functions/v1/notify`;
const RECIPIENT_NAMES = ["ramesh", "lavanya", "narayana"];

const R = { start: 570, end: 1110, lunch: 45, grace: 15, fullNet: 495 };

async function supa(path) {
  const r = await fetch(SUPA_URL + path, { headers: { apikey: SUPA_KEY, Authorization: `Bearer ${SUPA_KEY}` } });
  const d = await r.json();
  return Array.isArray(d) ? d : [];
}
const ymd = (d) => d.toISOString().slice(0, 10);
const istMin = (ts, date) => Math.round((new Date(ts).getTime() - new Date(date + "T00:00:00+05:30").getTime()) / 60000);
const nd = (v) => { if (!v) return ""; const s = String(v); if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s; return new Date(new Date(s).getTime() + 5.5 * 3600 * 1000).toISOString().slice(0, 10); };
const fmtHM = (m) => { m = Math.round(m || 0); return Math.floor(m / 60) + "h " + String(m % 60).padStart(2, "0") + "m"; };
const fmt12 = (t) => { if (!t) return ""; const [h, m] = String(t).slice(0, 5).split(":").map(Number); return (h % 12 || 12) + ":" + String(m || 0).padStart(2, "0") + " " + (h >= 12 ? "PM" : "AM"); };
const reqMins = (l) => {
  if (l.start_time && l.end_time) {
    const [a, b] = [String(l.start_time).slice(0, 5), String(l.end_time).slice(0, 5)].map((t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; });
    return b > a ? b - a : b + 1440 - a;
  }
  return Math.round((Number(l.duration_hours) || 0) * 60);
};

function calc(rec, date, offDay) {
  const li = istMin(rec.login_at, date);
  let lo = rec.logout_at ? istMin(rec.logout_at, date) : Math.max(li, R.end); // forgot logout = 6:30 PM
  if (lo < li) lo = li;
  const span = lo - li;
  const rb = Math.max(0, rec.total_break_minutes || 0);
  if (offDay) { const ot = Math.max(0, span - Math.min(rb, span)); return { status: "Off-day", reg: 0, ot, late: 0 }; }
  const brk = span >= 300 ? Math.max(rb, R.lunch) : Math.min(rb, span);
  const ot = Math.max(0, Math.min(lo, R.start) - li) + Math.max(0, lo - Math.max(li, R.end));
  const reg = Math.max(0, Math.max(0, Math.min(lo, R.end) - Math.max(li, R.start)) - brk);
  const full = li <= R.start + R.grace && lo >= R.end - R.grace;
  return { status: full ? "Full" : reg >= 240 ? "Half" : "Partial", reg, ot, late: li > R.start + R.grace ? li - R.start : 0 };
}

export default async function handler(req, res) {
  try {
    const q = req.query || {};
    // Switch (Workflows page). Default OFF: the mail is only sent when weekly_attendance_enabled = true. ?dry=1 preview always works.
    if (!q.dry) {
      const sw = await supa("/rest/v1/settings?key=eq.weekly_attendance_enabled&select=value");
      if (!sw.length || sw[0].value !== "true") return res.status(200).json({ message: "Weekly attendance mail is turned off (Workflows page)." });
    }
    const nowIst = new Date(Date.now() + 5.5 * 3600 * 1000);
    let mon;
    if (q.week && /^\d{4}-\d{2}-\d{2}$/.test(q.week)) mon = new Date(q.week + "T00:00:00Z");
    else {
      const dow = nowIst.getUTCDay(); // 0 Sun
      const back = (dow === 0 ? 6 : dow - 1) + 7; // previous week's Monday
      mon = new Date(Date.UTC(nowIst.getUTCFullYear(), nowIst.getUTCMonth(), nowIst.getUTCDate() - back));
    }
    const days = [];
    for (let i = 0; i < 6; i++) days.push(ymd(new Date(mon.getTime() + i * 86400000))); // Mon..Sat
    const sunday = ymd(new Date(mon.getTime() + 6 * 86400000));
    const from = days[0], to = sunday;

    const [users, att, hols, reqs] = await Promise.all([
      supa(`/rest/v1/users?select=id,name,email,role,is_active`),
      supa(`/rest/v1/attendance?select=*&date=gte.${from}&date=lte.${to}&limit=5000`),
      supa(`/rest/v1/holidays?select=date,name&date=gte.${from}&date=lte.${to}`),
      supa(`/rest/v1/leave_requests?select=*&limit=3000`),
    ]);
    const holSet = new Set(hols.map((h) => nd(h.date)));
    // Editable Saturday holiday rule (default: 2nd Saturday of every month)
    let satCfg = { enabled: true, weeks: [2] };
    try { const sr = await supa(`/rest/v1/settings?key=eq.saturday_holiday_rule&select=value`); if (sr[0] && sr[0].value) { const o = JSON.parse(sr[0].value); satCfg = { enabled: o.enabled !== false, weeks: Array.isArray(o.weeks) ? o.weeks : [2] }; } } catch (e) {}
    if (satCfg.enabled) for (const ds of days) { const d = new Date(ds + "T12:00:00Z"); if (d.getUTCDay() === 6 && satCfg.weeks.includes(Math.ceil(+ds.slice(8, 10) / 7))) holSet.add(ds); }
    const emps = users.filter((u) => u.role && !["Client", "Admin", "HR & Finance"].includes(u.role) && u.is_active !== false && u.is_active !== 0 && u.is_active !== "false");

    const rowsOut = emps.map((u) => {
      const mine = {}; att.filter((a) => a.user_id === u.id).forEach((a) => { mine[nd(a.date)] = a; });
      const my = reqs.filter((l) => l.employee_name === u.name);
      const otOk = {}, otPend = {};
      my.filter((l) => l.type === "OT").forEach((l) => { const d = nd(l.start_date); if (l.status === "Approved") otOk[d] = (otOk[d] || 0) + reqMins(l); else if (l.status === "Pending") otPend[d] = (otPend[d] || 0) + reqMins(l); });
      const s = { u, full: 0, half: 0, partial: 0, leave: 0, apprLeave: 0, late: 0, reg: 0, otOk: 0, otPend: 0, extra: 0, perm: 0, permMin: 0, absentDates: [] };
      for (const ds of [...days, sunday]) {
        const rec = mine[ds];
        const working = ds !== sunday && !holSet.has(ds);
        if (!working) { if (rec && rec.login_at) s.extra += calc(rec, ds, true).ot; continue; }
        if (rec && rec.login_at) {
          const c = calc(rec, ds);
          if (c.status === "Full") s.full++; else if (c.status === "Half") s.half++; else s.partial++;
          if (c.late > 0) s.late++;
          s.reg += c.reg;
          if (otOk[ds] != null) s.otOk += otOk[ds]; else if (otPend[ds]) s.otPend += otPend[ds];
        } else {
          const al = my.find((l) => l.type === "Leave" && l.status === "Approved" && nd(l.start_date) <= ds && nd(l.end_date || l.start_date) >= ds);
          s.leave++; if (al) s.apprLeave++; else s.absentDates.push(ds.slice(5));
        }
      }
      my.filter((l) => l.type === "Permission" && l.status === "Approved" && nd(l.start_date) >= from && nd(l.start_date) <= to).forEach((l) => { s.perm++; s.permMin += Math.round((Number(l.duration_hours) || 0) * 60); });
      return s;
    });

    const tot = (k) => rowsOut.reduce((t, r) => t + r[k], 0);
    const absent = rowsOut.filter((r) => r.absentDates.length);
    const lates = rowsOut.filter((r) => r.late > 0);
    const top = [...rowsOut].sort((a, b) => b.otOk + b.otPend + b.extra - (a.otOk + a.otPend + a.extra))[0];
    const label = `${from} to ${days[5]}`;
    // Approved leaves / permissions (approved by the Manager) overlapping this week
    const wkEnd = days[5];
    const apprList = reqs
      .filter((l) => (l.type === "Leave" || l.type === "Permission") && l.status === "Approved" && nd(l.end_date || l.start_date) >= from && nd(l.start_date) <= wkEnd)
      .sort((a, b) => nd(a.start_date).localeCompare(nd(b.start_date)));
    const apprHtml = apprList.length
      ? `<p style="font-size:13px;color:#1e40af;margin:10px 0 4px;"><b>Approved leaves and permissions this week:</b></p><table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e5e7eb;margin-bottom:8px;">${apprList.map((l) => `<tr><td style="padding:6px 10px;font-size:12px;border-bottom:1px solid #e5e7eb;"><b>${l.employee_name}</b></td><td style="padding:6px 10px;font-size:12px;border-bottom:1px solid #e5e7eb;">${l.type === "Leave" ? (l.leave_type || "Leave") + ", " + (Number(l.duration_days) || "") + " day(s)" : "Permission, " + (Number(l.duration_hours) || "") + " h" + (l.start_time ? " (" + fmt12(l.start_time) + " to " + fmt12(l.end_time) + ")" : "")}</td><td style="padding:6px 10px;font-size:12px;border-bottom:1px solid #e5e7eb;">${nd(l.start_date)}${nd(l.end_date || l.start_date) !== nd(l.start_date) ? " to " + nd(l.end_date) : ""}</td><td style="padding:6px 10px;font-size:12px;border-bottom:1px solid #e5e7eb;color:#6b7280;">approved by ${l.approved_by || "-"}</td></tr>`).join("")}</table>`
      : `<p style="font-size:13px;color:#6b7280;margin:10px 0;">No approved leaves or permissions this week.</p>`;
    const td = "padding:7px 10px;border-bottom:1px solid #e5e7eb;font-size:12px;text-align:center;";
    const body = rowsOut.map((r, i) => `<tr style="background:${i % 2 ? "#f8fafc" : "#fff"}">
      <td style="${td}text-align:left;font-weight:600;color:#111827;">${r.u.name}</td>
      <td style="${td}color:#166534;font-weight:700;">${r.full}</td><td style="${td}">${r.half}</td><td style="${td}">${r.partial}</td>
      <td style="${td}color:${r.absentDates.length ? "#991b1b" : "#374151"};font-weight:700;">${r.absentDates.length}${r.apprLeave ? ` <span style="color:#1e40af">(+${r.apprLeave} appr.)</span>` : ""}</td>
      <td style="${td}color:${r.late ? "#c2410c" : "#374151"}">${r.late}</td>
      <td style="${td}">${fmtHM(r.reg + r.otOk)}</td><td style="${td}color:#5b21b6">${r.otOk ? fmtHM(r.otOk) : "-"}${r.otPend ? ` <span style="color:#6b7280">(+${fmtHM(r.otPend)} awaiting)</span>` : ""}</td>
      <td style="${td}">${r.extra ? fmtHM(r.extra) : "-"}</td><td style="${td}">${r.perm ? r.perm + " / " + fmtHM(r.permMin) : "-"}</td></tr>`).join("");
    const th = "padding:9px 10px;background:#1f2a44;color:#fff;font-size:11px;text-transform:uppercase;letter-spacing:.04em;";
    const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body style="margin:0;padding:20px 0;background:#f4f6f9;font-family:Arial,Helvetica,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:860px;margin:0 auto;"><tr><td>
<div style="background:#f97316;color:#fff;border-radius:10px 10px 0 0;padding:18px 24px;"><div style="font-size:20px;font-weight:800;">RDS Weekly Attendance Report</div><div style="font-size:12px;opacity:.9;margin-top:3px;">Week: Monday to Saturday, ${label}</div></div>
<div style="background:#fff;padding:18px 24px;border:1px solid #e5e7eb;border-top:none;">
<table cellpadding="0" cellspacing="0" width="100%" style="margin-bottom:14px;"><tr>
<td style="padding:8px 12px;background:#dcfce7;border-radius:8px;font-size:12px;"><b style="font-size:18px;color:#166534;">${tot("full")}</b><br>Full days</td><td width="8"></td>
<td style="padding:8px 12px;background:#fee2e2;border-radius:8px;font-size:12px;"><b style="font-size:18px;color:#991b1b;">${absent.reduce((t, r) => t + r.absentDates.length, 0)}</b><br>Absent (no approval)</td><td width="8"></td>
<td style="padding:8px 12px;background:#ffedd5;border-radius:8px;font-size:12px;"><b style="font-size:18px;color:#c2410c;">${tot("late")}</b><br>Late logins</td><td width="8"></td>
<td style="padding:8px 12px;background:#ede9fe;border-radius:8px;font-size:12px;"><b style="font-size:18px;color:#5b21b6;">${fmtHM(tot("otOk"))}</b><br>OT approved</td></tr></table>
${absent.length ? `<p style="font-size:13px;color:#991b1b;margin:6px 0;"><b>Absent without approval:</b> ${absent.map((r) => `${r.u.name} (${r.absentDates.join(", ")})`).join("; ")}</p>` : ""}
${lates.length ? `<p style="font-size:13px;color:#c2410c;margin:6px 0;"><b>Late logins:</b> ${lates.map((r) => `${r.u.name} (${r.late})`).join(", ")}</p>` : ""}
${apprHtml}
${top && (top.otOk + top.otPend + top.extra) > 0 ? `<p style="font-size:13px;color:#5b21b6;margin:6px 0;"><b>Top OT:</b> ${top.u.name} - ${fmtHM(top.otOk + top.otPend + top.extra)}</p>` : ""}
<table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;margin-top:12px;"><tr>
<th style="${th}text-align:left;">Employee</th><th style="${th}">Full</th><th style="${th}">Half</th><th style="${th}">Partial</th><th style="${th}">Absent</th><th style="${th}">Late</th><th style="${th}">Working</th><th style="${th}">OT</th><th style="${th}">Extra OT</th><th style="${th}">Permission</th></tr>${body}</table>
<p style="font-size:11px;color:#6b7280;margin-top:12px;">Rules: office 9:30 AM to 6:30 PM, lunch 45 min, 15 min grace, OT counts after manager approval, Sunday/holiday login = extra OT. Open the Advanced Attendance page for full details and Excel.</p>
</div><div style="background:#1a3a6b;color:rgba(255,255,255,.6);font-size:11px;padding:12px 24px;border-radius:0 0 10px 10px;">&copy; ${new Date().getFullYear()} RDS TechServ. Automated email - do not reply.</div>
</td></tr></table></body></html>`;

    const rcpts = users.filter((u) => u.email && u.email.trim() && RECIPIENT_NAMES.some((n) => (u.name || "").toLowerCase().includes(n)));
    if (q.dry) return res.status(200).json({ week: label, recipients: rcpts.map((u) => u.name), employees: rowsOut.length, preview: html.length });
    const results = [];
    const seen = new Set();
    for (const u of rcpts) {
      const k = u.email.trim().toLowerCase();
      if (seen.has(k)) continue; seen.add(k);
      const r = await fetch(NOTIFY_URL, {
        method: "POST",
        headers: { apikey: SUPA_KEY, Authorization: `Bearer ${SUPA_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ type: "submission_digest", data: { taskName: "Weekly Attendance Report", projectName: label, completedBy: "RDS TechServ", completedAt: label, recipientEmail: u.email.trim(), subject: `RDS Weekly Attendance Report (Mon-Sat) ${label}`, htmlBody: html } }),
      });
      results.push({ name: u.name, status: r.status });
      await new Promise((x) => setTimeout(x, 1200));
    }
    return res.status(200).json({ week: label, sent: results.length, results });
  } catch (e) {
    console.error("Weekly attendance cron error:", e);
    return res.status(500).json({ error: e.message });
  }
}
