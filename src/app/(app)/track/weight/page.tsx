"use client";

import { useCallback, useEffect, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { Button, Card, ErrorText, Input, Label, PageTitle } from "@/components/ui";
import { supabase } from "@/lib/supabase/client";
import { addDays, prettyDay, weekRange } from "@/lib/day";
import { WEIGHT_PTS, weightRule } from "@/lib/goals";

type W = { day: string; kg: number };
type Week = { start: string; day: string; kg: number };

/** The week's weigh-in is its first entry (that is the one that scores). */
function byWeek(rows: W[]): Week[] {
  const m = new Map<string, W>();
  for (const r of rows) {
    const s = weekRange(r.day)[0];
    const cur = m.get(s);
    if (!cur || r.day < cur.day) m.set(s, r);
  }
  return [...m.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([start, r]) => ({ start, day: r.day, kg: Number(r.kg) }));
}

function short(key: string) {
  return prettyDay(key).replace(/^\w+,\s*/, "");
}

function Chart({ data }: { data: Week[] }) {
  if (data.length < 2) return <p className="text-sm text-zinc-500">Weigh in for two weeks to see your trend.</p>;
  const w = 320, h = 130, pad = 22;
  const kgs = data.map((d) => d.kg);
  const min = Math.min(...kgs) - 0.5, max = Math.max(...kgs) + 0.5;
  const pts = data.map((d, i) => [
    pad + (i / (data.length - 1)) * (w - 2 * pad),
    pad + (1 - (d.kg - min) / (max - min)) * (h - 2 * pad - 14),
  ]);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full">
      <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke="#9aa0ff" strokeWidth="2.5" strokeLinejoin="round" />
      {pts.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="4" fill="#0b0b12" stroke="#9aa0ff" strokeWidth="2" />
          <text x={x} y={h - 2} textAnchor="middle" fontSize="10" fill="#71717a">{short(data[i].start)}</text>
        </g>
      ))}
    </svg>
  );
}

export default function Weight() {
  const { user, settings, today } = useApp();
  const [pts, setPts] = useState(0);
  const [kg, setKg] = useState("");
  const [rows, setRows] = useState<W[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [mon, sun] = weekRange(today);

  const load = useCallback(async () => {
    const { data } = await supabase().from("weight_logs").select("day,kg").order("day", { ascending: false }).limit(120);
    setRows((data ?? []).reverse());
  }, []);
  useEffect(() => { load(); }, [load]);

  const weeks = byWeek(rows);
  const thisWeek = weeks.find((w) => w.start === mon);
  const prev = [...weeks].reverse().find((w) => w.start < mon);
  const change = thisWeek && prev ? thisWeek.kg - prev.kg : null;
  const rule = weightRule(settings.goal);
  const lastLabel = prev && prev.start === addDays(mon, -7) ? "last week" : prev ? `${short(prev.day)}` : "";

  useEffect(() => {
    if (!thisWeek) return setPts(0);
    supabase().from("daily_scores").select("weight_pts").eq("user_id", user.id).eq("day", thisWeek.day).maybeSingle()
      .then(({ data }: { data: { weight_pts: number } | null }) => setPts(data?.weight_pts ?? 0));
  }, [thisWeek?.day, thisWeek?.kg]); // eslint-disable-line react-hooks/exhaustive-deps

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const v = Number(kg);
    if (!v) return;
    const { error } = await supabase().from("weight_logs").upsert({ user_id: user.id, day: thisWeek?.day ?? today, kg: v });
    if (error) return setError(error.message);
    setKg("");
    load();
  }

  return (
    <div className="space-y-4">
      <PageTitle title="Weight" back="/" />
      <p className="-mt-3 text-sm text-zinc-400">Weigh in once a week, any day Monday to Sunday. Only you can see this.</p>
      {rule
        ? <p className="rounded-2xl bg-white/[0.05] px-3 py-2 text-sm text-zinc-300">🎯 {rule} for <b className="text-white">+{WEIGHT_PTS} pts</b>. Logging alone earns nothing.</p>
        : <p className="rounded-2xl bg-amber-300/10 px-3 py-2 text-sm text-amber-200">Set your goal in Settings to earn weight points.</p>}

      <Card className={thisWeek && pts > 0 ? "ring-emerald-400/30 bg-emerald-400/[0.06]" : ""}>
        <div className="flex items-center justify-between">
          <Label>This week · {short(mon)} – {short(sun)}</Label>
          {thisWeek
            ? pts > 0
              ? <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 text-[11px] font-bold text-emerald-300">✓ On track · +{pts} pts</span>
              : <span className="rounded-full bg-white/[0.08] px-2 py-0.5 text-[11px] font-bold text-zinc-300">✓ Logged · 0 pts</span>
            : <span className="rounded-full bg-amber-300/15 px-2 py-0.5 text-[11px] font-bold text-amber-200">Due by Sunday</span>}
        </div>
        {thisWeek ? (
          <div className="mt-1">
            <p className="text-[40px] font-bold leading-none tabular-nums display">{thisWeek.kg.toFixed(1)}<span className="ml-1 text-lg font-semibold text-zinc-400">kg</span></p>
            {change !== null && (
              <p className={`mt-2 text-sm font-medium ${pts > 0 ? "text-emerald-300" : "text-amber-200"}`}>
                {change > 0 ? "▲" : change < 0 ? "▼" : "•"} {Math.abs(change).toFixed(1)} kg vs {lastLabel}
              </p>
            )}
            {!prev && <p className="mt-2 text-sm text-zinc-400">First weigh-in. This sets your starting point.</p>}
            <p className="mt-3 text-xs text-zinc-500">Next weigh-in opens Monday. You can still correct this week&apos;s number below.</p>
          </div>
        ) : (
          <p className="mt-1 text-sm text-zinc-300">Step on the scale once this week, ideally the same morning each week.</p>
        )}
        <form onSubmit={save} className="mt-4 flex gap-2">
          <Input type="number" step="0.1" value={kg} onChange={(e) => setKg(e.target.value)} placeholder={thisWeek ? "Correct kg" : "kg"} />
          <Button>{thisWeek ? "Update" : "Save"}</Button>
        </form>
        <ErrorText error={error} />
      </Card>

      <Card>
        <Label>Weekly trend</Label>
        <Chart data={weeks.slice(-12)} />
      </Card>
    </div>
  );
}
