"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { Card } from "@/components/ui";
import { FramedAvatar } from "@/components/Flair";
import { Rings } from "@/components/Rings";
import { Confetti } from "@/components/Confetti";
import { useCountUp } from "@/lib/useCountUp";
import { StreaksCard } from "@/components/StreaksCard";
import { StreakAlerts } from "@/components/StreakAlerts";
import { LeagueCard } from "@/components/LeagueCard";
import { ChestCard } from "@/components/ChestCard";
import { QuestsCard } from "@/components/QuestsCard";
import { GemsPill } from "@/components/GemsPill";
import { QuoteCard } from "@/components/QuoteCard";
import { WrappedBanner } from "@/components/WrappedBanner";
import { InboxBell } from "@/components/InboxBell";
import { PushPrompt } from "@/components/PushPrompt";
import { supabase } from "@/lib/supabase/client";
import { useMyScore } from "@/lib/useScores";
import { levelProgress } from "@/lib/levels";
import { prettyDay, weekday, weekRange } from "@/lib/day";

type Status = { prayers: number; deepMin: number; sleepOnTime: boolean | null; gym: boolean; meals: number; kcal: number; weight: boolean };

export default function Today() {
  const { user, profile, settings, today } = useApp();
  const { score, xp } = useMyScore(user.id, today);
  const [st, setSt] = useState<Status | null>(null);

  useEffect(() => {
    (async () => {
      const sb = supabase();
      const [pr, dw, sl, gy, ml, wt] = await Promise.all([
        sb.from("prayer_logs").select("status").eq("day", today),
        sb.from("deep_work_sessions").select("minutes,source,ended_at").eq("day", today),
        sb.from("sleep_logs").select("*").eq("day", today).maybeSingle(),
        sb.from("gym_checkins").select("day").eq("day", today).maybeSingle(),
        sb.from("meal_logs").select("meal,kcal").eq("day", today),
        sb.from("weight_logs").select("day").gte("day", weekRange(today)[0]).lte("day", today).limit(1),
      ]);
      setSt({
        prayers: (pr.data ?? []).filter((p: { status: string }) => ["on_time", "jamaat", "excused"].includes(p.status)).length,
        deepMin: (dw.data ?? []).filter((d: { source: string; ended_at: string | null }) => d.source === "manual" || d.ended_at)
          .reduce((a: number, d: { minutes: number }) => a + d.minutes, 0),
        sleepOnTime: sl.data ? (score?.sleep_pts ?? 0) >= 10 : null,
        gym: !!gy.data,
        meals: new Set((ml.data ?? []).map((m: { meal: string }) => m.meal)).size,
        kcal: Math.round((ml.data ?? []).reduce((a: number, m: { kcal: number }) => a + Number(m.kcal), 0)),
        weight: (wt.data ?? []).length > 0,
      });
    })();
  }, [today, score?.sleep_pts]);

  const lp = levelProgress(xp);
  const target = settings.deep_work_target_min;
  const restDay = weekday(today) === 0;
  const pts = useCountUp(score?.total ?? 0);

  const rings = st ? [
    { label: "Salah", color: "#338ced", value: st.prayers / 5, detail: `${st.prayers}/5` },
    { label: "Deep work", color: "#e76624", value: st.deepMin / target, detail: `${(st.deepMin / 60).toFixed(1)} of ${target / 60} h` },
    { label: "Sleep", color: "#00a888", value: st.sleepOnTime ? 1 : st.sleepOnTime === false ? 0.5 : 0, detail: st.sleepOnTime === null ? "not logged" : st.sleepOnTime ? "on time" : "late" },
    { label: "Gym", color: "#d28e05", value: st.gym || restDay ? 1 : 0, detail: st.gym ? "checked in" : restDay ? "rest day" : "not yet" },
  ] : [];

  const tiles = st ? [
    { href: "/track/prayers", name: "Prayers", icon: "🕌", value: `${st.prayers}/5`, done: st.prayers === 5 },
    { href: "/track/deep-work", name: "Deep work", icon: "🎯", value: `${(st.deepMin / 60).toFixed(1)} / ${target / 60} h`, done: st.deepMin >= target },
    { href: "/track/sleep", name: "Sleep", icon: "🌙", value: st.sleepOnTime === null ? "Not logged" : st.sleepOnTime ? "On time" : "Logged", done: st.sleepOnTime === true },
    { href: "/track/gym", name: "Gym", icon: "🏋️", value: st.gym ? "Checked in" : restDay ? "Rest day" : "Not yet", done: st.gym },
    { href: "/track/diet", name: "Diet", icon: "🥗", value: `${st.kcal.toLocaleString()}${settings.calorie_target ? ` / ${settings.calorie_target.toLocaleString()}` : ""} kcal`, done: (score?.diet_pts ?? 0) > 0 },
    { href: "/track/weight", name: "Weight", icon: "⚖️", value: st.weight ? "Done this week" : "Due by Sunday", done: st.weight },
  ] : [];

  return (
    <div className="space-y-4">
      {score?.perfect && <Confetti id={`perfect-${today}`} />}
      <div className="flex items-center gap-3">
        <Link href={`/u/${profile.username}`}>
          <FramedAvatar uid={user.id} url={profile.avatar_url} name={profile.username ?? "?"} size={46} accent={profile.accent} frame={profile.show_frame} />
        </Link>
        <div className="flex-1">
          <p className="text-[13px] font-medium uppercase tracking-wide text-zinc-500">{prettyDay(today)}</p>
          <h1 className="text-[26px] font-bold leading-tight">Hi, {(profile.display_name ?? profile.username ?? "").split(" ")[0]}</h1>
        </div>
        <GemsPill refreshKey={score?.total} />
        <InboxBell />
        <Link href="/settings" aria-label="Settings" className="ml-2 rounded-full bg-white/[0.07] p-2 text-zinc-300 ring-1 ring-white/10 active:scale-95">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg>
        </Link>
      </div>

      <PushPrompt />

      <WrappedBanner />
      <StreakAlerts refreshKey={score?.total} />

      <QuoteCard />

      <Card className="overflow-hidden p-5">
        <div className="flex items-center gap-5">
          <Rings rings={rings}>
            <p className="text-[34px] font-bold leading-none tabular-nums display">{pts.toLocaleString()}</p>
            <p className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">points today</p>
          </Rings>
          <div className="min-w-0 flex-1 space-y-2">
            {rings.map((r) => (
              <div key={r.label} className="flex items-center gap-2 text-sm">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: r.color }} />
                <span className="flex-1 text-zinc-300">{r.label}</span>
                <span className={`text-xs tabular-nums ${r.value >= 1 ? "font-semibold text-white" : "text-zinc-500"}`}>{r.value >= 1 ? "✓" : r.detail}</span>
              </div>
            ))}
          </div>
        </div>
        <div className={`mt-4 rounded-2xl px-3 py-2 text-center text-sm font-semibold ${score?.perfect ? "glow bg-gradient-to-r from-amber-300/25 via-yellow-300/25 to-amber-300/25 text-amber-200" : "bg-white/[0.05] text-zinc-400"}`}>
          {score?.perfect ? "★ Perfect Day · points ×1.5" : "Close all four rings for a Perfect Day (×1.5 points)"}
        </div>
        <div className="mt-4">
          <div className="flex items-baseline justify-between text-xs">
            <span className="font-semibold text-zinc-200">Level {lp.level} · <span className="text-zinc-400">{lp.title}</span></span>
            <span className="tabular-nums text-zinc-500">{xp.toLocaleString()} XP</span>
          </div>
          <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/[0.07]">
            <div className="h-full rounded-full bg-gradient-to-r from-[#7c83ff] to-[#c58bff] shadow-[0_0_12px_rgba(140,130,255,0.7)] transition-[width] duration-1000"
              style={{ width: `${Math.max(3, Math.round(lp.pct * 100))}%` }} />
          </div>
          {lp.level < 50 && <p className="mt-1 text-right text-[11px] text-zinc-500">{(lp.to - xp).toLocaleString()} XP to level {lp.level + 1}</p>}
        </div>
      </Card>

      <ChestCard refreshKey={score?.total} />

      <QuestsCard refreshKey={score?.total} />

      <LeagueCard today={today} refreshKey={score?.total} />

      <StreaksCard refreshKey={score?.total} />

      <div className="grid grid-cols-2 gap-3">
        {tiles.map((t) => (
          <Link key={t.href} href={t.href} className="active:scale-[0.98] transition">
            <Card className={`h-full ${t.done ? "ring-emerald-400/30 bg-emerald-400/[0.06]" : ""}`}>
              <div className="flex items-center justify-between">
                <span className="text-xl">{t.icon}</span>
                {t.done && <span className="rounded-full bg-emerald-400/20 px-1.5 text-[11px] font-bold text-emerald-300">✓</span>}
              </div>
              <p className="mt-2 text-xs text-zinc-400">{t.name}</p>
              <p className={`font-semibold tabular-nums ${t.done ? "text-emerald-200" : ""}`}>{t.value}</p>
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Link href="/recap"><Card className="text-sm font-medium text-zinc-200">📊 Recaps ›</Card></Link>
        <Link href="/track/hobbies"><Card className="text-sm font-medium text-zinc-200">📚 Hobbies ›</Card></Link>
      </div>
    </div>
  );
}
