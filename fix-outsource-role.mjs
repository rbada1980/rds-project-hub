// node fix-outsource-role.mjs
// Fixes employees whose role contains "Out Source" but has extra text
import { createClient } from "@supabase/supabase-js";

const sb = createClient(
  "https://xypcbioltukahipkqqzc.supabase.co",
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh5cGNiaW9sdHVrYWhpcGtxcXpjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk0MzEzNjUsImV4cCI6MjA5NTAwNzM2NX0.DG5sv2bpx8j3Mmz0mqIsoDVaCMP2TmWqh-OQUfSZFRw"
);

async function run() {
  const { data: users, error } = await sb.from("users").select("id,name,role");
  if (error) { console.error("Fetch error:", error.message); return; }

  const toFix = users.filter(u => u.role && u.role !== "Out Source" && u.role.toLowerCase().includes("out source"));
  if (toFix.length === 0) { console.log("No employees found with incorrect Out Source role."); }

  for (const u of toFix) {
    console.log(`Found: "${u.name}" has role "${u.role}" → fixing to "Out Source"`);
    const { error: upErr } = await sb.from("users").update({ role: "Out Source" }).eq("id", u.id);
    if (upErr) console.error(`❌ Failed: ${upErr.message}`);
    else console.log(`✅ Fixed "${u.name}"`);
  }

  console.log("\nAll done!");
}

run();
