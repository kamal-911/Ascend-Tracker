-- Ascend: open teams. Anyone can create a team, invite people with a link,
-- and be in several teams at once. Run once in the Supabase SQL Editor after 0009. Safe to run again.
--
-- profiles.team_id is now the team you are looking at (your "current team"),
-- and profiles.role is your role in it. public.memberships lists every team you are in.
-- Points, gems, streaks, leagues and shop items stay personal and count in every team.

-- =========================================================================
-- Tables
-- =========================================================================

create table if not exists public.memberships (
  team_id   uuid not null references public.teams(id) on delete cascade,
  user_id   uuid not null references public.profiles(id) on delete cascade,
  role      text not null default 'member' check (role in ('member', 'admin')),
  joined_at timestamptz not null default now(),
  primary key (team_id, user_id)
);
create index if not exists memberships_user on public.memberships (user_id);

-- Everyone already in a team keeps it, with the same role.
insert into public.memberships (team_id, user_id, role, joined_at)
select p.team_id, p.id, p.role, p.created_at from public.profiles p where p.team_id is not null
on conflict do nothing;

alter table public.teams add column if not exists icon  text not null default '' check (char_length(icon) <= 8);
alter table public.teams add column if not exists color text not null default '#4f46e5' check (color ~ '^#[0-9a-fA-F]{6}$');

-- =========================================================================
-- Helpers
-- =========================================================================

-- Teams the caller is in.
create or replace function private.my_teams()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select m.team_id from public.memberships m join public.profiles p on p.id = m.user_id
   where m.user_id = auth.uid() and not p.disabled
$$;

-- Is this person in at least one of the caller's teams (or the caller)?
create or replace function private.shares_team(u uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select u = auth.uid() or exists (
    select 1 from public.memberships a join public.memberships b on b.team_id = a.team_id
     where a.user_id = auth.uid() and b.user_id = u)
$$;

-- Admin of the current team.
create or replace function private.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p join public.memberships m on m.team_id = p.team_id and m.user_id = p.id
                  where p.id = auth.uid() and m.role = 'admin' and not p.disabled)
$$;

create or replace function private.team_members(t uuid)
returns setof uuid language sql stable security definer set search_path = '' as $$
  select p.id from public.memberships m join public.profiles p on p.id = m.user_id
   where m.team_id = t and not p.disabled and p.onboarded
$$;

-- Make a team the caller's current one (role follows).
create or replace function private.set_current(uid uuid, t uuid)
returns void language sql security definer set search_path = '' as $$
  update public.profiles p
     set team_id = t,
         role = coalesce((select m.role from public.memberships m where m.team_id = t and m.user_id = uid), 'member')
   where p.id = uid
$$;

-- Medals, levels and the like go to every team you are in. Gifts stay in the current team.
create or replace function private.post_activity(uid uuid, k text, r text, t integer)
returns void language plpgsql security definer set search_path = '' as $$
declare tm uuid;
begin
  select team_id into tm from public.profiles where id = uid;
  if tm is null then return; end if;
  if k in ('medal', 'level') and exists (
       select 1 from public.activity a
        where a.user_id = uid and a.kind = k and a.ref is not distinct from r and a.tier is not distinct from t) then
    return;
  end if;
  if k = 'gift' then
    insert into public.activity (team_id, user_id, kind, ref, tier) values (tm, uid, k, r, t);
  else
    insert into public.activity (team_id, user_id, kind, ref, tier)
    select m.team_id, uid, k, r, t from public.memberships m where m.user_id = uid;
  end if;
end;
$$;

-- =========================================================================
-- Teams: create, join, switch, leave, manage
-- =========================================================================

drop function if exists public.create_team(text);
create or replace function public.create_team(p_name text, p_icon text default '', p_color text default '#4f46e5')
returns public.teams language plpgsql security definer set search_path = '' as $$
declare t public.teams; first_team boolean; uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Not signed in'; end if;
  if (select disabled from public.profiles where id = uid) then raise exception 'Account disabled'; end if;
  if char_length(trim(coalesce(p_name, ''))) < 2 then raise exception 'Give your team a name'; end if;
  if (select count(*) from public.memberships where user_id = uid) >= 10 then
    raise exception 'You can be in up to 10 teams';
  end if;
  if (select count(*) from public.teams where created_by = uid and created_at > now() - interval '1 day') >= 3 then
    raise exception 'You can create up to 3 teams a day';
  end if;
  first_team := not exists (select 1 from public.teams);
  insert into public.teams (name, created_by, icon, color)
  values (trim(p_name), uid, coalesce(p_icon, ''), coalesce(p_color, '#4f46e5')) returning * into t;
  insert into public.memberships (team_id, user_id, role) values (t.id, uid, 'admin');
  if first_team then update public.profiles set is_platform_admin = true where id = uid; end if;
  perform private.set_current(uid, t.id);
  return t;
end;
$$;

-- What an invite link shows before you join.
create or replace function public.team_preview(p_code text)
returns table (id uuid, name text, icon text, color text, members integer, already boolean)
language sql stable security definer set search_path = '' as $$
  select t.id, t.name, t.icon, t.color,
         (select count(*) from private.team_members(t.id))::integer,
         exists (select 1 from public.memberships m where m.team_id = t.id and m.user_id = auth.uid())
    from public.teams t where t.invite_code = lower(trim(p_code)) and auth.uid() is not null
$$;

drop function if exists public.join_team(text);
create or replace function public.join_team(p_code text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare t uuid; uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Not signed in'; end if;
  if (select disabled from public.profiles where id = uid) then raise exception 'Account disabled'; end if;
  select id into t from public.teams where invite_code = lower(trim(p_code));
  if t is null then raise exception 'Invalid invite code'; end if;
  if not exists (select 1 from public.memberships where team_id = t and user_id = uid) then
    if (select count(*) from public.memberships where user_id = uid) >= 10 then
      raise exception 'You can be in up to 10 teams';
    end if;
    insert into public.memberships (team_id, user_id, role) values (t, uid, 'member');
  end if;
  perform private.set_current(uid, t);
  return t;
end;
$$;

create or replace function public.switch_team(p_team uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.memberships where team_id = p_team and user_id = auth.uid()) then
    raise exception 'You are not in that team';
  end if;
  perform private.set_current(auth.uid(), p_team);
end;
$$;

-- Your teams, for the switcher.
create or replace function public.my_teams()
returns table (id uuid, name text, icon text, color text, role text, members integer, is_current boolean)
language sql stable security definer set search_path = '' as $$
  select t.id, t.name, t.icon, t.color, m.role,
         (select count(*) from private.team_members(t.id))::integer,
         t.id = (select team_id from public.profiles where id = auth.uid())
    from public.memberships m join public.teams t on t.id = m.team_id
   where m.user_id = auth.uid()
   order by m.joined_at
$$;

-- People in the current team.
create or replace function public.team_people()
returns table (id uuid, username text, display_name text, avatar_url text, accent text, show_frame boolean,
               role text, onboarded boolean, joined_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.id, p.username, p.display_name, p.avatar_url, p.accent, p.show_frame, m.role, p.onboarded, m.joined_at
    from public.memberships m join public.profiles p on p.id = m.user_id
   where m.team_id = private.my_team() and not p.disabled
   order by (m.role = 'admin') desc, coalesce(p.display_name, p.username)
$$;

-- Take someone out of a team. Moves their current team, and keeps at least one admin.
create or replace function private.drop_member(t uuid, u uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare nxt uuid;
begin
  delete from public.memberships where team_id = t and user_id = u;
  if not exists (select 1 from public.memberships where team_id = t and role = 'admin') then
    update public.memberships set role = 'admin'
     where (team_id, user_id) = (select team_id, user_id from public.memberships where team_id = t order by joined_at limit 1);
    update public.profiles p set role = 'admin'
     where p.team_id = t and exists (select 1 from public.memberships m where m.team_id = t and m.user_id = p.id and m.role = 'admin');
  end if;
  if (select team_id from public.profiles where id = u) = t then
    select team_id into nxt from public.memberships where user_id = u order by joined_at limit 1;
    perform private.set_current(u, nxt);
  end if;
end;
$$;

create or replace function public.leave_team(p_team uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.memberships where team_id = p_team and user_id = auth.uid()) then
    raise exception 'You are not in that team';
  end if;
  perform private.drop_member(p_team, auth.uid());
end;
$$;

create or replace function public.admin_remove_member(p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare t uuid := private.my_team();
begin
  if not private.is_admin() then raise exception 'Admins only'; end if;
  if p_user = auth.uid() then raise exception 'Use Leave team instead'; end if;
  if not exists (select 1 from public.memberships where team_id = t and user_id = p_user) then
    raise exception 'Not in this team';
  end if;
  perform private.drop_member(t, p_user);
end;
$$;

create or replace function public.admin_set_member_role(p_user uuid, p_role text)
returns void language plpgsql security definer set search_path = '' as $$
declare t uuid := private.my_team();
begin
  if not private.is_admin() then raise exception 'Admins only'; end if;
  if p_role not in ('member', 'admin') then raise exception 'Unknown role'; end if;
  if p_user = auth.uid() then raise exception 'You cannot change your own role'; end if;
  update public.memberships set role = p_role where team_id = t and user_id = p_user;
  if not found then raise exception 'Not in this team'; end if;
  update public.profiles set role = p_role where id = p_user and team_id = t;
end;
$$;

create or replace function public.admin_update_team(p_name text, p_icon text, p_color text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Admins only'; end if;
  if char_length(trim(coalesce(p_name, ''))) < 2 then raise exception 'Give your team a name'; end if;
  update public.teams set name = trim(p_name), icon = coalesce(p_icon, ''), color = coalesce(p_color, color)
   where id = private.my_team();
end;
$$;

-- Disabling an account blocks it everywhere, so only the platform admin can do it now.
-- Team admins remove people from their team instead.
create or replace function public.admin_set_disabled(p_user uuid, p_disabled boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce((select is_platform_admin from public.profiles where id = auth.uid()), false) then
    raise exception 'Only the platform admin can disable accounts';
  end if;
  if p_user = auth.uid() then raise exception 'You cannot disable yourself'; end if;
  update public.profiles set disabled = p_disabled where id = p_user;
end;
$$;

-- =========================================================================
-- Things that listed "everyone in my team" from profiles.team_id
-- =========================================================================

create or replace function public.leaderboard(p_from date, p_to date)
returns table (user_id uuid, username text, display_name text, avatar_url text, prayer integer, deep_work integer,
               sleep integer, gym integer, diet integer, weight integer, perfect_days integer, total integer, xp integer,
               accent text, show_frame boolean, custom_title_key text, custom_title_tier integer)
language sql stable security definer set search_path = '' as $$
  select p.id, p.username, p.display_name, p.avatar_url,
         coalesce(sum(ds.prayer_pts), 0)::int, coalesce(sum(ds.deep_work_pts), 0)::int,
         coalesce(sum(ds.sleep_pts), 0)::int, coalesce(sum(ds.gym_pts), 0)::int,
         coalesce(sum(ds.diet_pts), 0)::int, coalesce(sum(ds.weight_pts), 0)::int,
         coalesce(count(*) filter (where ds.perfect), 0)::int,
         coalesce(sum(ds.total), 0)::int,
         private.xp(p.id),
         p.accent, p.show_frame, p.custom_title_key,
         (select m.tier from public.medals m where m.user_id = p.id and m.key = p.custom_title_key)
    from public.profiles p
    left join public.daily_scores ds
      on ds.user_id = p.id and ds.day between p_from and p_to
   where p.id in (select private.team_members(private.my_team()))
   group by p.id
   order by 12 desc, p.username
$$;

create or replace function public.league_board()
returns table (user_id uuid, username text, display_name text, avatar_url text, accent text, show_frame boolean, league text, week_pts integer)
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  t uuid := private.my_team();
  my_league text;
  r record;
begin
  if t is null then raise exception 'Not in a team'; end if;
  for r in select m as id from private.team_members(t) m loop
    perform private.ensure_league(r.id);
  end loop;
  perform private.settle_leagues(t);
  select lm.league into my_league from public.league_members lm where lm.user_id = uid;
  return query
    select p.id, p.username, p.display_name, p.avatar_url, p.accent, p.show_frame, lm.league,
           private.week_habit_pts(p.id, private.week_start(private.user_day(p.id)))
      from public.profiles p join public.league_members lm on lm.user_id = p.id
     where p.id in (select private.team_members(t)) and lm.league = my_league
     order by 8 desc, p.username;
end;
$$;

create or replace function public.gift_targets(p_key text)
returns table (id uuid, username text, display_name text, avatar_url text, accent text, show_frame boolean, owns boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, p.username, p.display_name, p.avatar_url, p.accent, p.show_frame,
         exists (select 1 from public.user_items u where u.user_id = p.id and u.item_key = p_key)
    from public.profiles p
   where p.id in (select private.team_members(private.my_team())) and p.id <> auth.uid()
   order by coalesce(p.display_name, p.username)
$$;

create or replace function public.gift_item(p_key text, p_to uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); nm text;
begin
  if private.my_team() is null then raise exception 'Not in a team'; end if;
  if p_to = uid then raise exception 'Buy it for yourself instead'; end if;
  if p_to not in (select private.team_members(private.my_team())) then
    raise exception 'Not in your team';
  end if;
  perform pg_advisory_xact_lock(hashtext('gems:' || uid::text));
  if not exists (select 1 from private.for_sale(uid) f where f.key = p_key) then raise exception 'Not for sale'; end if;
  if exists (select 1 from public.user_items where user_id = p_to and item_key = p_key) then raise exception 'They already own this'; end if;
  perform private.spend_gems(uid, private.item_price(uid, p_key), 'gift:' || gen_random_uuid());
  perform private.grant_item(p_to, p_key, 'gift');
  select name into nm from public.shop_items where key = p_key;
  perform private.notify(p_to, 'gift', jsonb_build_object('from', private.who(uid), 'item', nm, 'key', p_key));
  perform private.post_activity(uid, 'gift',
    nm || '|' || (select coalesce(display_name, username) from public.profiles where id = p_to), null);
end;
$$;

-- Looks of everyone you share a team with.
create or replace function public.team_looks()
returns table (user_id uuid, looks jsonb)
language sql stable security definer set search_path = '' as $$
  select p.id, coalesce((select jsonb_object_agg(e.key, i.style)
                           from jsonb_each_text(p.equipped) e join public.shop_items i on i.key = e.value), '{}'::jsonb)
    from public.profiles p
   where p.equipped <> '{}'::jsonb
     and p.id in (select m.user_id from public.memberships m where m.team_id in (select private.my_teams()))
$$;

-- Your gym can belong to any of your teams.
create or replace function public.gym_check_in(p_lat double precision, p_lng double precision)
returns integer language plpgsql security definer set search_path = '' as $$
declare g public.gyms; dist double precision; d date;
begin
  if private.my_team() is null then raise exception 'Not in a team'; end if;
  select gy.* into g from public.gyms gy
    join public.settings st on st.gym_id = gy.id
   where st.user_id = auth.uid();
  if g.id is null then raise exception 'Pick your gym in Settings first'; end if;
  if not g.approved then raise exception 'Your gym is waiting for admin approval'; end if;
  if g.team_id not in (select private.my_teams()) then raise exception 'Gym is not in your team'; end if;
  -- Haversine distance in metres.
  dist := 2 * 6371000 * asin(sqrt(
            power(sin(radians(p_lat - g.lat) / 2), 2) +
            cos(radians(g.lat)) * cos(radians(p_lat)) * power(sin(radians(p_lng - g.lng) / 2), 2)));
  if dist > g.radius_m then
    raise exception 'You are % m from your gym. Check-in works within % m.', round(dist), g.radius_m;
  end if;
  d := public.current_day();
  insert into public.gym_checkins (user_id, day, gym_id, distance_m)
  values (auth.uid(), d, g.id, round(dist)) on conflict do nothing;
  return round(dist)::integer;
end;
$$;

-- Wrapped: same as 0009, but "rank in your team" counts the current team's members.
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
     where p.id in (select private.team_members(team)) group by p.id),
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

-- =========================================================================
-- Row level security: see people you share any team with; team things follow the current team.
-- =========================================================================

alter table public.memberships enable row level security;
drop policy if exists member_read on public.memberships;
create policy member_read on public.memberships for select using (team_id in (select private.my_teams()));
grant select on public.memberships to authenticated;

drop policy if exists team_read on public.teams;
create policy team_read on public.teams for select using (id in (select private.my_teams()));

drop policy if exists profile_read on public.profiles;
create policy profile_read on public.profiles for select using (private.shares_team(id));

drop policy if exists gym_read on public.gyms;
create policy gym_read on public.gyms for select using (team_id in (select private.my_teams()));

drop policy if exists score_read on public.daily_scores;
create policy score_read on public.daily_scores for select using (private.shares_team(user_id));

drop policy if exists medal_read on public.medals;
create policy medal_read on public.medals for select using (private.shares_team(user_id));

drop policy if exists "team league" on public.league_members;
create policy "team league" on public.league_members for select using (private.shares_team(user_id));

drop policy if exists "team league weeks" on public.league_weeks;
create policy "team league weeks" on public.league_weeks for select using (private.shares_team(user_id));

drop policy if exists "team items" on public.user_items;
create policy "team items" on public.user_items for select using (private.shares_team(user_id));

-- =========================================================================
-- Grants
-- =========================================================================

revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.my_team(), private.is_admin(), private.can_edit_day(date),
  private.user_tz(uuid), private.day_key(timestamptz, text),
  private.my_teams(), private.shares_team(uuid) to authenticated;

revoke execute on function public.create_team(text, text, text), public.team_preview(text), public.join_team(text),
  public.switch_team(uuid), public.my_teams(), public.team_people(), public.leave_team(uuid),
  public.admin_remove_member(uuid), public.admin_set_member_role(uuid, text), public.admin_update_team(text, text, text)
  from public, anon;
grant execute on function public.create_team(text, text, text), public.team_preview(text), public.join_team(text),
  public.switch_team(uuid), public.my_teams(), public.team_people(), public.leave_team(uuid),
  public.admin_remove_member(uuid), public.admin_set_member_role(uuid, text), public.admin_update_team(text, text, text)
  to authenticated;
