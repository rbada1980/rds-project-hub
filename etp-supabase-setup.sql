-- Easy Time Pro (biometric punches): run ONCE in the Supabase SQL Editor
CREATE TABLE IF NOT EXISTS bio_punches (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  emp_code    TEXT NOT NULL,
  punch_date  TEXT NOT NULL,          -- 'YYYY-MM-DD' (Indian time, as shown by the machine)
  punch_time  TEXT NOT NULL,          -- 'YYYY-MM-DD HH:MM:SS' (Indian time, kept as text so it never shifts)
  terminal    TEXT,
  UNIQUE (emp_code, punch_time)
);
CREATE INDEX IF NOT EXISTS bio_punches_date_idx ON bio_punches (punch_date);

CREATE TABLE IF NOT EXISTS bio_employees (
  emp_code    TEXT PRIMARY KEY,
  name        TEXT,
  dept        TEXT,
  active      BOOLEAN DEFAULT TRUE,
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bio_daily (
  emp_code    TEXT NOT NULL,
  punch_date  TEXT NOT NULL,          -- 'YYYY-MM-DD'
  first_in    TEXT,                   -- 'HH:MM:SS' first punch of the day
  last_out    TEXT,                   -- 'HH:MM:SS' last punch of the day
  punches     INT DEFAULT 0,
  work_min    INT DEFAULT 0,          -- minutes between first and last punch
  PRIMARY KEY (emp_code, punch_date)
);
CREATE INDEX IF NOT EXISTS bio_daily_date_idx ON bio_daily (punch_date);
ALTER TABLE bio_employees ADD COLUMN IF NOT EXISTS active BOOLEAN DEFAULT TRUE;

ALTER TABLE bio_punches   ENABLE ROW LEVEL SECURITY;
ALTER TABLE bio_employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE bio_daily     ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "bio_daily_read" ON bio_daily;
CREATE POLICY "bio_daily_read" ON bio_daily FOR SELECT USING (true);
DROP POLICY IF EXISTS "bio_punches_read"   ON bio_punches;
DROP POLICY IF EXISTS "bio_employees_read" ON bio_employees;
CREATE POLICY "bio_punches_read"   ON bio_punches   FOR SELECT USING (true);
CREATE POLICY "bio_employees_read" ON bio_employees FOR SELECT USING (true);
-- Writes are done only by the office server with the service key (it bypasses RLS), so no insert policy is added.

-- Real break time per day (run once in the Supabase SQL Editor)
alter table bio_daily add column if not exists break_min int default 0;
