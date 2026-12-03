// Run from project root: node merge-praveena.mjs
// Merges duplicate users:
//   @praveena k  → @praveena    (delete @praveena k)
//   @lalitha     → @sri lalitha  (delete @lalitha)

import { createClient } from "@supabase/supabase-js";

const SUPA_URL = "https://xypcbioltukahipkqqzc.supabase.co";
const SUPA_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh5cGNiaW9sdHVrYWhpcGtxcXpjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk0MzEzNjUsImV4cCI6MjA5NTAwNzM2NX0.DG5sv2bpx8j3Mmz0mqIsoDVaCMP2TmWqh-OQUfSZFRw";
const sb = createClient(SUPA_URL, SUPA_KEY);

const MERGE_PAIRS = [
  { keepUsername: "praveena",   dupUsername: "praveena k"  },
  { keepUsername: "sri lalitha", dupUsername: "lalitha"    },
];

async function mergeUsers(keepUsername, dupUsername) {
  console.log(`\n${"=".repeat(60)}`);
  console.log(`Merging: @${dupUsername}  →  @${keepUsername}`);
  console.log("=".repeat(60));

  // Fetch both users
  const { data: allUsers, error: uErr } = await sb
    .from("users")
    .select("id,name,username,role,is_active")
    .or(`username.eq.${keepUsername},username.eq.${dupUsername}`);

  if (uErr) { console.error("Error fetching users:", uErr.message); return; }

  const keeper = allUsers.find(u => u.username === keepUsername);
  const dup    = allUsers.find(u => u.username === dupUsername);

  if (!keeper) { console.error(`❌ Keeper @${keepUsername} not found!`); return; }
  if (!dup)    { console.error(`❌ Duplicate @${dupUsername} not found!`); return; }

  console.log(`  KEEP:   id=${keeper.id}  name="${keeper.name}"  @${keeper.username}`);
  console.log(`  DELETE: id=${dup.id}     name="${dup.name}"     @${dup.username}`);

  // Values the dup might appear as in task fields (username or display name)
  const dupVals = [...new Set([dup.username, dup.name].filter(Boolean))];
  // Map dup value → keeper equivalent
  const fieldMap = {
    [dup.username]: keeper.username,
    [dup.name]:     keeper.name,
  };

  // Reassign tasks (assignee, detailer, checker)
  for (const field of ["assignee", "detailer", "checker"]) {
    for (const val of dupVals) {
      const { data: matched } = await sb.from("tasks").select("id").eq(field, val);
      if (matched && matched.length > 0) {
        const keepVal = fieldMap[val] ?? keeper.name;
        const { error: upErr } = await sb.from("tasks").update({ [field]: keepVal }).eq(field, val);
        if (upErr) console.error(`  ❌ tasks.[${field}="${val}"]  Error:`, upErr.message);
        else       console.log(`  ✅ tasks.[${field}] "${val}" → "${keepVal}"  (${matched.length} tasks)`);
      } else {
        console.log(`  — tasks.[${field}] "${val}"  no tasks`);
      }
    }
  }

  // Reassign task_revisions.detailer
  for (const val of dupVals) {
    const { data: revs } = await sb.from("task_revisions").select("id").eq("detailer", val);
    if (revs && revs.length > 0) {
      const keepVal = fieldMap[val] ?? keeper.name;
      const { error: revErr } = await sb.from("task_revisions").update({ detailer: keepVal }).eq("detailer", val);
      if (revErr) console.error(`  ❌ task_revisions.detailer="${val}"  Error:`, revErr.message);
      else        console.log(`  ✅ task_revisions.detailer "${val}" → "${keepVal}"  (${revs.length} rows)`);
    } else {
      console.log(`  — task_revisions.detailer "${val}"  no rows`);
    }
  }

  // Delete duplicate user
  const { error: delErr } = await sb.from("users").delete().eq("id", dup.id);
  if (delErr) {
    console.error(`\n❌ Could not delete @${dup.username}:`, delErr.message);
    console.log("   Delete it manually in Supabase dashboard (Table Editor → users → delete row id=" + dup.id + ")");
  } else {
    console.log(`\n✅ Deleted @${dup.username} (id=${dup.id})`);
  }
}

async function run() {
  for (const { keepUsername, dupUsername } of MERGE_PAIRS) {
    await mergeUsers(keepUsername, dupUsername);
  }
  console.log("\n🎉 All merges complete!");
}

run();
