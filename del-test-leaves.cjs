// One-time: delete ALL Leave/Permission/OT/Correction requests from BOTH the online (Supabase) and offline databases at the same moment,
// so the two-way sync cannot bring them back. Run on PRINTER:  node del-test-leaves.cjs
process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
const fs = require("fs");
const BASE = "https://localhost:8443";
const SUPA = "https://xypcbioltukahipkqqzc.supabase.co/rest/v1/leave_requests";
const src = fs.readFileSync(__dirname + "/src/App.jsx", "utf8");
const KEY = (src.match(/SUPA_KEY\s*=\s*"([^"]+)"/) || [])[1];
if (!KEY) { console.log("ERROR: could not read the online key from src/App.jsx"); process.exit(1); }
const H = { apikey: KEY, Authorization: "Bearer " + KEY };
const ok = x => x.type === "Leave" || x.type === "Permission" || x.type === "OT" || x.type === "Correction";
(async () => {
  const cloud = (await (await fetch(SUPA + "?select=id,type", { headers: H })).json()).filter(ok);
  const lr = await (await fetch(BASE + "/api/leave_requests")).json();
  const local = (Array.isArray(lr) ? lr : lr.data || []).filter(ok);
  console.log("online:", cloud.length, " offline:", local.length);
  await Promise.all([
    ...cloud.map(x => fetch(SUPA + "?id=eq." + x.id, { method: "DELETE", headers: H })),
    ...local.map(x => fetch(BASE + "/api/leave_requests/" + x.id, { method: "DELETE" })),
  ]);
  const c2 = (await (await fetch(SUPA + "?select=id", { headers: H })).json()).length;
  const l2 = await (await fetch(BASE + "/api/leave_requests")).json();
  console.log("left online:", c2, " left offline:", (Array.isArray(l2) ? l2 : l2.data || []).length);
  console.log("DONE");
})().catch(e => console.log("ERROR", e.message));
