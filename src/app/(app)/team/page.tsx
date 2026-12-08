"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/AppProvider";
import Link from "next/link";
import { Button, Card, ErrorText, Input } from "@/components/ui";
import { FramedAvatar } from "@/components/Flair";
import { TeamMark } from "@/components/Teams";
import { supabase } from "@/lib/supabase/client";
import { TEAM_ICONS, inviteLink, type TeamPerson } from "@/lib/teams";

type Team = { id: string; name: string; icon: string; color: string; invite_code: string };

export default function TeamPage() {
  const { profile } = useApp();
  const router = useRouter();
  const [team, setTeam] = useState<Team | null>(null);
  const [people, setPeople] = useState<TeamPerson[]>([]);
  const [menu, setMenu] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ name: "", icon: "", color: "" });
  const [error, setError] = useState<string | null>(null);
  const admin = profile.role === "admin";

  const load = useCallback(async () => {
    const sb = supabase();
    const [{ data: t }, { data: p }] = await Promise.all([
      sb.from("teams").select("id,name,icon,color,invite_code").eq("id", profile.team_id!).single(),
      sb.rpc("team_people"),
    ]);
    setTeam(t as Team); setPeople((p ?? []) as TeamPerson[]);
  }, [profile.team_id]);
  useEffect(() => { load(); }, [load]);

  async function run(fn: string, args: Record<string, unknown>) {
    setError(null); setMenu(null);
    const { error: e } = await supabase().rpc(fn, args);
    if (e) setError(e.message);
    return !e;
  }

  if (!team) return <p className="text-zinc-500">Loading…</p>;
  const link = inviteLink(team.invite_code);
  const share = `Join my team "${team.name}" on Ascend: ${link}`;

  return (
    <div className="space-y-4">
      <Link href="/leaderboard" className="inline-flex items-center gap-1 text-sm font-medium text-[#9aa0ff]">‹ Back</Link>
      <div className="flex items-center gap-3.5">
        <TeamMark name={team.name} icon={team.icon} color={team.color} size={56} />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[26px] font-extrabold leading-tight">{team.name}</h1>
          <p className="text-[13px] text-zinc-400">{people.length} member{people.length === 1 ? "" : "s"}{admin ? " · You're admin" : ""}</p>
        </div>
        {admin && !editing && (
          <button className="text-sm font-semibold text-[#9aa0ff]" onClick={() => { setForm({ name: team.name, icon: team.icon, color: team.color }); setEditing(true); }}>Edit</button>
        )}
      </div>

      {editing && (
        <Card className="space-y-3">
          <Input value={form.name} maxLength={60} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <div className="flex flex-wrap gap-2">
            {TEAM_ICONS.map(([ic, col]) => (
              <button key={ic} onClick={() => setForm({ ...form, icon: ic, color: col })}
                className={`rounded-[14px] ${form.icon === ic ? "outline outline-[3px] outline-offset-2 outline-white" : ""}`}>
                <TeamMark name={form.name} icon={ic} color={col} size={42} />
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <Button className="flex-1" onClick={async () => { if (await run("admin_update_team", { p_name: form.name, p_icon: form.icon, p_color: form.color })) { setEditing(false); load(); } }}>Save</Button>
            <Button variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
          </div>
        </Card>
      )}

      <div className="rounded-3xl bg-gradient-to-br from-indigo-500/25 to-purple-500/15 p-4 ring-1 ring-indigo-400/40">
        <p className="text-base font-extrabold">Invite people</p>
        <p className="mb-2.5 mt-0.5 text-[13px] text-indigo-200">Anyone with this link joins {team.name}.</p>
        <p className="break-all rounded-xl bg-black/25 p-3 text-[13px] text-indigo-50">{link}</p>
        <div className="mt-2.5 flex gap-2">
          <a href={`https://wa.me/?text=${encodeURIComponent(share)}`} target="_blank" rel="noreferrer"
            className="flex-1 rounded-2xl bg-green-500 py-2.5 text-center text-sm font-bold text-white">Share on WhatsApp</a>
          <Button variant="ghost" className="px-5" onClick={async () => { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
            {copied ? "Copied" : "Copy"}
          </Button>
        </div>
        {admin && (
          <button className="mt-2.5 text-xs text-indigo-200/80 underline"
            onClick={async () => { if (await run("admin_new_invite_code", {})) load(); }}>
            New link (the old one stops working)
          </button>
        )}
      </div>

      <div>
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-400">Members</p>
        <Card className="divide-y divide-white/5 px-3 py-1">
          {people.map((p) => {
            const name = p.display_name ?? p.username ?? "New member";
            const me = p.id === profile.id;
            return (
              <div key={p.id} className="relative flex items-center gap-3 py-2.5">
                <FramedAvatar url={p.avatar_url} name={name} size={38} accent={p.accent} frame={p.show_frame} uid={p.id} />
                <span className="min-w-0 flex-1 truncate font-medium">
                  {me ? "You" : name}
                  {!p.onboarded && <span className="ml-1.5 text-xs text-zinc-500">setting up</span>}
                </span>
                {p.role === "admin" && <span className="rounded-full bg-indigo-500/25 px-2 py-0.5 text-[11px] font-bold text-indigo-200">Admin</span>}
                {admin && !me && (
                  <button className="px-1 text-zinc-500" onClick={() => setMenu(menu === p.id ? null : p.id)}>•••</button>
                )}
                {menu === p.id && (
                  <div className="absolute right-0 top-11 z-10 w-44 overflow-hidden rounded-2xl bg-[#1d1d28] text-sm ring-1 ring-white/10">
                    <button className="block w-full px-4 py-3 text-left hover:bg-white/5"
                      onClick={async () => { if (await run("admin_set_member_role", { p_user: p.id, p_role: p.role === "admin" ? "member" : "admin" })) load(); }}>
                      {p.role === "admin" ? "Remove admin" : "Make admin"}
                    </button>
                    <button className="block w-full px-4 py-3 text-left text-rose-400 hover:bg-white/5"
                      onClick={async () => { if (confirm(`Remove ${name} from ${team.name}?`) && await run("admin_remove_member", { p_user: p.id })) load(); }}>
                      Remove from team
                    </button>
                    {profile.is_platform_admin && (
                      <button className="block w-full px-4 py-3 text-left text-rose-400 hover:bg-white/5"
                        onClick={async () => { if (confirm(`Disable ${name}'s account everywhere? They can't sign in until you enable it.`) && await run("admin_set_disabled", { p_user: p.id, p_disabled: true })) load(); }}>
                        Disable account
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </Card>
      </div>

      <ErrorText error={error} />
      <button className="block w-full py-2 text-center font-bold text-rose-400"
        onClick={async () => {
          if (!confirm(`Leave ${team.name}? You keep your points and can rejoin with an invite link.`)) return;
          if (await run("leave_team", { p_team: team.id })) { router.replace("/"); window.location.reload(); }
        }}>
        Leave team
      </button>
      <p className="pb-4 text-center text-xs text-zinc-500">Your points, gems and streaks are the same in every team.</p>
    </div>
  );
}
