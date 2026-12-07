"use client";

import { MyFlame } from "@/components/Looks";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Card } from "@/components/ui";
import { supabase } from "@/lib/supabase/client";
import { STREAK_LABELS, type StreakRow } from "@/lib/medals";

/** Today's streaks, freeze count, and a one-tap rescue for yesterday's misses. */
export function StreaksCard({ refreshKey }: { refreshKey?: unknown }) {
  const [rows, setRows] = useState<StreakRow[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error: e } = await supabase().rpc("my_streaks");
    if (e) setError(e.message); else setRows((data ?? []) as StreakRow[]);
  }, []);
  useEffect(() => { load(); }, [load, refreshKey]);

  async function freeze(cat: string) {
    setBusy(cat); setError(null);
    const { error: e } = await supabase().rpc("use_freeze", { p_category: cat });
    if (e) setError(e.message);
    await load();
    setBusy(null);
  }

  if (!rows) return null;
  const freezes = rows[0]?.freezes ?? 0;
  const rescues = rows.filter((r) => r.yesterday === "miss" && r.rescue > 0);

  return (
    <Card>
      <div className="mb-2 flex items-center justify-between">
        <p className="text-sm font-semibold">Streaks</p>
        <Link href="/achievements" className="text-xs text-zinc-400">
          🧊 {freezes}/3 freezes · Medals ›
        </Link>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {rows.map((r) => (
          <div key={r.category}
            className={`rounded-xl px-2 py-2 text-center ${r.current > 0 ? "bg-orange-500/15" : "bg-white/[0.07]"}`}>
            <p className={`text-lg font-bold tabular-nums ${r.current > 0 ? "text-orange-300" : "text-zinc-500"}`}>
              {r.current > 0 ? <MyFlame /> : ""}{r.current}
            </p>
            <p className="text-[11px] text-zinc-400">{STREAK_LABELS[r.category]}</p>
          </div>
        ))}
      </div>
      {rescues.map((r) => (
        <div key={r.category} className="mt-3 flex items-center gap-3 rounded-xl bg-sky-500/10 px-3 py-2 text-sm">
          <p className="flex-1 text-sky-200">
            Yesterday broke your {r.rescue}-day {STREAK_LABELS[r.category]} streak.
          </p>
          <button disabled={!freezes || busy !== null} onClick={() => freeze(r.category)}
            className="rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40">
            {busy === r.category ? "…" : freezes ? "Use freeze" : "No freezes"}
          </button>
        </div>
      ))}
      {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
    </Card>
  );
}
