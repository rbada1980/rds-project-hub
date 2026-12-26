// /api/admin-db.js - Vercel serverless function (runs on the SERVER only)
// The Supabase service_role key lives ONLY in the Vercel environment variable SUPABASE_SERVICE_KEY.
// It is never sent to the browser. The website calls this function for add / edit / delete of
// users and clients, and this function checks who is asking before it does anything.

const SUPA_URL = process.env.SUPABASE_URL || "https://xypcbioltukahipkqqzc.supabase.co";
const SERVICE  = process.env.SUPABASE_SERVICE_KEY;

const ALLOWED = { users: ["insert", "update", "delete"], clients: ["insert", "update", "delete"] };
const CALLER_ROLES = ["Admin", "Manager", "Team Leader", "HR & Finance"];
const COL = /^[a-z_][a-z0-9_]*$/;

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: { message: "Method not allowed" } });
  if (!SERVICE) return res.status(500).json({ error: { message: "SUPABASE_SERVICE_KEY is not set in Vercel environment variables" } });

  const H = { apikey: SERVICE, Authorization: "Bearer " + SERVICE, "Content-Type": "application/json" };
  const fail = (code, message) => res.status(code).json({ error: { message } });

  try {
    // 1) who is asking? (must be an active staff member with a management role)
    const uid = String(req.headers["x-user-id"] || "");
    const upw = String(req.headers["x-user-pass"] || "");
    if (!uid || !upw) return fail(401, "Not logged in");
    const who = await fetch(`${SUPA_URL}/rest/v1/users?select=id,role,is_active&id=eq.${encodeURIComponent(uid)}&password=eq.${encodeURIComponent(upw)}`, { headers: H }).then(r => r.json());
    const caller = Array.isArray(who) ? who[0] : null;
    if (!caller || caller.is_active === false) return fail(401, "Not logged in");
    if (!CALLER_ROLES.includes(caller.role)) return fail(403, "Not allowed for your role");

    // 2) validate the request
    const { table, action, payload, filters } = req.body || {};
    if (!ALLOWED[table] || !ALLOWED[table].includes(action)) return fail(400, "Not allowed");
    const fl = Array.isArray(filters) ? filters : [];
    for (const f of fl) if (!Array.isArray(f) || f.length !== 2 || !COL.test(String(f[0]))) return fail(400, "Bad filter");
    if ((action === "update" || action === "delete") && fl.length === 0) return fail(400, "A filter is required");
    if ((action === "insert" || action === "update") && (payload === null || typeof payload !== "object")) return fail(400, "Missing data");
    const qs = fl.map(f => `${f[0]}=eq.${encodeURIComponent(String(f[1]))}`).join("&");

    // Only an Admin may create / promote an Admin, or remove an Admin account
    if (table === "users") {
      if (action !== "delete" && payload && payload.role === "Admin" && caller.role !== "Admin") return fail(403, "Only Admin can set the Admin role");
      if (action === "delete" && caller.role !== "Admin") {
        const idf = fl.find(f => f[0] === "id");
        if (idf) {
          const t = await fetch(`${SUPA_URL}/rest/v1/users?select=role&id=eq.${encodeURIComponent(String(idf[1]))}`, { headers: H }).then(r => r.json());
          if (Array.isArray(t) && t[0] && t[0].role === "Admin") return fail(403, "Only Admin can remove an Admin account");
        }
      }
    }

    // 3) run it with the service key
    const url = `${SUPA_URL}/rest/v1/${table}` + (qs ? "?" + qs : "");
    const method = action === "insert" ? "POST" : action === "update" ? "PATCH" : "DELETE";
    const r = await fetch(url, {
      method,
      headers: { ...H, Prefer: "return=representation" },
      body: action === "delete" ? undefined : JSON.stringify(payload),
    });
    const text = await r.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (_) { data = null; }
    if (!r.ok) return fail(r.status, (data && (data.message || data.error)) || "Database error");
    return res.status(200).json({ data: Array.isArray(data) ? data : data ? [data] : [], error: null });
  } catch (e) {
    return fail(500, String((e && e.message) || e).slice(0, 200));
  }
}
