"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toPng } from "html-to-image";
import { useApp } from "@/components/AppProvider";
import { FramedAvatar } from "@/components/Flair";
import { LookName, useLooks } from "@/components/Looks";
import { Flame } from "@/components/ShopArt";
import { LeagueEmblem } from "@/components/LeagueEmblem";
import { MedalBadge } from "@/components/MedalBadge";
import { supabase } from "@/lib/supabase/client";
import { useCountUp } from "@/lib/useCountUp";
import { levelFromXp, titleFor } from "@/lib/levels";
import { LEAGUE_STYLE } from "@/lib/leagues";
import { MEDAL_BY_KEY } from "@/lib/medals";
import { addDays, prettyDay } from "@/lib/day";
import { STREAK_LABEL, personaFor, type WrappedData } from "@/lib/wrapped";

export default function WrappedPage() {
  return <Suspense><Wrapped /></Suspense>;
}

const MS = 7000; // auto-advance per card

function periodLabel(w: WrappedData) {
  return w.period === "year" ? w.from.slice(0, 4)
    : new Date(`${w.from}T00:00:00Z`).toLocaleString("en", { month: "long", year: "numeric", timeZone: "UTC" });
}
function bestLabel(w: WrappedData) {
  if (!w.best) return "";
  if (w.period === "year") return new Date(`${w.best.start}T00:00:00Z`).toLocaleString("en", { month: "long", timeZone: "UTC" });
  const md = (k: string) => new Date(`${k}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  return `${md(w.best.start)}–${md(addDays(w.best.start, 6))}`;
}
const ORD = (n: number) => n + (["th", "st", "nd", "rd"][(n % 100 > 10 && n % 100 < 14) ? 0 : n % 10] ?? "th");

function Wrapped() {
  const router = useRouter();
  const params = useSearchParams();
  const period = params.get("period") === "month" ? "month" : "year";
  const start = params.get("start") ?? "";
  const [w, setW] = useState<WrappedData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [showWeight, setShowWeight] = useState(false);
  const [mounted, setMounted] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setMounted(true); }, []);
  useEffect(() => {
    supabase().rpc("wrapped", { p_period: period, p_start: start || null }).then(({ data, error: e }: { data: unknown; error: { message: string } | null }) => {
      if (e) setError(e.message); else setW(data as WrappedData);
    });
  }, [period, start]);

  const cards = w ? (period === "year" ? yearCards(w, showWeight, setShowWeight) : monthCards(w)) : [];
  const n = cards.length;
  const next = useCallback(() => setI((x) => Math.min(x + 1, n - 1)), [n]);
  const prev = () => setI((x) => Math.max(x - 1, 0));

  useEffect(() => {
    if (!n || paused || i === n - 1) return;
    const t = setTimeout(next, MS);
    return () => clearTimeout(t);
  }, [i, n, paused, next]);

  async function share() {
    if (!cardRef.current) return;
    setPaused(true);
    try {
      const url = await toPng(cardRef.current, { pixelRatio: 2, filter: (el) => !(el as HTMLElement).dataset?.noshare });
      const blob = await (await fetch(url)).blob();
      const file = new File([blob], `ascend-wrapped-${i + 1}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: "My Ascend Wrapped" });
      else { const a = document.createElement("a"); a.href = url; a.download = file.name; a.click(); }
    } catch { /* cancelled */ }
  }

  if (!mounted) return null;
  const card = cards[i];
  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-center bg-black text-white">
      <div className="relative h-full w-full max-w-lg overflow-hidden">
        {!w ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 px-8 text-center">
            {error ? <><p>{error}</p><button className="text-[#9aa0ff]" onClick={() => router.back()}>Go back</button></>
              : <p className="animate-pulse text-zinc-400">Wrapping up your {period}…</p>}
          </div>
        ) : (
          <>
            <div ref={cardRef} key={i} className="absolute inset-0 flex flex-col px-7 pb-28 pt-24" style={{ background: card.bg }}
              role="button" aria-label="Tap right for next, left for back"
              onPointerDown={() => setPaused(true)} onPointerUp={() => setPaused(false)}
              onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); if (e.clientX - r.left < r.width / 3) prev(); else next(); }}>
              <div className="wrap-in flex flex-1 flex-col">{card.body}</div>
              <p className="text-center text-[11px] font-semibold uppercase tracking-[0.25em] text-white/50">Ascend · {periodLabel(w)}</p>
            </div>


            <div className="absolute inset-x-0 top-0 z-20 px-3" style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top))" }}>
              <div className="flex gap-1">
                {cards.map((_, k) => (
                  <div key={k} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/25">
                    <div className={`h-full bg-white ${k === i && !paused && k < n - 1 ? "wrap-bar" : ""}`}
                      style={{ width: k < i ? "100%" : k === i && (paused || k === n - 1) ? "100%" : k === i ? undefined : "0%", animationDuration: `${MS}ms` }} />
                  </div>
                ))}
              </div>
              <div className="mt-3 flex items-center justify-between">
                <span className="text-sm font-bold">{period === "year" ? "Wrapped" : "Monthly Wrapped"}</span>
                <button aria-label="Close" onClick={() => router.push("/")} className="relative z-30 flex h-8 w-8 items-center justify-center rounded-full bg-black/30 text-lg">✕</button>
              </div>
            </div>

            <div className="absolute inset-x-0 bottom-0 z-20 flex gap-2 px-5" style={{ paddingBottom: "max(1.5rem, env(safe-area-inset-bottom))" }}>
              <button onClick={share} className="flex-1 rounded-2xl bg-white py-3.5 text-[15px] font-bold text-black active:scale-[0.98]">Share this card</button>
              {i === n - 1 && period === "month" && (
                <Link href={`/recap?period=month&start=${w.from}`} className="rounded-2xl bg-white/15 px-4 py-3.5 text-[15px] font-semibold">Full recap</Link>
              )}
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}

type Card = { bg: string; body: React.ReactNode };
const grad = (a: string, b: string, c = "#000") => `radial-gradient(120% 70% at 100% 0%, ${b}, transparent 60%), radial-gradient(100% 70% at 0% 100%, ${a}, transparent 65%), ${c}`;

function Big({ value, unit, className = "" }: { value: number; unit?: string; className?: string }) {
  const v = useCountUp(value, 1100);
  return (
    <div className={`flex items-baseline gap-2 ${className}`}>
      <span className="text-[88px] font-black leading-[0.9] tabular-nums tracking-tight">{Math.round(v).toLocaleString()}</span>
      {unit && <span className="text-2xl font-bold text-white/70">{unit}</span>}
    </div>
  );
}
const Kicker = ({ children }: { children: React.ReactNode }) => <p className="text-[13px] font-bold uppercase tracking-[0.2em] text-white/70">{children}</p>;
const Line = ({ children }: { children: React.ReactNode }) => <p className="mt-4 text-[22px] font-semibold leading-snug">{children}</p>;
function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-white/10 px-4 py-3 backdrop-blur">
      <div className="text-2xl font-black tabular-nums">{value}</div>
      <div className="text-xs font-semibold text-white/70">{label}</div>
    </div>
  );
}

function Intro({ w }: { w: WrappedData }) {
  const { user, profile } = useApp();
  const nm = profile.display_name ?? profile.username ?? "You";
  return (
    <div className="flex flex-1 flex-col justify-center">
      <div className="wrap-pop"><FramedAvatar uid={user.id} url={profile.avatar_url} name={nm} size={84} accent={profile.accent} frame={profile.show_frame} /></div>
      <h1 className="mt-6 text-[52px] font-black leading-[0.95]">
        {w.period === "year" ? <>Your<br />{periodLabel(w)},<br />wrapped.</> : <>{periodLabel(w).split(" ")[0]},<br />wrapped.</>}
      </h1>
      <p className="mt-4 text-lg text-white/80"><LookName uid={user.id}>{nm}</LookName>, you showed up on <b>{w.active_days}</b> of {w.days} days.</p>
      <p className="mt-10 text-sm text-white/60">Tap to continue →</p>
    </div>
  );
}

function PointsCard({ w }: { w: WrappedData }) {
  return (
    <div className="flex flex-1 flex-col justify-center">
      <Kicker>Points earned</Kicker>
      <Big value={w.points} />
      <Line>Level {levelFromXp(w.xp)} · {titleFor(levelFromXp(w.xp))}</Line>
      <div className="mt-8 grid grid-cols-2 gap-2.5">
        {w.rank && <Stat label={`of ${w.of} in your team`} value={ORD(w.rank)} />}
        <Stat label="Perfect Days" value={w.perfect_days} />
        <Stat label="gems earned" value={`💎 ${w.gems.toLocaleString()}`} />
        {w.best && <Stat label={`best ${w.period === "year" ? "month" : "week"} · ${bestLabel(w)}`} value={w.best.points.toLocaleString()} />}
      </div>
    </div>
  );
}

function SalahCard({ w }: { w: WrappedData }) {
  const p = w.prayers;
  const total = p.on_time + p.jamaat + p.late + p.missed;
  const pct = total ? Math.round(((p.on_time + p.jamaat) / total) * 100) : 0;
  return (
    <div className="flex flex-1 flex-col justify-center">
      <Kicker>Salah</Kicker>
      <Big value={p.on_time + p.jamaat} unit="on time" />
      <Line>That&apos;s {pct}% of every prayer{w.period === "year" ? " this year" : " this month"}.</Line>
      <div className="mt-8 grid grid-cols-2 gap-2.5">
        {p.men && <Stat label="in jamaat" value={p.jamaat} />}
        <Stat label="Fajr on time" value={p.fajr_on_time} />
        <Stat label="late" value={p.late} />
        <Stat label="missed" value={p.missed} />
      </div>
    </div>
  );
}

function DeepCard({ w }: { w: WrappedData }) {
  const h = Math.round(w.deep.minutes / 6) / 10;
  return (
    <div className="flex flex-1 flex-col justify-center">
      <Kicker>Deep work</Kicker>
      <Big value={Math.round(h)} unit="hours" />
      <Line>Across {w.deep.sessions} sessions. {h >= 100 ? "That's a real body of work." : "Every hour counted."}</Line>
      {w.deep.best_day && (
        <div className="mt-8 rounded-3xl bg-white/10 p-5">
          <p className="text-xs font-bold uppercase tracking-widest text-white/60">Your best day</p>
          <p className="mt-1 text-3xl font-black">{Math.floor(w.deep.best_minutes / 60)}h {w.deep.best_minutes % 60}m</p>
          <p className="text-white/70">{prettyDay(w.deep.best_day)}</p>
        </div>
      )}
    </div>
  );
}

function StreakCard({ w }: { w: WrappedData }) {
  const { user } = useApp();
  const flame = useLooks().of(user.id).flame;
  return (
    <div className="flex flex-1 flex-col items-center justify-center text-center">
      <Kicker>Longest streak</Kicker>
      <div className="wrap-pop relative my-4 text-[120px] leading-none">{flame ? <Flame style={flame} size={130} /> : "🔥"}</div>
      <Big value={w.streak.best} unit="days" className="justify-center" />
      <Line>{STREAK_LABEL[w.streak.category] ?? w.streak.category}, without a break.</Line>
      {w.comebacks > 0 && <p className="mt-3 text-white/70">And {w.comebacks} comeback{w.comebacks === 1 ? "" : "s"} after a fall.</p>}
    </div>
  );
}

function BodyCard({ w, showWeight, setShowWeight }: { w: WrappedData; showWeight: boolean; setShowWeight: (v: boolean) => void }) {
  const diff = w.weight ? Math.round((w.weight.end - w.weight.start) * 10) / 10 : null;
  return (
    <div className="flex flex-1 flex-col justify-center">
      <Kicker>Body</Kicker>
      <Big value={w.gym.visits} unit="gym visits" />
      <div className="mt-8 grid grid-cols-2 gap-2.5">
        <Stat label="nights asleep on time" value={w.sleep.on_time_days} />
        <Stat label="days on your diet goal" value={w.diet.on_goal_days} />
      </div>
      {w.weight && diff !== null && (
        <div className="relative z-30 mt-3 rounded-2xl bg-white/10 px-4 py-3">
          {showWeight ? (
            <div className="flex items-end justify-between">
              <div>
                <div className="text-2xl font-black">{diff > 0 ? "+" : ""}{diff} kg</div>
                <div className="text-xs font-semibold text-white/70">{w.weight.start} → {w.weight.end} kg</div>
              </div>
              <button data-noshare="1" onClick={(e) => { e.stopPropagation(); setShowWeight(false); }} className="text-xs text-white/70 underline">Hide</button>
            </div>
          ) : (
            <button data-noshare="1" onClick={(e) => { e.stopPropagation(); setShowWeight(true); }} className="w-full text-left text-sm font-semibold">
              🔒 Weight change is private. <span className="underline">Show it</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function TrophyCard({ w }: { w: WrappedData }) {
  const medals = w.medals.filter((m) => MEDAL_BY_KEY[m.key]);
  return (
    <div className="flex flex-1 flex-col justify-center">
      <Kicker>Trophies</Kicker>
      <Big value={medals.length} unit={medals.length === 1 ? "medal" : "medals"} />
      {medals.length > 0 && (
        <div className="mt-6 flex flex-wrap gap-3">
          {medals.slice(0, 8).map((m) => <MedalBadge key={m.key} def={MEDAL_BY_KEY[m.key]} tier={m.tier} size={58} shine />)}
        </div>
      )}
      {w.league_peak && (
        <div className="mt-8 flex items-center gap-4 rounded-3xl bg-white/10 p-4">
          <LeagueEmblem league={w.league_peak} size={64} />
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-white/60">Highest league</p>
            <p className="text-2xl font-black" style={{ color: LEAGUE_STYLE[w.league_peak].ink }}>{LEAGUE_STYLE[w.league_peak].name}</p>
          </div>
        </div>
      )}
    </div>
  );
}

function PersonaCard({ w }: { w: WrappedData }) {
  const p = personaFor(w);
  return (
    <div className="flex flex-1 flex-col items-center justify-center text-center">
      <Kicker>Your {w.period === "year" ? "year" : "month"} in one word</Kicker>
      <div className="wrap-pop my-6 flex h-40 w-40 items-center justify-center rounded-full text-[84px]"
        style={{ background: `radial-gradient(circle, ${p.b}aa, ${p.a}66 60%, transparent 70%)` }}>{p.emoji}</div>
      <h2 className="text-[44px] font-black leading-none">{p.title}</h2>
      <Line>{p.line}</Line>
    </div>
  );
}

function SummaryCard({ w }: { w: WrappedData }) {
  const { user, profile } = useApp();
  const p = personaFor(w);
  const nm = profile.display_name ?? profile.username ?? "You";
  return (
    <div className="flex flex-1 flex-col justify-center">
      <div className="rounded-[28px] bg-black/35 p-5 ring-1 ring-white/15 backdrop-blur">
        <div className="flex items-center gap-3">
          <FramedAvatar uid={user.id} url={profile.avatar_url} name={nm} size={52} accent={profile.accent} frame={profile.show_frame} />
          <div>
            <p className="text-lg font-black"><LookName uid={user.id}>{nm}</LookName></p>
            <p className="text-sm text-white/70">{p.emoji} {p.title}</p>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <Stat label="points" value={w.points.toLocaleString()} />
          <Stat label="prayers on time" value={w.prayers.on_time + w.prayers.jamaat} />
          <Stat label="deep work hours" value={Math.round(w.deep.minutes / 60)} />
          <Stat label={`day ${STREAK_LABEL[w.streak.category] ?? ""} streak`} value={w.streak.best} />
        </div>
        <p className="mt-5 text-center text-xs font-bold uppercase tracking-[0.3em] text-white/60">Ascend · {periodLabel(w)}</p>
      </div>
      <p className="mt-6 text-center text-lg font-semibold">{w.period === "year" ? "See you at the top next year." : "Next month, higher."}</p>
    </div>
  );
}

function yearCards(w: WrappedData, showWeight: boolean, setShowWeight: (v: boolean) => void): Card[] {
  const p = personaFor(w);
  return [
    { bg: grad("#4c1d95", "#db2777"), body: <Intro w={w} /> },
    { bg: grad("#1e3a8a", "#7c3aed"), body: <PointsCard w={w} /> },
    { bg: grad("#064e3b", "#14b8a6"), body: <SalahCard w={w} /> },
    { bg: grad("#0c4a6e", "#3b82f6"), body: <DeepCard w={w} /> },
    { bg: grad("#7c2d12", "#f97316"), body: <StreakCard w={w} /> },
    { bg: grad("#7f1d1d", "#e11d48"), body: <BodyCard w={w} showWeight={showWeight} setShowWeight={setShowWeight} /> },
    { bg: grad("#713f12", "#eab308"), body: <TrophyCard w={w} /> },
    { bg: grad(p.a, p.b), body: <PersonaCard w={w} /> },
    { bg: grad(p.a, p.b, "#0a0a0f"), body: <SummaryCard w={w} /> },
  ];
}

function monthCards(w: WrappedData): Card[] {
  const p = personaFor(w);
  return [
    { bg: grad("#1e3a8a", "#7c3aed"), body: <PointsCard w={w} /> },
    { bg: grad("#064e3b", "#14b8a6"), body: <MonthHabits w={w} /> },
    { bg: grad("#7c2d12", "#f97316"), body: <StreakCard w={w} /> },
    { bg: grad(p.a, p.b, "#0a0a0f"), body: <SummaryCard w={w} /> },
  ];
}

function MonthHabits({ w }: { w: WrappedData }) {
  return (
    <div className="flex flex-1 flex-col justify-center">
      <Kicker>Your habits</Kicker>
      <h2 className="mt-2 text-[44px] font-black leading-none">The month in numbers</h2>
      <div className="mt-8 grid grid-cols-2 gap-2.5">
        <Stat label="prayers on time" value={w.prayers.on_time + w.prayers.jamaat} />
        <Stat label="deep work hours" value={Math.round(w.deep.minutes / 60)} />
        <Stat label="gym visits" value={w.gym.visits} />
        <Stat label="nights asleep on time" value={w.sleep.on_time_days} />
        <Stat label="days on diet goal" value={w.diet.on_goal_days} />
        <Stat label="medals won" value={w.medals.length} />
      </div>
    </div>
  );
}
