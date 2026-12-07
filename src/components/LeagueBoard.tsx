"use client";

import { LookName } from "@/components/Looks";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Card } from "@/components/ui";
import { FramedAvatar } from "@/components/Flair";
import { LeagueCard } from "@/components/LeagueCard";
import { supabase } from "@/lib/supabase/client";
import { LEAGUE_STYLE, type League, type LeagueStatus } from "@/lib/leagues";

type Row = { user_id: string; username: string; display_name: string | null; avatar_url: string | null; accent: string | null; show_frame: boolean; league: League; week_pts: number };

/** Everyone in my league this week, marked by whether they'd move up, stay or drop. */
export function LeagueBoard({ me, today }: { me: string; today: string }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [st, setSt] = useState<LeagueStatus | null>(null);
  useEffect(() => {
    const sb = supabase();
    sb.rpc("league_board").then(({ data }: { data: Row[] | null }) => setRows(data ?? []));
    sb.rpc("league_status").then(({ data }: { data: LeagueStatus[] | null }) => setSt(data?.[0] ?? null));
  }, []);

  const zone = (pts: number) =>
    st?.up != null && pts >= st.up ? "up" : st?.stay != null && pts < st.stay ? "down" : "stay";

  return (
    <div className="space-y-3">
      <LeagueCard today={today} />
      {st && (
        <p className="px-1 text-xs text-zinc-500">
          Everyone in {LEAGUE_STYLE[st.league].name} this week.
          {st.up != null && <> <span className="text-emerald-300">▲ {st.up}+</span> moves up.</>}
          {st.stay != null && <> <span className="text-red-300">▼ under {st.stay}</span> drops.</>}
        </p>
      )}
      <div className="space-y-2">
        {rows.map((r, i) => {
          const z = zone(r.week_pts);
          return (
            <Link key={r.user_id} href={`/u/${r.username}`}>
              <Card className={`flex items-center gap-3 ${r.user_id === me ? "ring-[#7c83ff]/60" : ""} ${z === "up" ? "!ring-emerald-400/40" : z === "down" ? "!ring-red-400/40" : ""}`}>
                <span className="w-6 text-center font-bold text-zinc-500">{i + 1}</span>
                <FramedAvatar uid={r.user_id} url={r.avatar_url} name={r.username} accent={r.accent} frame={r.show_frame} />
                <p className="flex-1 font-semibold"><LookName uid={r.user_id}>{r.display_name ?? r.username}</LookName></p>
                <span className={`text-xs font-bold ${z === "up" ? "text-emerald-300" : z === "down" ? "text-red-300" : "text-zinc-500"}`}>
                  {z === "up" ? "▲" : z === "down" ? "▼" : "•"}
                </span>
                <span className="w-12 text-right font-bold tabular-nums">{r.week_pts}</span>
              </Card>
            </Link>
          );
        })}
        {!rows.length && <p className="text-sm text-zinc-500">No one here yet.</p>}
      </div>
    </div>
  );
}
