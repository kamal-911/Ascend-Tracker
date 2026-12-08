"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { supabase } from "@/lib/supabase/client";
import type { MyTeam } from "@/lib/teams";
import { ErrorText } from "@/components/ui";

/** Rounded tile with the team's emoji (or first letter) on its color. */
export function TeamMark({ name, icon, color, size = 30 }: { name: string; icon: string; color: string; size?: number }) {
  return (
    <span className="inline-flex shrink-0 items-center justify-center font-extrabold text-white"
      style={{ width: size, height: size, borderRadius: size * 0.32, background: color, fontSize: size * (icon ? 0.52 : 0.5) }}>
      {icon || name.slice(0, 1).toUpperCase()}
    </span>
  );
}

export function useMyTeams() {
  const [teams, setTeams] = useState<MyTeam[] | null>(null);
  const load = () => supabase().rpc("my_teams").then(({ data }: { data: MyTeam[] | null }) => setTeams(data ?? []));
  useEffect(() => { load(); }, []);
  return { teams, reload: load };
}

/** Chip in page headers. Shows the current team and opens the switcher. */
export function TeamChip() {
  const { teams } = useMyTeams();
  const [open, setOpen] = useState(false);
  const cur = teams?.find((t) => t.is_current);
  if (!cur) return null;
  return (
    <>
      <button onClick={() => setOpen(true)}
        className="flex max-w-[55%] items-center gap-2 rounded-full bg-white/[0.07] py-1.5 pl-1.5 pr-3 text-[15px] font-bold ring-1 ring-white/[0.12] transition active:scale-[0.97]">
        <TeamMark name={cur.name} icon={cur.icon} color={cur.color} size={28} />
        <span className="truncate">{cur.name}</span>
        <span className="text-zinc-400">▾</span>
      </button>
      {open && <TeamsSheet teams={teams!} onClose={() => setOpen(false)} />}
    </>
  );
}

export function TeamsSheet({ teams, onClose }: { teams: MyTeam[]; onClose: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function pick(t: MyTeam) {
    if (t.is_current) return onClose();
    setBusy(t.id); setError(null);
    const { error: e } = await supabase().rpc("switch_team", { p_team: t.id });
    if (e) { setBusy(null); return setError(e.message); }
    window.location.reload();
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div className="sheet-up w-full max-w-md rounded-t-[28px] bg-[#15151e] px-4 pb-8 pt-2.5 ring-1 ring-white/10"
        onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto mb-3.5 h-1.5 w-10 rounded-full bg-zinc-700" />
        <div className="mb-2.5 flex items-center justify-between px-1">
          <h2 className="text-xl font-extrabold">Your teams</h2>
          <Link href="/team" onClick={onClose} className="text-sm font-semibold text-[#9aa0ff]">Manage</Link>
        </div>
        <div className="space-y-1">
          {teams.map((t) => (
            <button key={t.id} onClick={() => pick(t)} disabled={!!busy}
              className={`flex w-full items-center gap-3 rounded-2xl p-3 text-left transition ${t.is_current ? "bg-indigo-500/15 ring-1 ring-indigo-400/45" : "hover:bg-white/[0.05]"}`}>
              <TeamMark name={t.name} icon={t.icon} color={t.color} size={44} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold">{t.name}</span>
                <span className="block text-[13px] text-zinc-400">
                  {t.members} member{t.members === 1 ? "" : "s"}{t.role === "admin" ? " · Admin" : ""}
                </span>
              </span>
              {t.is_current && <span className="text-xl text-indigo-300">✓</span>}
              {busy === t.id && <span className="text-xs text-zinc-400">Switching…</span>}
            </button>
          ))}
        </div>
        <ErrorText error={error} />
        <div className="mt-4 flex gap-2.5">
          <Link href="/join?new=1" className="flex-1 rounded-2xl bg-gradient-to-b from-[var(--btn-a)] to-[var(--btn-b)] py-3 text-center text-[15px] font-bold">＋ Create a team</Link>
          <Link href="/join" className="flex-1 rounded-2xl bg-white/[0.07] py-3 text-center text-[15px] font-bold ring-1 ring-white/10">Join with code</Link>
        </div>
      </div>
    </div>,
    document.body,
  );
}
