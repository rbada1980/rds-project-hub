// node set-whitecap-dept.mjs
import { createClient } from "@supabase/supabase-js";

const sb = createClient(
  "https://xypcbioltukahipkqqzc.supabase.co",
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh5cGNiaW9sdHVrYWhpcGtxcXpjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk0MzEzNjUsImV4cCI6MjA5NTAwNzM2NX0.DG5sv2bpx8j3Mmz0mqIsoDVaCMP2TmWqh-OQUfSZFRw"
);

async function run() {
  const { data: projects, error } = await sb
    .from("projects")
    .select("id,name,client,dept_type")
    .ilike("client", "white cap");

  if (error) { console.error("Fetch error:", error.message); return; }
  console.log(`Found ${projects.length} White Cap projects:\n`);
  projects.forEach(p => console.log(`  [${p.id}] "${p.name}"  dept_type=${JSON.stringify(p.dept_type||[])}`));

  const toUpdate = projects.filter(p => !(p.dept_type||[]).includes("Rebar"));
  console.log(`\n${toUpdate.length} projects need updating...`);

  for (const p of toUpdate) {
    const newDept = [...new Set([...(p.dept_type||[]), "Rebar"])];
    const { error: upErr } = await sb.from("projects").update({ dept_type: newDept }).eq("id", p.id);
    if (upErr) console.error(`  ❌ "${p.name}": ${upErr.message}`);
    else       console.log(`  ✅ "${p.name}" → dept_type=${JSON.stringify(newDept)}`);
  }

  if (toUpdate.length === 0) console.log("All White Cap projects already have Rebar set.");
  else console.log("\n🎉 Done!");
}

run();
