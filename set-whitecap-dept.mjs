// node set-whitecap-dept.mjs
import { createClient } from "@supabase/supabase-js";

const sb = createClient(
  "https://xypcbioltukahipkqqzc.supabase.co",
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh5cGNiaW9sdHVrYWhpcGtxcXpjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk0MzEzNjUsImV4cCI6MjA5NTAwNzM2NX0.DG5sv2bpx8j3Mmz0mqIsoDVaCMP2TmWqh-OQUfSZFRw"
);

const TARGET_DEPTS = ["Tekla"];
const TARGET_CLIENTS = ["ks&p limited"];

async function run() {
  const { data: projects, error } = await sb
    .from("projects")
    .select("id,name,client,dept_type");

  if (error) { console.error("Fetch error:", error.message); return; }

  const matched = projects.filter(p => TARGET_CLIENTS.includes((p.client||"").toLowerCase()));
  console.log(`Found ${matched.length} projects across target clients:\n`);
  matched.forEach(p => console.log(`  [${p.id}] "${p.client}" — "${p.name}"  dept_type=${JSON.stringify(p.dept_type||[])}`));

  const toUpdate = matched.filter(p => !TARGET_DEPTS.every(d => (p.dept_type||[]).includes(d)));
  console.log(`\n${toUpdate.length} projects need updating...`);

  for (const p of toUpdate) {
    const newDept = [...new Set([...(p.dept_type||[]), ...TARGET_DEPTS])];
    const { error: upErr } = await sb.from("projects").update({ dept_type: newDept }).eq("id", p.id);
    if (upErr) console.error(`  ❌ "${p.client}" / "${p.name}": ${upErr.message}`);
    else       console.log(`  ✅ "${p.client}" / "${p.name}" → dept_type=${JSON.stringify(newDept)}`);
  }

  if (toUpdate.length === 0) console.log("All projects already have Tekla set.");
  else console.log("\n🎉 Done!");
}

run();
