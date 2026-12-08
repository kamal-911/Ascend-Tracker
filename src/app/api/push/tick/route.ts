import { NextResponse } from "next/server";
import { adminClient, sendTo, vapidKeys, type Payload, type Sub } from "@/lib/push/server";
import { prefForKind, prefOn, type PushType } from "@/lib/push/prefs";
import { addDays, dayKey, weekday, weekRange, zonedToDate } from "@/lib/day";
import { prayerTimesForDay, type Method, type Prayer } from "@/lib/prayer";
import { activityText, noteText, whoName, type Note, type Who } from "@/lib/social";
import { LABEL, badCopy, riskFor, type AlertRow } from "@/lib/alerts";
import type { Settings as FullSettings } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

// Called every minute by the database scheduler. Sends whatever is due, once.
// Safe to call any number of times: every alert is logged and never sent twice.

type Settings = {
  user_id: string; timezone: string; lat: number | null; lng: number | null; prayer_method: string; asr_school: string;
  wind_down_at: string; gym_start: string; gym_end: string; sleep_by: string; push_prefs: Record<string, boolean> | null;
};

const WINDOW_MS = 15 * 60_000; // a missed minute still goes out, but nothing older than 15 min
const PRAYER_NAME: Record<Prayer, string> = { fajr: "Fajr", dhuhr: "Dhuhr", asr: "Asr", maghrib: "Maghrib", isha: "Isha" };

function localDate(now: Date, tz: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
const due = (now: Date, at: Date) => now.getTime() >= at.getTime() && now.getTime() - at.getTime() < WINDOW_MS;

export async function GET(req: Request) { return tick(req); }
export async function POST(req: Request) { return tick(req); }

async function tick(req: Request) {
  if (process.env.CRON_SECRET && req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const admin = adminClient();
  const keys = await vapidKeys(admin);
  const subject = process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin;
  const now = new Date();
  let sent = 0;

  const [{ data: subRows }, { data: setRows }, { data: profRows }, { data: memRows }] = await Promise.all([
    admin.from("push_subscriptions").select("*"),
    admin.from("settings").select("user_id,timezone,lat,lng,prayer_method,asr_school,wind_down_at,gym_start,gym_end,sleep_by,push_prefs"),
    admin.from("profiles").select("id,team_id,username,display_name,avatar_url,accent,show_frame,onboarded,disabled"),
    admin.from("memberships").select("team_id,user_id"),
  ]);
  // People can be in several teams.
  const teamsOf = new Map<string, Set<string>>();
  for (const m of (memRows ?? []) as { team_id: string; user_id: string }[]) {
    teamsOf.set(m.user_id, (teamsOf.get(m.user_id) ?? new Set()).add(m.team_id));
  }
  const inTeam = (uid: string, team: string) => teamsOf.get(uid)?.has(team) ?? false;
  const subsBy = new Map<string, Sub[]>();
  for (const s of (subRows ?? []) as Sub[]) subsBy.set(s.user_id, [...(subsBy.get(s.user_id) ?? []), s]);
  const settingsBy = new Map(((setRows ?? []) as Settings[]).map((s) => [s.user_id, s]));
  const profiles = ((profRows ?? []) as (Who & { team_id: string | null; onboarded: boolean; disabled: boolean })[])
    .filter((p) => p.onboarded && !p.disabled && p.team_id);

  /** Log the key first; only the first caller to log it sends. */
  async function once(userId: string, key: string) {
    const { data } = await admin.from("push_log").upsert({ user_id: userId, key }, { onConflict: "user_id,key", ignoreDuplicates: true }).select();
    return (data ?? []).length > 0;
  }
  async function push(userId: string, type: PushType, payload: Payload) {
    const subs = subsBy.get(userId);
    if (!subs?.length || !prefOn(settingsBy.get(userId)?.push_prefs, type)) return;
    sent += await sendTo(admin, subs, payload, keys, subject);
  }

  // 1. Timed reminders and recaps, per person in their own timezone.
  for (const p of profiles) {
    const s = settingsBy.get(p.id);
    if (!s) continue;
    const tz = s.timezone || "Asia/Karachi";
    const day = dayKey(now, tz);
    const date = localDate(now, tz);
    const hasDevice = !!subsBy.get(p.id)?.length;

    if (hasDevice && s.lat != null && s.lng != null) {
      const times = prayerTimesForDay(day, s.lat, s.lng, s.prayer_method as Method, s.asr_school);
      for (const [name, at] of Object.entries(times) as [Prayer, Date][]) {
        if (due(now, at) && prefOn(s.push_prefs, "prayers") && await once(p.id, `prayer:${day}:${name}`)) {
          await push(p.id, "prayers", { title: `${PRAYER_NAME[name]} time`, body: `It's time for ${PRAYER_NAME[name]}. Log it once you've prayed.`, url: "/track/prayers", tag: "prayer" });
        }
      }
    }
    if (hasDevice && due(now, zonedToDate(date, s.wind_down_at.slice(0, 5), tz)) && prefOn(s.push_prefs, "wind_down") && await once(p.id, `wind:${date}`)) {
      await push(p.id, "wind_down", { title: "Wind-down time", body: "Stop screens, slow down, and get ready to sleep on time.", url: "/", tag: "wind" });
    }
    if (hasDevice && weekday(date) !== 0 && due(now, zonedToDate(date, s.gym_start.slice(0, 5), tz)) && prefOn(s.push_prefs, "gym") && await once(p.id, `gym:${date}`)) {
      await push(p.id, "gym", { title: "Gym time 💪", body: "Your gym window starts now. Check in when you arrive.", url: "/track/gym", tag: "gym" });
    }
    // Streak-at-risk countdowns (3 h, 1 h, 15 min before each deadline) and an evening bad-streak nudge.
    if (hasDevice && (prefOn(s.push_prefs, "streak_risk") || prefOn(s.push_prefs, "bad_streak"))) {
      const [{ data: al }, { data: pl }] = await Promise.all([
        admin.rpc("streak_alerts_for", { p_uid: p.id }),
        admin.from("prayer_logs").select("prayer").eq("user_id", p.id).eq("day", day),
      ]);
      const rows = (al ?? []) as AlertRow[];
      const prayed = new Set(((pl ?? []) as { prayer: string }[]).map((r) => r.prayer));
      for (const row of rows) {
        const risk = riskFor(row, s as unknown as FullSettings, day, prayed, now);
        if (!risk || risk.deadline <= now) continue;
        const mins = (risk.deadline.getTime() - now.getTime()) / 60_000;
        const step = [15, 60, 180].find((t) => mins <= t);
        if (!step || !(await once(p.id, `cd:${day}:${row.category}:${step}`))) continue;
        const name = `${row.current}-day ${LABEL[row.category]} streak`;
        const body = step === 15 ? `Last chance: 15 min to save your ${name}. ${risk.action}`
          : step === 60 ? `1 hour left to save your ${name}. ${risk.action}`
          : `3 hours left to save your ${name}. ${risk.action}`;
        await push(p.id, "streak_risk", { title: step === 15 ? "⏰ 15 minutes left" : "🔥 Streak at risk", body, url: risk.href, tag: `cd-${row.category}` });
      }
      const worst = rows.filter((r) => r.bad >= 2 && !r.today_met).sort((a, b) => b.bad - a.bad)[0];
      if (worst && due(now, zonedToDate(date, "19:00", tz)) && await once(p.id, `bad:${day}`)) {
        const c = badCopy(worst);
        await push(p.id, "bad_streak", { title: `⚠ ${c.title}`, body: c.fix, url: c.href, tag: "bad" });
      }
    }

    // Recaps go to the inbox (and from there to the phone), Monday and the 1st, after 9 AM.
    const nineAm = zonedToDate(date, "09:00", tz);
    if (now >= nineAm) {
      if (weekday(date) === 1) {
        const start = weekRange(addDays(day, -7))[0];
        if (await once(p.id, `recap-week:${start}`)) {
          await admin.from("notifications").insert({ user_id: p.id, kind: "recap", data: { period: "week", start } });
        }
      }
      if (date.endsWith("-01")) {
        const start = `${addDays(date, -1).slice(0, 7)}-01`;
        if (await once(p.id, `recap-month:${start}`)) {
          await admin.from("notifications").insert({ user_id: p.id, kind: "recap", data: { period: "month", start } });
        }
      }
      if (date.endsWith("-12-31")) {
        const start = `${date.slice(0, 4)}-01-01`;
        if (await once(p.id, `wrapped-year:${start}`)) {
          await admin.from("notifications").insert({ user_id: p.id, kind: "recap", data: { period: "year", start } });
        }
      }
    }
  }

  // 2. Challenges ending: a nudge at 6 PM on the last day.
  const { data: ending } = await admin.from("challenges").select("id,team_id,title,end_day").eq("status", "active");
  for (const c of (ending ?? []) as { id: string; team_id: string; title: string; end_day: string }[]) {
    for (const p of profiles.filter((x) => inTeam(x.id, c.team_id) && subsBy.has(x.id))) {
      const tz = settingsBy.get(p.id)?.timezone || "Asia/Karachi";
      const date = localDate(now, tz);
      if (dayKey(now, tz) === c.end_day && due(now, zonedToDate(date, "18:00", tz)) && await once(p.id, `ending:${c.id}`)) {
        await push(p.id, "challenges", { title: "⏳ Last day", body: `“${c.title}” ends tonight. Log everything before you sleep.`, url: "/compete", tag: `ending-${c.id}` });
      }
    }
  }

  // 3. Inbox alerts not pushed yet (claimed once, so two runs can't both send).
  const since = new Date(now.getTime() - 86400_000).toISOString();
  const { data: notes } = await admin.from("notifications").update({ pushed_at: now.toISOString() })
    .is("pushed_at", null).gt("created_at", since).select("*");
  for (const n of (notes ?? []) as (Note & { user_id: string })[]) {
    const { text, href } = noteText(n);
    await push(n.user_id, prefForKind(n.kind), { title: "Ascend", body: text, url: href, tag: `n-${n.id}` });
  }

  // 4. Team news: tell teammates about medals, level-ups and wins.
  const { data: acts } = await admin.from("activity").update({ pushed_at: now.toISOString() })
    .is("pushed_at", null).gt("created_at", since).select("*");
  const told = new Set<string>();
  for (const a of (acts ?? []) as { id: number; team_id: string; user_id: string; kind: string; ref: string | null; tier: number | null }[]) {
    const who = profiles.find((x) => x.id === a.user_id);
    if (!who) continue;
    for (const mate of profiles.filter((x) => inTeam(x.id, a.team_id) && x.id !== a.user_id)) {
      // The same news is posted once per team; tell each teammate once.
      const k = `${mate.id}|${a.user_id}|${a.kind}|${a.ref}|${a.tier}`;
      if (told.has(k)) continue;
      told.add(k);
      await push(mate.id, "team", { title: "Team news", body: `${whoName(who)} ${activityText(a)}`, url: "/inbox?tab=team", tag: `a-${a.id}` });
    }
  }

  return NextResponse.json({ ok: true, sent });
}
