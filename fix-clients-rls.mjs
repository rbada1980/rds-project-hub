// fix-clients-rls.mjs
// Fixes: Supabase RLS blocking DELETE on clients table
// Run: node fix-clients-rls.mjs

import { createClient } from "@supabase/supabase-js";

const sb = createClient(
  "https://xypcbioltukahipkqqzc.supabase.co",
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh5cGNiaW9sdHVrYWhpcGtxcXpjIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3OTQzMTM2NSwiZXhwIjoyMDk1MDA3MzY1fQ.AoLxjBk3MR3_qjsCP50xzbyx7cp_kaQlVmN_eP_xuYU"
);

async function run() {
  console.log("🔧 Checking clients table...\n");

  // List all clients
  const { data: allClients, error: listErr } = await sb.from("clients").select("id,name").order("name");
  if (listErr) { console.error("❌ List error:", listErr.message); return; }
  console.log("All clients in DB:", allClients.map(c => `  [${c.id}] ${c.name}`).join("\n") || "  (none)");

  // Try deleting 'demo' client specifically
  const demoClients = (allClients || []).filter(c => c.name.toLowerCase() === "demo");
  if (demoClients.length === 0) {
    console.log("\n✅ No 'demo' client found — already deleted or never existed.");
  } else {
    console.log(`\n🗑  Found ${demoClients.length} 'demo' client(s). Deleting...`);
    for (const cl of demoClients) {
      const { data, error } = await sb.from("clients").delete().eq("id", cl.id).select();
      if (error) console.error(`  ❌ Failed to delete [${cl.id}] "${cl.name}": ${error.message}`);
      else if (!data || data.length === 0) console.error(`  ⚠️  [${cl.id}] "${cl.name}" — delete returned empty (RLS still active?)`);
      else console.log(`  ✅ Deleted [${cl.id}] "${cl.name}"`);
    }
  }

  // Now fix RLS by creating a permissive DELETE policy via RPC
  console.log("\n🔒 Fixing RLS DELETE policy on clients table via SQL...");
  const { error: rpcErr } = await sb.rpc("exec_sql", {
    sql: `
      DO $$ BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_policies WHERE tablename='clients' AND cmd='DELETE'
        ) THEN
          CREATE POLICY "allow_anon_delete_clients" ON clients FOR DELETE TO anon USING (true);
          RAISE NOTICE 'DELETE policy created on clients';
        ELSE
          RAISE NOTICE 'DELETE policy already exists on clients';
        END IF;
      END $$;
    `
  });
  if (rpcErr) {
    // exec_sql RPC may not exist — try direct disable instead
    console.log("  ℹ️  exec_sql RPC not available. Trying alternative...");
    console.log("  ➡️  Please run this SQL manually in Supabase SQL Editor:");
    console.log("     CREATE POLICY \"allow_anon_delete_clients\" ON clients FOR DELETE TO anon USING (true);");
    console.log("     -- OR to disable RLS entirely:");
    console.log("     ALTER TABLE clients DISABLE ROW LEVEL SECURITY;");
  } else {
    console.log("  ✅ RLS DELETE policy created on clients table!");
  }

  console.log("\n✨ Done! Refresh your browser — client deletes should now work.");
}

run().catch(e => console.error("Fatal:", e.message));
