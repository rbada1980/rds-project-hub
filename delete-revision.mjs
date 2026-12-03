// node delete-revision.mjs
// Deletes the stuck Rev 1 on task "EMDS: Level 6 & Roof Slab drawings Revision per new Pours"
import { createClient } from "@supabase/supabase-js";

const sb = createClient(
  "https://xypcbioltukahipkqqzc.supabase.co",
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh5cGNiaW9sdHVrYWhpcGtxcXpjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk0MzEzNjUsImV4cCI6MjA5NTAwNzM2NX0.DG5sv2bpx8j3Mmz0mqIsoDVaCMP2TmWqh-OQUfSZFRw"
);

async function run() {
  // Step 1: Find the task
  const { data: tasks, error: tErr } = await sb
    .from("tasks")
    .select("id,title,status")
    .ilike("title", "%EMDS%Level 6%");

  if (tErr) { console.error("Task fetch error:", tErr.message); return; }

  if (!tasks || tasks.length === 0) {
    console.log("Task not found. Trying to list all revisions instead...");
    const { data: allRevs } = await sb
      .from("task_revisions")
      .select("id,task_id,revision_number,status,created_by,notes")
      .order("created_at", { ascending: false })
      .limit(10);
    console.log("Recent revisions:", JSON.stringify(allRevs, null, 2));
    return;
  }

  console.log("Found tasks:");
  tasks.forEach(t => console.log(`  [${t.id}] "${t.title}" — ${t.status}`));

  // Step 2: Find revisions for these tasks
  const taskIds = tasks.map(t => t.id);
  const { data: revs, error: rErr } = await sb
    .from("task_revisions")
    .select("id,task_id,revision_number,status,created_by,notes")
    .in("task_id", taskIds);

  if (rErr) { console.error("Revision fetch error:", rErr.message); return; }

  if (!revs || revs.length === 0) {
    console.log("\nNo revisions found for these tasks.");
    return;
  }

  console.log(`\nFound ${revs.length} revision(s):`);
  revs.forEach(r => console.log(`  [${r.id}] Task:${r.task_id}  Rev${r.revision_number}  ${r.status}  by ${r.created_by}  — ${(r.notes||"").slice(0,60)}`));

  // Step 3: Delete all of them
  for (const rev of revs) {
    const { error: delErr } = await sb.from("task_revisions").delete().eq("id", rev.id);
    if (delErr) {
      console.error(`\n❌ Could not delete revision ${rev.id}: ${delErr.message}`);
    } else {
      console.log(`\n✅ Deleted Rev ${rev.revision_number} (id=${rev.id})`);
    }
  }

  console.log("\n🎉 Done!");
}

run();
