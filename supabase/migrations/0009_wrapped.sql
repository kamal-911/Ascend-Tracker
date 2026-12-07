-- Ascend Phase 6, part 4: Wrapped (year, 31 Dec to 15 Jan) and monthly Wrapped (first week of each month).
-- Run once in the Supabase SQL Editor after 0008. Safe to run again.

-- Everything Wrapped shows for one person and one period, as JSON.
-- Weight is included only because this is always the caller's own data.
create or replace function private.wrapped_for(uid uuid, p_period text, p_start date)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  tz text := private.user_tz(uid);
  today date := private.user_day(uid);
  joined date;
  team uuid;
  f date; t date;          -- the period
  a date; b date;          -- the part of it the person could have lived (joined .. yesterday or today)
  res jsonb;
  ranks text[] := array['bronze', 'silver', 'gold', 'platinum', 'diamond'];
begin
  select private.day_key(p.created_at, tz), p.team_id into joined, team from public.profiles p where p.id = uid;
  if p_period not in ('year', 'month') then raise exception 'Unknown period'; end if;
  f := case p_period when 'year' then date_trunc('year', p_start)::date else date_trunc('month', p_start)::date end;
  t := case p_period when 'year' then (f + interval '1 year' - interval '1 day')::date else (f + interval '1 month' - interval '1 day')::date end;
  if f > today then raise exception 'That period has not started yet'; end if;
  a := greatest(f, coalesce(joined, f));
  b := least(t, today);

  with
  sc as (select * from public.daily_scores where user_id = uid and day between f and t),
  pr as (select * from public.prayer_logs where user_id = uid and day between f and t),
  dw as (select day, sum(minutes)::int as m, count(*)::int as n from public.deep_work_sessions
          where user_id = uid and day between f and t and (source = 'manual' or ended_at is not null) group by day),
  fl as (select * from public.day_flags where user_id = uid and day between f and t),
  -- Longest run per category: consecutive days with no 'miss' (rest days and pauses keep it alive), counting met days.
  runs as (
    select c.category, x.day, x.v,
           x.day - (row_number() over (partition by c.category order by x.day))::int as grp
      from (values ('salah'), ('deep_work'), ('sleep'), ('gym'), ('diet'), ('perfect')) c(category)
      cross join lateral (
        select fl.day, case c.category when 'salah' then fl.salah when 'deep_work' then fl.deep_work when 'sleep' then fl.sleep
                                        when 'gym' then fl.gym when 'diet' then fl.diet else fl.perfect end as v
          from fl) x
     where x.v <> 'miss'),
  best_run as (
    select category, count(*) filter (where v = 'met')::int as len from runs group by category, grp
     order by 2 desc, array_position(array['salah', 'deep_work', 'gym', 'sleep', 'diet', 'perfect'], category) limit 1),
  board as (
    select p.id, coalesce(sum(ds.total), 0) as pts
      from public.profiles p left join public.daily_scores ds on ds.user_id = p.id and ds.day between f and t
     where p.team_id = team and not p.disabled and p.onboarded group by p.id),
  wl as (select day, kg from public.weight_logs where user_id = uid and day between f and t),
  lg as (select league from public.league_weeks where user_id = uid and week_start between f - 6 and t
         union all
         select league from public.league_members where user_id = uid and b >= today - 7)
  select jsonb_build_object(
    'period', p_period, 'from', f, 'to', t,
    'days', greatest(b - a + 1, 0),
    'active_days', (select count(*) from sc where total > 0),
    'points', (select coalesce(sum(total), 0) from sc),
    'perfect_days', (select count(*) from sc where perfect),
    'xp', private.xp(uid),
    'rank', (select r from (select id, rank() over (order by pts desc) r from board) z where z.id = uid),
    'of', (select count(*) from board),
    'prayers', jsonb_build_object(
      'on_time', (select count(*) from pr where status = 'on_time'),
      'jamaat', (select count(*) from pr where status = 'jamaat'),
      'late', (select count(*) from pr where status = 'late'),
      'missed', (select count(*) from pr where status = 'missed'),
      'fajr_on_time', (select count(*) from pr where prayer = 'fajr' and status in ('on_time', 'jamaat')),
      'men', coalesce((select gender = 'male' from public.profiles where id = uid), false)),
    'deep', jsonb_build_object(
      'minutes', (select coalesce(sum(m), 0) from dw),
      'sessions', (select coalesce(sum(n), 0) from dw),
      'best_day', (select day from dw order by m desc, day limit 1),
      'best_minutes', (select coalesce(max(m), 0) from dw)),
    'sleep', jsonb_build_object(
      'on_time_days', (select count(*) from fl where sleep = 'met'),
      'logged_days', (select count(*) from public.sleep_logs where user_id = uid and day between f and t)),
    'gym', jsonb_build_object(
      'visits', (select count(*) from public.gym_checkins where user_id = uid and day between f and t),
      'possible', (select count(*) from generate_series(a, b, interval '1 day') g where extract(dow from g) <> 0)),
    'diet', jsonb_build_object('on_goal_days', (select count(*) from fl where diet = 'met')),
    'streak', coalesce((select jsonb_build_object('category', category, 'best', len) from best_run),
                       jsonb_build_object('category', 'salah', 'best', 0)),
    'comebacks', (select count(*) from public.comebacks where user_id = uid and day between f and t),
    'best', case p_period
      when 'year' then (select jsonb_build_object('start', m, 'points', s) from
                         (select date_trunc('month', day)::date m, sum(total) s from sc group by 1 order by 2 desc, 1 limit 1) x)
      else (select jsonb_build_object('start', w, 'points', s) from
             (select (day - (extract(isodow from day)::int - 1)) w, sum(total) s from sc group by 1 order by 2 desc, 1 limit 1) x)
      end,
    'medals', coalesce((select jsonb_agg(jsonb_build_object('key', key, 'tier', tier) order by tier desc, earned_at)
                          from public.medals where user_id = uid
                           and (private.day_key(earned_at, tz) between f and t or private.day_key(upgraded_at, tz) between f and t)), '[]'::jsonb),
    'league_peak', (select league from lg order by array_position(ranks, league) desc limit 1),
    'gems', (select coalesce(sum(amount), 0) from public.gem_ledger
              where user_id = uid and amount > 0 and private.day_key(created_at, tz) between f and t)
          + (select coalesce(sum(greatest(total - bonus_pts, 0) / 10), 0) from sc
              where day >= coalesce((select value::date from public.app_config where key = 'gems_since'), 'infinity'::date)),
    'weight', (select case when count(*) >= 2 then jsonb_build_object(
                  'start', (select kg from wl order by day limit 1), 'end', (select kg from wl order by day desc limit 1),
                  'goal', (select goal from public.settings where user_id = uid)) end from wl)
  ) into res;
  return res;
end;
$$;

-- p_start null = the most recent finished period (last year, or last month).
create or replace function public.wrapped(p_period text, p_start date default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  today date;
begin
  if uid is null or private.my_team() is null then raise exception 'Not in a team'; end if;
  today := private.user_day(uid);
  if p_start is null then
    p_start := case p_period when 'year' then make_date(extract(year from today - 15)::int, 1, 1)
                             else (date_trunc('month', today) - interval '1 month')::date end;
  end if;
  return private.wrapped_for(uid, p_period, p_start);
end;
$$;

revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.my_team(), private.is_admin(), private.can_edit_day(date),
  private.user_tz(uuid), private.day_key(timestamptz, text) to authenticated;
revoke execute on function public.wrapped(text, date) from public, anon;
grant execute on function public.wrapped(text, date) to authenticated;
