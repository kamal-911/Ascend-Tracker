"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { Card, Segmented } from "@/components/ui";
import { TeamChip } from "@/components/Teams";
import { LookName, LookTitle } from "@/components/Looks";
import { FramedAvatar, nameClass } from "@/components/Flair";
import { LeagueBoard } from "@/components/LeagueBoard";
import { medalTitle } from "@/lib/medals";
import { supabase } from "@/lib/supabase/client";
import { addDays, monthRange, prettyDay, weekRange } from "@/lib/day";
import { levelFromXp, titleFor } from "@/lib/levels";

type Row = {
  user_id: string; username: string; display_name: string | null; avatar_url: string | null;
  prayer: number; deep_work: number; sleep: number; gym: number; diet: number; weight: number;
  perfect_days: number; total: number; xp: number;
  accent: string | null; show_frame: boolean; custom_title_key: string | null; custom_title_tier: number | null;
};

const PERIODS = ["week", "month", "all"] as const;
const CATS = [
  ["total", "Overall"], ["prayer", "Salah"], ["deep_work", "Deep work"], ["sleep", "Sleep"], ["gym", "Gym"], ["diet", "Diet"],
] as const;

export default function Leaderboard() {
  const { user, today } = useApp();
  const [period, setPeriod] = useState<(typeof PERIODS)[number]>("week");
  const [cat, setCat] = useState<(typeof CATS)[number][0]>("total");
  const [rows, setRows] = useState<Row[]>([]);
  const [view, setView] = useState<"league" | "ranks">("league");
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("tab") === "ranks") setView("ranks");
  }, []);

  const [from, to] = period === "week" ? weekRange(today) : period === "month" ? monthRange(today) : ["2000-01-01", "2999-12-31"];

  useEffect(() => {
    supabase().rpc("leaderboard", { p_from: from, p_to: to }).then(({ data }: { data: Row[] | null }) => setRows(data ?? []));
  }, [from, to]);

  const sorted = [...rows].sort((a, b) => (b[cat] as number) - (a[cat] as number));
  // Results are final once the last day of the period can no longer be edited.
  const value = (r: Row) => (period === "all" && cat === "total" ? r.xp : (r[cat] as number));
  const provisional = period !== "all" && addDays(to, 1) >= today;

  return (
    <div>
      <div className="mb-5 flex items-center justify-between gap-3">
        <h1 className="text-[32px] font-bold leading-tight">Leaderboard</h1>
        <TeamChip />
      </div>
      <div className="mb-3">
        <Segmented value={view} onChange={setView} options={[["league", "My league"], ["ranks", "Rankings"]]} />
      </div>
      {view === "league" ? <LeagueBoard me={user.id} today={today} /> : <>
      <div className="mb-3">
        <Segmented value={period} onChange={setPeriod}
          options={PERIODS.map((p) => [p, p === "week" ? "This week" : p === "month" ? "Season" : "All time"] as [(typeof PERIODS)[number], string])} />
      </div>
      <div className="no-scrollbar mb-3 flex gap-2 overflow-x-auto pb-1">
        {CATS.map(([k, label]) => (
          <button key={k} onClick={() => setCat(k)}
            className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium transition ${cat === k ? "bg-white text-black" : "bg-white/[0.06] text-zinc-300 ring-1 ring-white/10"}`}>
            {label}
          </button>
        ))}
      </div>
      {period !== "all" && (
        <p className="mb-3 text-xs text-zinc-500">
          {prettyDay(from)} to {prettyDay(to)}{provisional ? " · provisional until late logging closes" : " · final"}
        </p>
      )}
      {sorted.length >= 3 && <Podium rows={sorted.slice(0, 3)} value={value} me={user.id} />}
      <div className="space-y-2">
        {sorted.map((r, i) => i < 3 && sorted.length >= 3 ? null : (() => {
          const lvl = levelFromXp(r.xp);
          return (
            <Link key={r.user_id} href={`/u/${r.username}`}>
              <Card className={`flex items-center gap-3 ${r.user_id === user.id ? "ring-[#7c83ff]/60" : ""}`}>
                <span className={`w-6 text-center font-bold ${i === 0 ? "text-amber-300" : i === 1 ? "text-zinc-300" : i === 2 ? "text-orange-400" : "text-zinc-500"}`}>{i + 1}</span>
                <FramedAvatar uid={r.user_id} url={r.avatar_url} name={r.username} accent={r.accent} frame={r.show_frame} />
                <div className="flex-1">
                  <p className="font-semibold"><LookName uid={r.user_id} className={nameClass(lvl)}>{r.display_name ?? r.username}</LookName></p>
                  <p className="text-xs text-zinc-400">Lv {lvl} · <LookTitle uid={r.user_id} fallback={medalTitle(r.custom_title_key, r.custom_title_tier) ?? titleFor(lvl)} />{r.perfect_days ? ` · ${r.perfect_days} perfect` : ""}</p>
                </div>
                <span className="font-bold tabular-nums">{value(r).toLocaleString()}</span>
              </Card>
            </Link>
          );
        })())}
        {!sorted.length && <p className="text-sm text-zinc-500">No one here yet.</p>}
      </div>
      </>}
    </div>
  );
}

function Podium({ rows, value, me }: { rows: Row[]; value: (r: Row) => number; me: string }) {
  // 2nd, 1st, 3rd from left to right.
  const order = [1, 0, 2];
  const H = [124, 92, 72]; // by rank: 1st tallest
  const M = ["🥇", "🥈", "🥉"];
  const C = ["from-amber-300/40 to-amber-500/10", "from-zinc-200/30 to-zinc-400/10", "from-orange-400/35 to-orange-600/10"];
  return (
    <div className="mb-4 mt-2 grid grid-cols-3 items-end gap-2">
      {order.map((i) => {
        const r = rows[i];
        return (
          <Link key={r.user_id} href={`/u/${r.username}`} className="flex flex-col items-center">
            <div className={i === 0 ? "pop" : ""}>
              <FramedAvatar uid={r.user_id} url={r.avatar_url} name={r.username} size={i === 0 ? 64 : 52} accent={r.accent} frame={r.show_frame} />
            </div>
            <p className={`mt-1.5 max-w-full truncate text-sm font-semibold ${r.user_id === me ? "text-[#b4b8ff]" : ""} `}><LookName uid={r.user_id} className={nameClass(levelFromXp(r.xp))}>{r.display_name ?? r.username}</LookName></p>
            <p className="text-xs tabular-nums text-zinc-400">{value(r).toLocaleString()}</p>
            <div className={`mt-2 flex w-full items-start justify-center rounded-t-2xl bg-gradient-to-b ${C[i]} pt-2 text-2xl ring-1 ring-white/10`} style={{ height: H[i] }}>
              {M[i]}
            </div>
          </Link>
        );
      })}
    </div>
  );
}
