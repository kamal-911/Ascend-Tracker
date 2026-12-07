-- Ascend Phase 6, part 3: the shop.
-- Items are rows in shop_items, so admins can add more without code.
-- Run once in the Supabase SQL Editor after 0007. Safe to run again.

-- =========================================================================
-- Tables
-- =========================================================================

create table if not exists public.shop_items (
  key        text primary key check (key ~ '^[a-z0-9_]{2,48}$'),
  team_id    uuid references public.teams(id) on delete cascade,   -- null = in every team's shop
  category   text not null check (category in ('frame', 'name', 'banner', 'badge', 'title', 'flame', 'theme', 'effect')),
  name       text not null check (length(name) between 1 and 40),
  rarity     text not null check (rarity in ('common', 'uncommon', 'rare', 'epic', 'legendary')),
  price      integer not null check (price between 0 and 100000),
  style      jsonb not null default '{}'::jsonb,
  buyable    boolean not null default true,     -- false = only from sets or chests
  ends_at    date,                              -- limited: last day it is sold
  active     boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.shop_items enable row level security;
drop policy if exists "see items" on public.shop_items;
create policy "see items" on public.shop_items for select
  using (team_id is null or team_id = private.my_team());

-- Own every item in a set, get reward_key free.
create table if not exists public.shop_sets (
  key        text primary key,
  name       text not null,
  reward_key text not null references public.shop_items(key) on delete cascade,
  items      text[] not null
);
alter table public.shop_sets enable row level security;
drop policy if exists "see sets" on public.shop_sets;
create policy "see sets" on public.shop_sets for select using (true);

alter table public.user_items drop constraint if exists user_items_source_check;
alter table public.user_items add constraint user_items_source_check
  check (source in ('chest', 'shop', 'admin', 'mystery', 'gift', 'set'));

-- What each person wears: {"frame": "frame_ocean", "badge": "badge_fire", ...}. Changed only through equip_item.
alter table public.profiles add column if not exists equipped jsonb not null default '{}'::jsonb;

alter table public.activity drop constraint if exists activity_kind_check;
alter table public.activity add constraint activity_kind_check
  check (kind in ('medal', 'level', 'season', 'challenge', 'rival', 'league', 'chest', 'gift', 'set'));

-- =========================================================================
-- Starting library
-- =========================================================================

insert into public.shop_items (key, category, name, rarity, price, style, buyable, ends_at, created_at) values
  ('frame_slate', 'frame', 'Slate', 'common', 80, '{"c":["#64748b","#cbd5e1"],"anim":"none"}'::jsonb, true, null, '2026-01-01'),
  ('frame_mint', 'frame', 'Mint', 'common', 80, '{"c":["#34d399","#a7f3d0"],"anim":"none"}'::jsonb, true, null, '2026-01-01'),
  ('frame_coral', 'frame', 'Coral', 'common', 80, '{"c":["#fb7185","#fdba74"],"anim":"none"}'::jsonb, true, null, '2026-01-01'),
  ('frame_ocean', 'frame', 'Ocean', 'uncommon', 150, '{"c":["#0ea5e9","#22d3ee","#1e3a8a"],"anim":"none"}'::jsonb, true, null, '2026-01-01'),
  ('frame_forest', 'frame', 'Forest', 'uncommon', 150, '{"c":["#166534","#4ade80","#14532d"],"anim":"none"}'::jsonb, true, null, '2026-01-01'),
  ('frame_sunset', 'frame', 'Sunset', 'uncommon', 150, '{"c":["#f97316","#f43f5e","#a855f7"],"anim":"none"}'::jsonb, true, null, '2026-01-01'),
  ('frame_ice', 'frame', 'Ice', 'rare', 300, '{"c":["#e0f2fe","#7dd3fc","#ffffff"],"anim":"pulse"}'::jsonb, true, null, '2026-01-01'),
  ('frame_ember', 'frame', 'Ember', 'rare', 300, '{"c":["#dc2626","#f59e0b","#7f1d1d"],"anim":"pulse"}'::jsonb, true, null, '2026-01-01'),
  ('frame_royal', 'frame', 'Royal', 'rare', 300, '{"c":["#4c1d95","#f5c542","#7c3aed"],"anim":"none"}'::jsonb, true, null, '2026-01-01'),
  ('frame_neon', 'frame', 'Neon', 'epic', 600, '{"c":["#22d3ee","#a855f7","#f472b6"],"anim":"spin"}'::jsonb, true, null, '2026-01-01'),
  ('frame_toxic', 'frame', 'Toxic', 'epic', 600, '{"c":["#a3e635","#14532d","#bef264"],"anim":"spin"}'::jsonb, true, null, '2026-01-01'),
  ('frame_galaxy', 'frame', 'Galaxy', 'epic', 600, '{"c":["#1e1b4b","#8b5cf6","#ec4899","#0ea5e9"],"anim":"spin"}'::jsonb, true, null, '2026-01-01'),
  ('frame_solar', 'frame', 'Solar Flare', 'legendary', 1500, '{"c":["#fde047","#f97316","#fff7ed","#ef4444"],"anim":"spin"}'::jsonb, true, null, '2026-01-01'),
  ('frame_diamond', 'frame', 'Diamond', 'legendary', 1500, '{"c":["#ffffff","#a5f3fc","#c4b5fd","#e0f2fe"],"anim":"spin"}'::jsonb, true, null, '2026-01-01'),
  ('name_sky', 'name', 'Sky', 'common', 80, '{"c":["#7dd3fc","#38bdf8"],"anim":"none"}'::jsonb, true, null, '2026-01-01'),
  ('name_rose', 'name', 'Rose', 'common', 80, '{"c":["#fda4af","#fb7185"],"anim":"none"}'::jsonb, true, null, '2026-01-01'),
  ('name_lime', 'name', 'Lime', 'common', 80, '{"c":["#bef264","#84cc16"],"anim":"none"}'::jsonb, true, null, '2026-01-01'),
  ('name_peach', 'name', 'Peach', 'uncommon', 150, '{"c":["#fed7aa","#fb923c","#f472b6"],"anim":"none"}'::jsonb, true, null, '2026-01-01'),
  ('name_lagoon', 'name', 'Lagoon', 'uncommon', 150, '{"c":["#5eead4","#3b82f6"],"anim":"none"}'::jsonb, true, null, '2026-01-01'),
  ('name_lava', 'name', 'Lava', 'rare', 300, '{"c":["#fbbf24","#ef4444","#fbbf24"],"anim":"shimmer"}'::jsonb, true, null, '2026-01-01'),
  ('name_frost', 'name', 'Frost', 'rare', 300, '{"c":["#ffffff","#93c5fd","#ffffff"],"anim":"shimmer"}'::jsonb, true, null, '2026-01-01'),
  ('name_rainbow', 'name', 'Rainbow', 'epic', 600, '{"c":["#f43f5e","#f59e0b","#84cc16","#06b6d4","#8b5cf6","#f43f5e"],"anim":"shimmer"}'::jsonb, true, null, '2026-01-01'),
  ('name_aurora', 'name', 'Aurora', 'epic', 600, '{"c":["#34d399","#22d3ee","#a78bfa","#34d399"],"anim":"shimmer"}'::jsonb, true, null, '2026-01-01'),
  ('name_gold', 'name', 'Pure Gold', 'legendary', 1500, '{"c":["#fef3c7","#f59e0b","#fffbeb","#d97706","#fef3c7"],"anim":"shimmer"}'::jsonb, true, null, '2026-01-01'),
  ('banner_dusk', 'banner', 'Dusk', 'common', 80, '{"c":["#1e1b4b","#4c1d95"],"pattern":"none"}'::jsonb, true, null, '2026-01-01'),
  ('banner_teal', 'banner', 'Teal', 'common', 80, '{"c":["#134e4a","#0f766e"],"pattern":"none"}'::jsonb, true, null, '2026-01-01'),
  ('banner_dots', 'banner', 'Dotted', 'common', 80, '{"c":["#27272a","#3f3f46"],"pattern":"dots"}'::jsonb, true, null, '2026-01-01'),
  ('banner_grid', 'banner', 'Blueprint', 'uncommon', 150, '{"c":["#1e3a8a","#1d4ed8"],"pattern":"grid"}'::jsonb, true, null, '2026-01-01'),
  ('banner_waves', 'banner', 'Tide', 'uncommon', 150, '{"c":["#0c4a6e","#0891b2"],"pattern":"waves"}'::jsonb, true, null, '2026-01-01'),
  ('banner_night', 'banner', 'Night Sky', 'rare', 300, '{"c":["#020617","#1e1b4b","#312e81"],"pattern":"stars"}'::jsonb, true, null, '2026-01-01'),
  ('banner_desert', 'banner', 'Desert', 'rare', 300, '{"c":["#78350f","#d97706","#fde68a"],"pattern":"waves"}'::jsonb, true, null, '2026-01-01'),
  ('banner_northern', 'banner', 'Northern Lights', 'epic', 600, '{"c":["#052e16","#10b981","#6366f1","#1e1b4b"],"pattern":"aurora"}'::jsonb, true, null, '2026-01-01'),
  ('banner_nebula', 'banner', 'Nebula', 'epic', 600, '{"c":["#4a044e","#be185d","#1e1b4b"],"pattern":"stars"}'::jsonb, true, null, '2026-01-01'),
  ('banner_kaaba', 'banner', 'Haram Night', 'legendary', 1500, '{"c":["#0a0a0a","#1c1917","#a16207"],"pattern":"stars"}'::jsonb, true, null, '2026-01-01'),
  ('badge_fire', 'badge', 'On Fire', 'common', 80, '{"emoji":"🔥"}'::jsonb, true, null, '2026-01-01'),
  ('badge_bolt', 'badge', 'Bolt', 'common', 80, '{"emoji":"⚡"}'::jsonb, true, null, '2026-01-01'),
  ('badge_leaf', 'badge', 'Leaf', 'common', 80, '{"emoji":"🌿"}'::jsonb, true, null, '2026-01-01'),
  ('badge_moon', 'badge', 'Crescent', 'uncommon', 150, '{"emoji":"🌙"}'::jsonb, true, null, '2026-01-01'),
  ('badge_muscle', 'badge', 'Iron', 'uncommon', 150, '{"emoji":"💪"}'::jsonb, true, null, '2026-01-01'),
  ('badge_book', 'badge', 'Scholar', 'uncommon', 150, '{"emoji":"📖"}'::jsonb, true, null, '2026-01-01'),
  ('badge_rocket', 'badge', 'Rocket', 'rare', 300, '{"emoji":"🚀"}'::jsonb, true, null, '2026-01-01'),
  ('badge_lion', 'badge', 'Lion', 'rare', 300, '{"emoji":"🦁"}'::jsonb, true, null, '2026-01-01'),
  ('badge_eagle', 'badge', 'Eagle', 'epic', 600, '{"emoji":"🦅"}'::jsonb, true, null, '2026-01-01'),
  ('badge_crown', 'badge', 'Crown', 'epic', 600, '{"emoji":"👑"}'::jsonb, true, null, '2026-01-01'),
  ('badge_gem', 'badge', 'Gem', 'legendary', 1500, '{"emoji":"💎"}'::jsonb, true, null, '2026-01-01'),
  ('effect_confetti', 'effect', 'Confetti', 'uncommon', 150, '{"kind":"confetti","c":["#f5c542","#7c83ff","#f43f5e","#34d399"]}'::jsonb, true, null, '2026-01-01'),
  ('effect_petals', 'effect', 'Petals', 'rare', 300, '{"kind":"petals","c":["#fda4af","#fbcfe8","#f9a8d4"]}'::jsonb, true, null, '2026-01-01'),
  ('effect_stars', 'effect', 'Starfall', 'epic', 600, '{"kind":"stars","c":["#fde047","#ffffff","#93c5fd"]}'::jsonb, true, null, '2026-01-01'),
  ('effect_fireworks', 'effect', 'Fireworks', 'legendary', 1500, '{"kind":"fireworks","c":["#f43f5e","#fde047","#22d3ee","#a855f7"]}'::jsonb, true, null, '2026-01-01'),
  ('title_disciplined', 'title', 'The Disciplined', 'common', 80, '{"text":"The Disciplined","c":["#e4e4e7","#a1a1aa"],"anim":"none"}'::jsonb, true, null, '2026-01-01'),
  ('title_early', 'title', 'Early Riser', 'common', 80, '{"text":"Early Riser","c":["#fde68a","#fb923c"],"anim":"none"}'::jsonb, true, null, '2026-01-01'),
  ('title_iron', 'title', 'Iron Will', 'uncommon', 150, '{"text":"Iron Will","c":["#cbd5e1","#64748b","#e2e8f0"],"anim":"none"}'::jsonb, true, null, '2026-01-01'),
  ('title_deep', 'title', 'Deep Diver', 'uncommon', 150, '{"text":"Deep Diver","c":["#67e8f9","#3b82f6"],"anim":"none"}'::jsonb, true, null, '2026-01-01'),
  ('title_unbreakable', 'title', 'The Unbreakable', 'rare', 300, '{"text":"The Unbreakable","c":["#fca5a5","#ef4444","#fca5a5"],"anim":"shimmer"}'::jsonb, true, null, '2026-01-01'),
  ('title_monk', 'title', 'Monk Mode', 'rare', 300, '{"text":"Monk Mode","c":["#d9f99d","#22c55e","#d9f99d"],"anim":"shimmer"}'::jsonb, true, null, '2026-01-01'),
  ('title_unstoppable', 'title', 'Unstoppable', 'epic', 600, '{"text":"Unstoppable","c":["#f0abfc","#8b5cf6","#22d3ee","#f0abfc"],"anim":"shimmer"}'::jsonb, true, null, '2026-01-01'),
  ('title_legend', 'title', 'Legend', 'legendary', 1500, '{"text":"Legend","c":["#fef3c7","#f59e0b","#fffbeb","#d97706","#fef3c7"],"anim":"shimmer"}'::jsonb, true, null, '2026-01-01'),
  ('flame_blue', 'flame', 'Blue Fire', 'uncommon', 150, '{"c":["#1d4ed8","#38bdf8","#e0f2fe"],"anim":"none"}'::jsonb, true, null, '2026-01-01'),
  ('flame_green', 'flame', 'Jade Fire', 'uncommon', 150, '{"c":["#15803d","#4ade80","#ecfccb"],"anim":"none"}'::jsonb, true, null, '2026-01-01'),
  ('flame_purple', 'flame', 'Void Fire', 'rare', 300, '{"c":["#6b21a8","#c084fc","#f5d0fe"],"anim":"none"}'::jsonb, true, null, '2026-01-01'),
  ('flame_white', 'flame', 'White Heat', 'epic', 600, '{"c":["#94a3b8","#e2e8f0","#ffffff"],"anim":"pulse"}'::jsonb, true, null, '2026-01-01'),
  ('flame_black', 'flame', 'Black Flame', 'epic', 600, '{"c":["#000000","#3f3f46","#a855f7"],"anim":"pulse"}'::jsonb, true, null, '2026-01-01'),
  ('flame_rainbow', 'flame', 'Prism Fire', 'legendary', 1500, '{"c":["#ef4444","#f59e0b","#22c55e","#3b82f6","#a855f7"],"anim":"pulse"}'::jsonb, true, null, '2026-01-01'),
  ('theme_emerald', 'theme', 'Emerald', 'uncommon', 150, '{"c":["#03140d","#0b241a","#34d399"]}'::jsonb, true, null, '2026-01-01'),
  ('theme_rose', 'theme', 'Rose Quartz', 'uncommon', 150, '{"c":["#1a0b12","#26101b","#fb7185"]}'::jsonb, true, null, '2026-01-01'),
  ('theme_ocean', 'theme', 'Deep Ocean', 'rare', 300, '{"c":["#020c1b","#0a1f3a","#38bdf8"]}'::jsonb, true, null, '2026-01-01'),
  ('theme_crimson', 'theme', 'Crimson', 'epic', 600, '{"c":["#160404","#2a0909","#ef4444"]}'::jsonb, true, null, '2026-01-01'),
  ('theme_gold', 'theme', 'Midnight Gold', 'epic', 600, '{"c":["#0c0a06","#1a160c","#f5c542"]}'::jsonb, true, null, '2026-01-01'),
  ('theme_aurora', 'theme', 'Aurora', 'legendary', 1500, '{"c":["#04120f","#140b2a","#5eead4"]}'::jsonb, true, null, '2026-01-01'),
  ('frame_snow', 'frame', 'Snowflake', 'rare', 300, '{"c":["#e0f2fe","#93c5fd","#ffffff"],"anim":"spin"}'::jsonb, true, '2026-12-31'::date, now()),
  ('banner_snowfall', 'banner', 'Snowfall', 'rare', 300, '{"c":["#0f172a","#1e3a5f","#64748b"],"pattern":"stars"}'::jsonb, true, '2026-12-31'::date, now()),
  ('badge_snowman', 'badge', 'Snowman', 'uncommon', 150, '{"emoji":"⛄"}'::jsonb, true, '2026-12-31'::date, now()),
  ('badge_camel', 'badge', 'Camel', 'epic', 600, '{"emoji":"🐪"}'::jsonb, false, null, '2026-01-01'),
  ('badge_whale', 'badge', 'Whale', 'epic', 600, '{"emoji":"🐋"}'::jsonb, false, null, '2026-01-01'),
  ('badge_planet', 'badge', 'Planet', 'epic', 600, '{"emoji":"🪐"}'::jsonb, false, null, '2026-01-01'),
  ('title_royalty', 'title', 'Royalty', 'legendary', 1500, '{"text":"Royalty","c":["#fde68a","#a855f7","#fde68a"],"anim":"shimmer"}'::jsonb, false, null, '2026-01-01'),
  ('aurora_frame', 'frame', 'Aurora Frame', 'legendary', 1500, '{"c":["#34d399","#22d3ee","#a78bfa","#f0abfc"],"anim":"spin"}'::jsonb, false, null, '2026-01-01')
on conflict (key) do nothing;

insert into public.shop_sets (key, name, reward_key, items) values
  ('desert', 'Desert Storm', 'badge_camel', array['banner_desert', 'frame_ember', 'name_lava']),
  ('ocean', 'Ocean', 'badge_whale', array['frame_ocean', 'name_lagoon', 'banner_waves', 'theme_ocean']),
  ('cosmos', 'Cosmos', 'badge_planet', array['frame_galaxy', 'banner_nebula', 'flame_purple']),
  ('royal', 'Royal', 'title_royalty', array['frame_royal', 'name_gold', 'theme_gold'])
on conflict (key) do nothing;

-- =========================================================================
-- Helpers
-- =========================================================================

create or replace function private.rarity_rank(r text)
returns integer language sql immutable set search_path = '' as $$
  select array_position(array['common', 'uncommon', 'rare', 'epic', 'legendary'], r) - 1
$$;

-- Monday of this person's current week.
create or replace function private.shop_week(uid uuid)
returns date language sql stable security definer set search_path = '' as $$
  select d - (extract(isodow from d)::integer - 1) from (select private.user_day(uid) as d) x
$$;

-- Items on sale to this person today (not counting what they own).
create or replace function private.for_sale(uid uuid)
returns setof public.shop_items language sql stable security definer set search_path = '' as $$
  select i.* from public.shop_items i, public.profiles p
   where p.id = uid and i.active and i.buyable
     and (i.team_id is null or i.team_id = p.team_id)
     and (i.ends_at is null or i.ends_at >= private.user_day(uid))
$$;

-- This week's 4 Featured items: 1 Epic or Legendary + 3 others. Same for the whole team.
create or replace function private.featured(uid uuid)
returns setof text language sql stable security definer set search_path = '' as $$
  with w as (select private.shop_week(uid)::text as wk)
  (select f.key from private.for_sale(uid) f, w where f.ends_at is null and f.rarity in ('epic', 'legendary')
    order by md5(w.wk || f.key) limit 1)
  union all
  (select f.key from private.for_sale(uid) f, w where f.ends_at is null and f.rarity not in ('epic', 'legendary')
    order by md5(w.wk || f.key) limit 3)
$$;

-- Price today: 20% off when Featured.
create or replace function private.item_price(uid uuid, k text)
returns integer language sql stable security definer set search_path = '' as $$
  select case when k in (select private.featured(uid)) then round(i.price * 0.8)::integer else i.price end
    from public.shop_items i where i.key = k
$$;

-- Give an item, then hand out any set reward it completes.
create or replace function private.grant_item(uid uuid, k text, src text)
returns void language plpgsql security definer set search_path = '' as $$
declare s record;
begin
  insert into public.user_items (user_id, item_key, source) values (uid, k, src) on conflict do nothing;
  for s in
    select st.* from public.shop_sets st
     where not exists (select 1 from public.user_items u where u.user_id = uid and u.item_key = st.reward_key)
       and not exists (select 1 from unnest(st.items) x(k)
                        where not exists (select 1 from public.user_items u where u.user_id = uid and u.item_key = x.k))
  loop
    insert into public.user_items (user_id, item_key, source) values (uid, s.reward_key, 'set') on conflict do nothing;
    perform private.notify(uid, 'set', jsonb_build_object('set', s.name,
      'item', (select name from public.shop_items where key = s.reward_key)));
    perform private.post_activity(uid, 'set', s.name, null);
  end loop;
end;
$$;

-- Take gems. Fails if the balance is too low. Caller holds the user's lock.
create or replace function private.spend_gems(uid uuid, amt integer, r text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if private.gems(uid) < amt then raise exception 'Not enough gems'; end if;
  if amt > 0 then
    insert into public.gem_ledger (user_id, amount, source, ref) values (uid, -amt, 'shop', r);
  end if;
end;
$$;

-- =========================================================================
-- Shop
-- =========================================================================

drop function if exists public.shop_catalog();
create or replace function public.shop_catalog()
returns table (key text, category text, name text, rarity text, price integer, base_price integer, style jsonb,
               featured boolean, is_new boolean, owned boolean, equipped boolean,
               set_key text, ends_at date, buyable boolean)
language sql stable security definer set search_path = '' as $$
  with me as (select auth.uid() as uid),
       feat as (select private.featured((select uid from me)) as k),
       mine as (select u.item_key from public.user_items u where u.user_id = (select uid from me)),
       eq as (select p.equipped from public.profiles p where p.id = (select uid from me))
  select i.key, i.category, i.name, i.rarity,
         case when i.key in (select k from feat) then round(i.price * 0.8)::integer else i.price end,
         i.price, i.style,
         i.key in (select k from feat),
         i.created_at > now() - interval '14 days',
         i.key in (select item_key from mine),
         (select equipped ->> i.category from eq) = i.key,
         (select s.key from public.shop_sets s where i.key = any(s.items) or s.reward_key = i.key limit 1),
         i.ends_at, i.buyable
    from public.shop_items i
   where (i.team_id is null or i.team_id = private.my_team())
     and (i.key in (select item_key from mine)
          or (i.active and (i.ends_at is null or i.ends_at >= private.user_day((select uid from me)))))
   order by private.rarity_rank(i.rarity), i.price, i.name
$$;

drop function if exists public.shop_sets();
create or replace function public.shop_sets()
returns table (key text, name text, reward_key text, items text[], owned integer, done boolean)
language sql stable security definer set search_path = '' as $$
  select s.key, s.name, s.reward_key, s.items,
         (select count(*)::integer from unnest(s.items) x(k)
           where exists (select 1 from public.user_items u where u.user_id = auth.uid() and u.item_key = x.k)),
         exists (select 1 from public.user_items u where u.user_id = auth.uid() and u.item_key = s.reward_key)
    from public.shop_sets s
   where exists (select 1 from public.shop_items i where i.key = s.reward_key and i.active
                   and (i.team_id is null or i.team_id = private.my_team()))
   order by s.name
$$;

create or replace function public.buy_item(p_key text)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if private.my_team() is null then raise exception 'Not in a team'; end if;
  perform pg_advisory_xact_lock(hashtext('gems:' || uid::text));
  if not exists (select 1 from private.for_sale(uid) f where f.key = p_key) then raise exception 'Not for sale'; end if;
  if exists (select 1 from public.user_items where user_id = uid and item_key = p_key) then raise exception 'You already own this'; end if;
  perform private.spend_gems(uid, private.item_price(uid, p_key), 'buy:' || p_key);
  perform private.grant_item(uid, p_key, 'shop');
end;
$$;

-- p_key null takes the item in that slot off.
create or replace function public.equip_item(p_category text, p_key text)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if p_key is null then
    update public.profiles set equipped = equipped - p_category where id = uid;
    return;
  end if;
  if not exists (select 1 from public.user_items u join public.shop_items i on i.key = u.item_key
                  where u.user_id = uid and u.item_key = p_key and i.category = p_category) then
    raise exception 'You don''t own this';
  end if;
  update public.profiles set equipped = equipped || jsonb_build_object(p_category, p_key) where id = uid;
end;
$$;

-- 200 gems for a random item you don't own. Odds: 50 / 28 / 15 / 6 / 1.
-- If no unowned item has the rolled rarity, you get the closest rarity that has one.
create or replace function public.open_mystery()
returns table (key text, category text, name text, rarity text, price integer, base_price integer, style jsonb,
               featured boolean, is_new boolean, owned boolean, equipped boolean,
               set_key text, ends_at date, buyable boolean)
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  roll numeric := random() * 100;
  target integer;
  k text;
begin
  if private.my_team() is null then raise exception 'Not in a team'; end if;
  perform pg_advisory_xact_lock(hashtext('gems:' || uid::text));
  target := case when roll < 50 then 0 when roll < 78 then 1 when roll < 93 then 2 when roll < 99 then 3 else 4 end;
  select f.key into k from private.for_sale(uid) f
   where not exists (select 1 from public.user_items u where u.user_id = uid and u.item_key = f.key)
   order by abs(private.rarity_rank(f.rarity) - target), random() limit 1;
  if k is null then raise exception 'You own everything already'; end if;
  perform private.spend_gems(uid, 200, 'mystery:' || gen_random_uuid());
  perform private.grant_item(uid, k, 'mystery');
  return query select * from public.shop_catalog() c where c.key = k;
end;
$$;

-- Teammates you can gift this item to.
create or replace function public.gift_targets(p_key text)
returns table (id uuid, username text, display_name text, avatar_url text, accent text, show_frame boolean, owns boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, p.username, p.display_name, p.avatar_url, p.accent, p.show_frame,
         exists (select 1 from public.user_items u where u.user_id = p.id and u.item_key = p_key)
    from public.profiles p
   where p.team_id = private.my_team() and p.id <> auth.uid() and not p.disabled and p.onboarded
   order by coalesce(p.display_name, p.username)
$$;

create or replace function public.gift_item(p_key text, p_to uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); nm text;
begin
  if private.my_team() is null then raise exception 'Not in a team'; end if;
  if p_to = uid then raise exception 'Buy it for yourself instead'; end if;
  if not exists (select 1 from public.profiles where id = p_to and team_id = private.my_team() and not disabled) then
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

-- What everyone in my team wears, as {category: style}. Titles also carry their text in style.
create or replace function public.team_looks()
returns table (user_id uuid, looks jsonb)
language sql stable security definer set search_path = '' as $$
  select p.id, coalesce((select jsonb_object_agg(e.key, i.style)
                           from jsonb_each_text(p.equipped) e join public.shop_items i on i.key = e.value), '{}'::jsonb)
    from public.profiles p
   where p.team_id = private.my_team() and p.equipped <> '{}'::jsonb
$$;

-- =========================================================================
-- Admin: add or change items. Team admins edit their team's items;
-- the starting library (shared by all teams) needs a platform admin.
-- =========================================================================

create or replace function public.admin_shop_items()
returns setof public.shop_items language sql stable security definer set search_path = '' as $$
  select * from public.shop_items
   where private.is_admin() and (team_id is null or team_id = private.my_team())
   order by created_at desc, category, private.rarity_rank(rarity), name
$$;

create or replace function public.admin_upsert_shop_item(p jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  k text := nullif(p ->> 'key', '');
  cur public.shop_items;
  platform boolean := coalesce((select is_platform_admin from public.profiles where id = auth.uid()), false);
begin
  if not private.is_admin() then raise exception 'Admins only'; end if;
  if k is not null then
    select * into cur from public.shop_items where key = k;
  end if;
  if cur.key is not null then
    if cur.team_id is null and not platform then raise exception 'Only a platform admin can change starting items'; end if;
    if cur.team_id is not null and cur.team_id <> private.my_team() then raise exception 'Not your team''s item'; end if;
    update public.shop_items set
      name = coalesce(p ->> 'name', name),
      rarity = coalesce(p ->> 'rarity', rarity),
      price = coalesce((p ->> 'price')::integer, price),
      style = coalesce(p -> 'style', style),
      buyable = coalesce((p ->> 'buyable')::boolean, buyable),
      ends_at = case when p ? 'ends_at' then nullif(p ->> 'ends_at', '')::date else ends_at end,
      active = coalesce((p ->> 'active')::boolean, active)
     where key = k;
    return k;
  end if;
  k := (p ->> 'category') || '_' || trim(both '_' from regexp_replace(lower(p ->> 'name'), '[^a-z0-9]+', '_', 'g'));
  k := left(k, 40);
  if exists (select 1 from public.shop_items where key = k) then k := left(k, 40) || '_' || substr(md5(random()::text), 1, 4); end if;
  insert into public.shop_items (key, team_id, category, name, rarity, price, style, buyable, ends_at)
  values (k, private.my_team(), p ->> 'category', p ->> 'name', p ->> 'rarity', (p ->> 'price')::integer,
          coalesce(p -> 'style', '{}'::jsonb), coalesce((p ->> 'buyable')::boolean, true), nullif(p ->> 'ends_at', '')::date);
  return k;
end;
$$;

-- =========================================================================
-- Grants
-- =========================================================================

grant select on public.shop_items, public.shop_sets to authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.my_team(), private.is_admin(), private.can_edit_day(date),
  private.user_tz(uuid), private.day_key(timestamptz, text) to authenticated;
grant execute on function public.shop_catalog(), public.shop_sets(), public.buy_item(text), public.equip_item(text, text),
  public.open_mystery(), public.gift_targets(text), public.gift_item(text, uuid), public.team_looks(),
  public.admin_shop_items(), public.admin_upsert_shop_item(jsonb) to authenticated;
