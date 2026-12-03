// node delete-demo-client.mjs
import { createClient } from "@supabase/supabase-js";

const sb = createClient(
  "https://xypcbioltukahipkqqzc.supabase.co",
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh5cGNiaW9sdHVrYWhpcGtxcXpjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk0MzEzNjUsImV4cCI6MjA5NTAwNzM2NX0.DG5sv2bpx8j3Mmz0mqIsoDVaCMP2TmWqh-OQUfSZFRw"
);

async function run() {
  // Find the demo client
  const { data: found, error: fErr } = await sb.from("clients").select("id,name").ilike("name", "demo");
  if (fErr) { console.error("Fetch error:", fErr.message); return; }
  if (!found || found.length === 0) { console.log("No 'demo' client found — already deleted!"); return; }

  console.log("Found:", JSON.stringify(found, null, 2));

  for (const cl of found) {
    const { error } = await sb.from("clients").delete().eq("id", cl.id);
    if (error) console.error(`❌ Delete failed for "${cl.name}" (id=${cl.id}): ${error.message}`);
    else console.log(`✅ Deleted client "${cl.name}" (id=${cl.id})`);
  }
}

run();
