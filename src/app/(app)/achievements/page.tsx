"use client";

import { MyFlame } from "@/components/Looks";
import { useCallback, useEffect, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { MedalBadge } from "@/components/MedalBadge";
import { Card, PageTitle } from "@/components/ui";
import { supabase } from "@/lib/supabase/client";
import { MEDALS, STREAK_LABELS, tierName, type Medal, type MedalDef, type StreakRow } from "@/lib/medals";

export default function Achievements() {
  const { user, profile } = useApp();
  const [medals, setMedals] = useState<Record<string, Medal>>({});
  const [streaks, setStreaks] = useState<StreakRow[]>([]);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const sb = supabase();
    const [m, s, fajr, dw] = await Promise.all([
      sb.from("medals").select("*").eq("user_id", user.id),
      sb.rpc("my_streaks"),
      sb.from("prayer_logs").select("day", { count: "exact", head: true })
        .eq("prayer", "fajr").in("status", ["on_time", "jamaat"]),
      sb.from("deep_work_sessions").select("day,minutes,source,ended_at"),
    ]);
    setMedals(Object.fromEntries(((m.data ?? []) as Medal[]).map((x) => [x.key, x])));
    const rows = (s.data ?? []) as StreakRow[];
    setStreaks(rows);
    const perDay: Record<string, number> = {};
    let total = 0;
    for (const d of (dw.data ?? []) as { day: string; minutes: number; source: string; ended_at: string | null }[]) {
      if (d.source !== "manual" && !d.ended_at) continue;
      perDay[d.day] = (perDay[d.day] ?? 0) + d.minutes;
      total += d.minutes;
    }
    setProgress({
      ...Object.fromEntries(rows.map((r) => [`streak_${r.category}`, r.best])),
      fajr_warrior: fajr.count ?? 0,
      deep_diver: Math.floor(total / 60),
      marathon_mind: Math.max(0, ...Object.values(perDay)),
    });
  }, [user.id]);
  useEffect(() => { load(); }, [load]);

  async function togglePin(key: string, pinned: boolean) {
    setError(null);
    const { error: e } = await supabase().from("medals").update({ pinned: !pinned }).eq("user_id", user.id).eq("key", key);
    if (e) setError(e.message.includes("up to 3") ? "You can pin up to 3 medals. Unpin one first." : e.message);
    load();
  }

  const earned = MEDALS.filter((d) => medals[d.key]).length;
  const freezes = streaks[0]?.freezes ?? 0;

  return (
    <div className="space-y-4">
      <PageTitle title="Achievements" back={`/u/${profile.username}`} />

      <Card>
        <div className="mb-3 flex items-center justify-between">
          <p className="font-semibold">Streaks</p>
          <p className="text-sm text-sky-300">🧊 {freezes}/3 freezes</p>
        </div>
        <div className="space-y-2">
          {streaks.map((r) => (
            <div key={r.category} className="flex items-center justify-between text-sm">
              <span className="text-zinc-300">{STREAK_LABELS[r.category]}</span>
              <span className="tabular-nums">
                <span className={r.current ? "font-bold text-orange-300" : "text-zinc-500"}><MyFlame /> {r.current}</span>
                <span className="ml-3 text-zinc-500">best {r.best}</span>
              </span>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-zinc-500">
          Earn a freeze when any streak reaches 7 days and another at 14. Hold up to 3. A freeze saves yesterday if you missed it.
        </p>
      </Card>

      <div className="flex items-baseline justify-between">
        <p className="font-semibold">Medal cabinet</p>
        <p className="text-sm text-zinc-400">{earned}/{MEDALS.length} earned · tap ☆ to pin (max 3)</p>
      </div>
      {error && <p className="text-sm text-red-400">{error}</p>}
      <div className="space-y-3">
        {MEDALS.map((d) => <MedalRow key={d.key} def={d} medal={medals[d.key]} value={progress[d.key] ?? 0} onPin={togglePin} />)}
      </div>
    </div>
  );
}

function MedalRow({ def, medal, value, onPin }: {
  def: MedalDef; medal?: Medal; value: number; onPin: (key: string, pinned: boolean) => void;
}) {
  const tier = medal?.tier ?? 0;
  const v = Math.max(value, medal?.value ?? 0);
  const next = def.thresholds[tier];
  const prev = tier ? def.thresholds[tier - 1] : 0;
  const pct = next ? Math.min(1, Math.max(0, (v - prev) / (next - prev))) : 1;
  return (
    <Card className="flex items-center gap-4">
      <div className="relative">
        <MedalBadge def={def} tier={tier} shine={!!medal} />
        {medal && Date.now() - new Date(medal.upgraded_at).getTime() < 86400_000 && (
          <span className="pop absolute -right-2 -top-1 rounded-full bg-gradient-to-r from-amber-300 to-yellow-400 px-1.5 text-[10px] font-bold text-black">NEW</span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="font-semibold">{def.name}</p>
          {tier > 0 && <span className="text-xs text-zinc-400">{tierName(def, tier)}</span>}
        </div>
        <p className="text-xs text-zinc-400">{def.about}</p>
        <div className="mt-2 h-1.5 rounded-full bg-white/[0.07]">
          <div className="h-1.5 rounded-full bg-gradient-to-r from-amber-300 to-yellow-500 transition-[width] duration-700" style={{ width: `${Math.round(pct * 100)}%` }} />
        </div>
        <p className="mt-1 text-[11px] text-zinc-500">
          {def.key === "season_podium" && tier === 2 ? "Win 3 seasons for Gold" : next ? `${v} / ${next} ${def.unit} for ${tierName(def, tier + 1)}` : `Maxed out · ${v} ${def.unit}`}
        </p>
      </div>
      {medal && (
        <button onClick={() => onPin(def.key, medal.pinned)} aria-label={medal.pinned ? "Unpin" : "Pin"}
          className={`text-xl ${medal.pinned ? "text-amber-300" : "text-zinc-600"}`}>
          {medal.pinned ? "★" : "☆"}
        </button>
      )}
    </Card>
  );
}
