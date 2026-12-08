"use client";

import { useCallback, useEffect, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { TeamChip } from "@/components/Teams";
import { FramedAvatar } from "@/components/Flair";
import { Button, Card, ErrorText, Select } from "@/components/ui";
import { supabase } from "@/lib/supabase/client";
import { addDays, prettyDay } from "@/lib/day";
import { KIND_LABEL, METRICS, whoName, type Who } from "@/lib/social";

type Challenge = {
  id: string; kind: "individual" | "unison" | "duo"; title: string; description: string | null; metric: string;
  target: number | null; reward: number; start_day: string; end_day: string; status: "active" | "done"; started: boolean;
  my_value: number | null; my_won?: boolean | null; winners?: Who[]; team_value?: number; contributors?: number;
  members?: (Who & { done: boolean })[];
  pairs?: { pair_no: number; rank: number; mine: boolean; avg: number | null; members: Who[] }[];
};
type Rivalry = {
  id: string; week_start: string; status: "pending" | "active" | "done"; incoming: boolean; them: Who;
  my_pts: number; their_pts: number; won: boolean | null; tie: boolean;
};
type Rivals = { level: number; this_week: string; wins: number; rivalries: Rivalry[] };

export default function Compete() {
  const { user, today } = useApp();
  const [challenges, setChallenges] = useState<Challenge[] | null>(null);
  const [rivals, setRivals] = useState<Rivals | null>(null);
  const [team, setTeam] = useState<Who[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const sb = supabase();
    const [c, r, t] = await Promise.all([
      sb.rpc("challenges_overview"), sb.rpc("rivals_overview"),
      sb.rpc("team_people"),
    ]);
    if (c.error) setError(c.error.message);
    setChallenges((c.data ?? []) as Challenge[]);
    setRivals(r.data as Rivals);
    setTeam(((t.data ?? []) as (Who & { onboarded: boolean })[]).filter((w) => w.id !== user.id && w.onboarded));
  }, [user.id]);
  useEffect(() => { load(); }, [load]);

  async function call(fn: string, args: Record<string, unknown>) {
    setError(null);
    const { error: e } = await supabase().rpc(fn, args);
    if (e) setError(e.message);
    load();
  }

  const active = (challenges ?? []).filter((c) => c.status === "active");
  const done = (challenges ?? []).filter((c) => c.status === "done");

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[32px] font-bold leading-tight">Compete</h1>
        <TeamChip />
      </div>
      <ErrorText error={error} />

      <h2 className="font-semibold">Challenges</h2>
      {challenges && !active.length && <Card className="text-sm text-zinc-400">No active challenges. Your admin starts them.</Card>}
      {active.map((c) => <ChallengeCard key={c.id} c={c} today={today} />)}

      {rivals && <RivalSection r={rivals} team={team} call={call} />}

      {done.length > 0 && <h2 className="pt-2 font-semibold">Recent results</h2>}
      {done.map((c) => <ChallengeCard key={c.id} c={c} today={today} />)}
    </div>
  );
}

function fmt(v: number | null | undefined, metric: string) {
  if (v == null) return "–";
  return `${Number(v).toLocaleString(undefined, { maximumFractionDigits: 1 })} ${METRICS[metric]?.unit ?? ""}`;
}

function Bar({ pct }: { pct: number }) {
  return (
    <div className="h-2 rounded-full bg-white/[0.07]">
      <div className="h-2 rounded-full bg-gradient-to-r from-[#7c83ff] to-[#c58bff] transition-[width] duration-700" style={{ width: `${Math.round(Math.min(1, Math.max(0, pct)) * 100)}%` }} />
    </div>
  );
}

function ChallengeCard({ c, today }: { c: Challenge; today: string }) {
  const daysLeft = Math.round((new Date(c.end_day).getTime() - new Date(today).getTime()) / 86400000) + 1;
  const when = c.status === "done" ? `Ended ${prettyDay(c.end_day)}`
    : !c.started ? `Starts ${prettyDay(c.start_day)}`
    : daysLeft <= 1 ? "Last day" : `${daysLeft} days left`;
  return (
    <Card className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs uppercase tracking-wide text-indigo-300">{KIND_LABEL[c.kind]} · {METRICS[c.metric]?.label}</p>
          <p className="text-lg font-semibold">{c.title}</p>
          {c.description && <p className="text-sm text-zinc-400">{c.description}</p>}
        </div>
        {c.reward > 0 && <span className="whitespace-nowrap rounded-full bg-amber-400/15 px-2 py-1 text-xs font-semibold text-amber-300">+{c.reward}</span>}
      </div>
      <p className="text-xs text-zinc-500">{prettyDay(c.start_day)} to {prettyDay(c.end_day)} · {when}</p>

      {c.status === "done" ? (
        <div className="text-sm">
          {c.my_won === true && <p className="font-semibold text-emerald-300">You won{c.reward ? ` +${c.reward} points` : ""} 🎉</p>}
          {c.my_won === false && <p className="text-zinc-400">Not this time. You got {fmt(c.my_value, c.metric)}.</p>}
          {c.kind === "unison" && <p className="text-zinc-400">Team total {fmt(c.team_value, c.metric)} of {fmt(c.target, c.metric)}</p>}
          {!!c.winners?.length && c.kind !== "unison" && (
            <p className="mt-1 text-zinc-400">Winners: {c.winners.map(whoName).join(", ")}</p>
          )}
        </div>
      ) : c.kind === "individual" ? (
        <>
          <div>
            <div className="mb-1 flex justify-between text-sm"><span>You</span><span>{fmt(c.my_value, c.metric)} / {fmt(c.target, c.metric)}</span></div>
            <Bar pct={(c.my_value ?? 0) / (c.target ?? 1)} />
          </div>
          <div className="flex flex-wrap gap-2">
            {c.members?.map((m) => (
              <span key={m.id} className={`rounded-full px-2 py-1 text-xs ${m.done ? "bg-emerald-500/15 text-emerald-300" : "bg-white/[0.07] text-zinc-400"}`}>
                {m.done ? "✓ " : ""}{whoName(m)}
              </span>
            ))}
          </div>
        </>
      ) : c.kind === "unison" ? (
        <div>
          <div className="mb-1 flex justify-between text-sm"><span>Team</span><span>{fmt(c.team_value, c.metric)} / {fmt(c.target, c.metric)}</span></div>
          <Bar pct={(c.team_value ?? 0) / (c.target ?? 1)} />
          <p className="mt-1 text-xs text-zinc-500">You&apos;ve added {fmt(c.my_value, c.metric)}. Everyone gets the reward if the team gets there.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {c.pairs?.map((p) => (
            <div key={p.pair_no} className={`flex items-center gap-3 rounded-xl px-3 py-2 ${p.mine ? "bg-indigo-500/15 ring-1 ring-indigo-500/40" : "bg-white/[0.05]"}`}>
              <span className="w-6 font-bold text-zinc-300">#{p.rank}</span>
              <span className="flex -space-x-2">
                {p.members.map((m) => <FramedAvatar key={m.id} uid={m.id} url={m.avatar_url} name={m.username} size={28} />)}
              </span>
              <span className="flex-1 text-sm">{p.members.map(whoName).join(" & ")}</span>
              {p.mine && <span className="text-xs text-zinc-300">{fmt(p.avg, c.metric)} avg</span>}
            </div>
          ))}
          <p className="text-xs text-zinc-500">Pairs are ranked by their average per person. Only your pair&apos;s number is shown to you.</p>
        </div>
      )}
    </Card>
  );
}

function RivalSection({ r, team, call }: { r: Rivals; team: Who[]; call: (fn: string, a: Record<string, unknown>) => void }) {
  const [pick, setPick] = useState("");
  const [next, setNext] = useState(false);
  const live = r.rivalries.filter((x) => x.status !== "done");
  const past = r.rivalries.filter((x) => x.status === "done");
  const locked = r.level < 5;

  return (
    <Card className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="font-semibold">Rivals ⚔️</p>
        <p className="text-xs text-zinc-400">{r.wins} win{r.wins === 1 ? "" : "s"}</p>
      </div>
      <p className="text-xs text-zinc-500">One teammate, one week, most points wins +50. Both must agree.</p>

      {live.map((x) => (
        <div key={x.id} className="rounded-xl bg-white/[0.05] p-3 text-sm">
          <div className="flex items-center gap-3">
            <FramedAvatar uid={x.them.id} url={x.them.avatar_url} name={x.them.username} size={32} accent={x.them.accent} frame={x.them.show_frame} />
            <div className="flex-1">
              <p className="font-semibold">{whoName(x.them)}</p>
              <p className="text-xs text-zinc-400">Week of {prettyDay(x.week_start)} to {prettyDay(addDays(x.week_start, 6))}</p>
            </div>
            {x.status === "active" && <p className="font-bold tabular-nums">{x.my_pts} <span className="text-zinc-500">vs</span> {x.their_pts}</p>}
          </div>
          {x.status === "pending" && (
            <div className="mt-2 flex items-center justify-end gap-2">
              {x.incoming ? (
                <>
                  <span className="mr-auto text-xs text-amber-300">Challenged you</span>
                  <Button variant="ghost" className="px-3 py-1" onClick={() => call("rival_respond", { p_id: x.id, p_accept: false })}>Decline</Button>
                  <Button className="px-3 py-1" onClick={() => call("rival_respond", { p_id: x.id, p_accept: true })}>Accept</Button>
                </>
              ) : (
                <>
                  <span className="mr-auto text-xs text-zinc-400">Waiting for them</span>
                  <Button variant="ghost" className="px-3 py-1" onClick={() => call("rival_cancel", { p_id: x.id })}>Cancel</Button>
                </>
              )}
            </div>
          )}
        </div>
      ))}

      {locked ? (
        <p className="rounded-xl bg-white/[0.05] p-3 text-sm text-zinc-400">🔒 Sending a rival challenge unlocks at level 5. You can still accept one.</p>
      ) : (
        <div className="space-y-2">
          <Select value={pick} onChange={(e) => setPick(e.target.value)}>
            <option value="">Pick a teammate…</option>
            {team.map((w) => <option key={w.id} value={w.id}>{whoName(w)}</option>)}
          </Select>
          <div className="flex gap-2">
            {[false, true].map((n) => (
              <button key={String(n)} type="button" onClick={() => setNext(n)}
                className={`flex-1 rounded-xl py-2 text-sm ${next === n ? "bg-gradient-to-b from-[#8b91ff] to-[#6a63f5] text-white shadow-[0_4px_14px_-4px_rgba(124,131,255,0.6)]" : "bg-white/[0.06] text-zinc-300"}`}>
                {n ? "Next week" : "This week"}
              </button>
            ))}
          </div>
          <Button className="w-full" disabled={!pick} onClick={() => { call("rival_invite", { p_opponent: pick, p_next_week: next }); setPick(""); }}>
            Send challenge
          </Button>
        </div>
      )}

      {past.length > 0 && (
        <div className="space-y-1 pt-1">
          <p className="text-xs uppercase tracking-wide text-zinc-500">Past weeks</p>
          {past.map((x) => (
            <p key={x.id} className="flex justify-between text-sm">
              <span>{x.tie ? "🤝 Tied" : x.won ? "🏆 Beat" : "Lost to"} {whoName(x.them)}</span>
              <span className="tabular-nums text-zinc-400">{x.my_pts}–{x.their_pts}</span>
            </p>
          ))}
        </div>
      )}
    </Card>
  );
}
