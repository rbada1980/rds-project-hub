-- RDS: auto-close forgotten attendance sessions (ONLINE / Supabase)
-- Run ONCE in Supabase -> SQL Editor. Rule: still open at 11:59 PM IST -> logout = 6:30 PM that day (no OT).

create extension if not exists pg_cron;

create or replace function public.rds_close_forgotten_attendance() returns void
language sql security definer as $$
WITH o AS (
  SELECT id, login_at, COALESCE(total_break_minutes,0) AS brk,
    ((date::date::timestamp + time '18:30') AT TIME ZONE 'Asia/Kolkata') AS e,
    ((date::date::timestamp + time '09:30') AT TIME ZONE 'Asia/Kolkata') AS s
  FROM attendance
  WHERE logout_at IS NULL AND login_at IS NOT NULL
    AND date::date <= (now() AT TIME ZONE 'Asia/Kolkata')::date
), c AS (
  SELECT id, login_at, brk, e, s, GREATEST(login_at, e) AS lo FROM o
), m AS (
  SELECT id, lo, e, s, login_at,
    EXTRACT(EPOCH FROM (lo - login_at))/60 AS span, brk FROM c
), r AS (
  SELECT id, lo,
    CASE WHEN span >= 300 THEN GREATEST(brk,45) ELSE LEAST(brk, span) END AS b,
    GREATEST(0, EXTRACT(EPOCH FROM (LEAST(lo,e) - GREATEST(login_at,s)))/60) AS regspan,
    GREATEST(0, EXTRACT(EPOCH FROM (LEAST(lo,s) - login_at))/60) AS otb
  FROM m
)
UPDATE attendance a
SET logout_at = r.lo,
    total_break_minutes = ROUND(r.b)::int,
    total_work_minutes = FLOOR(GREATEST(0, r.regspan - r.b) + r.otb)::int
FROM r WHERE a.id = r.id;
$$;

-- 11:59 PM IST = 18:29 UTC
select cron.unschedule('rds-attendance-autoclose') where exists (select 1 from cron.job where jobname='rds-attendance-autoclose');
select cron.schedule('rds-attendance-autoclose', '29 18 * * *', $$select public.rds_close_forgotten_attendance();$$);
