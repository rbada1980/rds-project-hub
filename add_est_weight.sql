-- Run ONCE in Supabase -> SQL Editor so Estimation Weight is stored on tasks
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS est_weight numeric;
