"use client";

import { LookName, LookTitle, useLooks } from "@/components/Looks";
import { bannerBg } from "@/lib/shop";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { FramedAvatar, nameClass } from "@/components/Flair";
import { MedalBadge } from "@/components/MedalBadge";
import { Card } from "@/components/ui";
import { supabase } from "@/lib/supabase/client";
import { monthRange, weekRange } from "@/lib/day";
import { levelProgress } from "@/lib/levels";
import { ACCENTS, MEDALS, MEDAL_BY_KEY, medalTitle, tierName, type Medal } from "@/lib/medals";
import type { Profile } from "@/lib/types";

type Row = { user_id: string; total: number; xp: number };

export default function ProfilePage() {
  const { username } = useParams<{ username: string }>();
  const { user, today } = useApp();
  const looks = useLooks();
  const [p, setP] = useState<Profile | null | undefined>(undefined);
  const [week, setWeek] = useState<{ pts: number; rank: number; of: number } | null>(null);
  const [month, setMonth] = useState<{ pts: number; rank: number; of: number } | null>(null);
  const [xp, setXp] = useState(0);
  const [medals, setMedals] = useState<Medal[]>([]);
  const [seasons, setSeasons] = useState<{ month: string; rank: number }[]>([]);

  useEffect(() => {
    (async () => {
      const sb = supabase();
      const { data } = await sb.from("profiles").select("*").eq("username", username).maybeSingle();
      setP(data);
      if (!data) return;
      const { data: m } = await sb.from("medals").select("*").eq("user_id", data.id);
      setMedals((m ?? []) as Medal[]);
      const { data: sr } = await sb.from("season_results").select("month,rank").eq("user_id", data.id).order("month", { ascending: false });
      setSeasons((sr ?? []) as { month: string; rank: number }[]);
      const rank = async ([from, to]: [string, string]) => {
        const { data: rows } = await sb.rpc("leaderboard", { p_from: from, p_to: to });
        const list = (rows ?? []) as Row[];
        const i = list.findIndex((r) => r.user_id === data.id);
        if (i >= 0) setXp(list[i].xp);
        return i < 0 ? null : { pts: list[i].total, rank: i + 1, of: list.length };
      };
      setWeek(await rank(weekRange(today)));
      setMonth(await rank(monthRange(today)));
    })();
  }, [username, today]);

  const banner = looks.of(p?.id).banner;
  if (p === undefined) return <p className="text-zinc-500">Loading…</p>;
  if (!p) return <p>No one with that username.</p>;
  const lp = levelProgress(xp);
  const mine = p.id === user.id;
  const pinned = medals.filter((m) => m.pinned && MEDAL_BY_KEY[m.key]);
  const titleTier = medals.find((m) => m.key === p.custom_title_key)?.tier ?? null;
  const custom = medalTitle(p.custom_title_key, titleTier);
  const byKey = Object.fromEntries(medals.map((m) => [m.key, m]));

  return (
    <div className="space-y-4">
      <Card className="relative overflow-hidden text-center">
        {banner
          ? <div className="pointer-events-none absolute inset-x-0 top-0 h-28" style={{ background: bannerBg(banner), maskImage: "linear-gradient(#000 55%, transparent)", WebkitMaskImage: "linear-gradient(#000 55%, transparent)" }} />
          : <div className="pointer-events-none absolute inset-x-0 top-0 h-28 opacity-60"
              style={{ background: `radial-gradient(120% 100% at 50% 0%, ${(p.accent && ACCENTS[p.accent]) || "#7c83ff"}55, transparent 70%)` }} />}
        <div className="relative flex justify-center">
          <FramedAvatar uid={p.id} url={p.avatar_url} name={p.username ?? "?"} size={96} accent={p.accent} frame={p.show_frame} />
        </div>
        <h1 className="relative mt-3 text-2xl font-bold"><LookName uid={p.id} className={nameClass(lp.level)}>{p.display_name ?? p.username}</LookName></h1>
        <LookTitle uid={p.id} className="relative block text-sm" />
        <p className="relative text-sm text-zinc-400">@{p.username} · {p.gender === "female" ? "Female" : p.gender === "male" ? "Male" : ""}</p>
        <p className="mt-2 inline-block rounded-full bg-indigo-500/20 px-3 py-1 text-sm text-indigo-200">
          Level {lp.level} · {custom ?? lp.title}
        </p>
        {p.bio && <p className="mt-3 text-zinc-300">{p.bio}</p>}
        {pinned.length > 0 && (
          <div className="mt-4 flex justify-center gap-4">
            {pinned.map((m) => (
              <div key={m.key} className="w-20">
                <div className="flex justify-center"><MedalBadge def={MEDAL_BY_KEY[m.key]} tier={m.tier} size={56} shine /></div>
                <p className="mt-2 text-[11px] leading-tight text-zinc-300">{MEDAL_BY_KEY[m.key].name}</p>
              </div>
            ))}
          </div>
        )}
        {seasons.length > 0 && (
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            {seasons.map((x) => (
              <span key={x.month} className="rounded-full bg-white/[0.07] px-2 py-1 text-xs text-zinc-200">
                {["", "🥇", "🥈", "🥉"][x.rank]} {new Date(`${x.month}T00:00:00`).toLocaleString("en", { month: "short", year: "numeric" })}
              </span>
            ))}
          </div>
        )}
        {mine && <Link href="/settings" className="mt-3 block text-sm text-[#9aa0ff]">Edit profile</Link>}
      </Card>
      <div className="grid grid-cols-3 gap-3 text-center">
        <Card><p className="text-xs text-zinc-400">Total XP</p><p className="text-lg font-bold">{xp.toLocaleString()}</p></Card>
        <Card><p className="text-xs text-zinc-400">This week</p><p className="text-lg font-bold">{week ? `#${week.rank}` : "–"}</p><p className="text-xs text-zinc-500">{week?.pts ?? 0} pts</p></Card>
        <Card><p className="text-xs text-zinc-400">This season</p><p className="text-lg font-bold">{month ? `#${month.rank}` : "–"}</p><p className="text-xs text-zinc-500">{month?.pts ?? 0} pts</p></Card>
      </div>
      <Card>
        <div className="mb-3 flex items-center justify-between">
          <p className="font-semibold">Medals <span className="text-sm font-normal text-zinc-500">{medals.length}/{MEDALS.length}</span></p>
          {mine && <Link href="/achievements" className="text-sm text-[#9aa0ff]">All achievements ›</Link>}
        </div>
        <div className="grid grid-cols-3 gap-y-4">
          {MEDALS.map((d) => {
            const m = byKey[d.key];
            return (
              <div key={d.key} className="text-center">
                <div className="flex justify-center"><MedalBadge def={d} tier={m?.tier ?? 0} size={48} /></div>
                <p className={`mt-2 text-[11px] leading-tight ${m ? "text-zinc-200" : "text-zinc-600"}`}>{d.name}</p>
                {m && <p className="text-[10px] text-zinc-500">{tierName(d, m.tier)}</p>}
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
