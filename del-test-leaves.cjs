// One-time: delete Leave/Permission requests from the offline database (run on PRINTER)
process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
const BASE = "https://localhost:8443";
(async () => {
  const r = await (await fetch(BASE + "/api/leave_requests")).json();
  const all = Array.isArray(r) ? r : r.data || [];
  const rows = all.filter(x => x.type === "Leave" || x.type === "Permission" || x.type === "OT" || x.type === "Correction");
  console.log("Found", rows.length, "requests to delete");
  for (const x of rows) {
    const d = await fetch(BASE + "/api/leave_requests/" + x.id, { method: "DELETE" });
    console.log("deleted", x.employee_name, x.start_date, d.status);
  }
  console.log("DONE");
})().catch(e => console.log("ERROR", e.message));
