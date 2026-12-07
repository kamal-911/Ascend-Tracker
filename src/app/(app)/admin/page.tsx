"use client";

import { useCallback, useEffect, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { Avatar, Button, Card, ErrorText, PageTitle } from "@/components/ui";
import { supabase } from "@/lib/supabase/client";
import { AdminChallenges } from "@/components/AdminChallenges";
import { AdminQuotes } from "@/components/AdminQuotes";
import { AdminLeagues } from "@/components/AdminLeagues";
import { AdminQuests } from "@/components/AdminQuests";
import { AdminShop } from "@/components/AdminShop";
import type { Gym, Profile } from "@/lib/types";

export default function Admin() {
  const { profile, today } = useApp();
  const [code, setCode] = useState("");
  const [teamName, setTeamName] = useState("");
  const [members, setMembers] = useState<Profile[]>([]);
  const [gyms, setGyms] = useState<Gym[]>([]);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const sb = supabase();
    const [{ data: t }, { data: m }, { data: g }] = await Promise.all([
      sb.from("teams").select("*").single(),
      sb.from("profiles").select("*").order("username"),
      sb.from("gyms").select("*").order("name"),
    ]);
    setCode(t?.invite_code ?? ""); setTeamName(t?.name ?? "");
    setMembers(m ?? []); setGyms(g ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);

  if (profile.role !== "admin") return <p>Admins only.</p>;

  const link = typeof window !== "undefined" ? `${window.location.origin}/join?code=${code}` : "";

  async function run(p: PromiseLike<{ error: { message: string } | null }>) {
    setError(null);
    const { error } = await p;
    if (error) setError(error.message);
    load();
  }

  return (
    <div className="space-y-4">
      <PageTitle title={`Admin · ${teamName}`} />
      <Card className="space-y-2">
        <p className="font-semibold">Invite link</p>
        <p className="break-all rounded-lg bg-white/[0.07] p-2 font-mono text-xs">{link}</p>
        <p className="text-xs text-zinc-400">Invite code: <span className="font-mono">{code}</span></p>
        <div className="flex gap-2">
          <Button onClick={async () => { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
            {copied ? "Copied" : "Copy link"}
          </Button>
          <Button variant="ghost" onClick={() => run(supabase().rpc("admin_new_invite_code"))}>New code</Button>
        </div>
        <p className="text-xs text-zinc-500">A new code stops the old link from working.</p>
      </Card>

      <AdminChallenges today={today} />

      <Card>
        <p className="mb-2 font-semibold">Gyms</p>
        <ul className="divide-y divide-white/5 text-sm">
          {gyms.map((g) => (
            <li key={g.id} className="flex items-center justify-between gap-2 py-2">
              <span>
                {g.name}
                <a className="ml-2 text-xs text-[#9aa0ff]" target="_blank" rel="noreferrer" href={`https://maps.google.com/?q=${g.lat},${g.lng}`}>map</a>
              </span>
              <span className="flex gap-2">
                <Button variant="ghost" className="px-3 py-1" onClick={() => run(supabase().from("gyms").delete().eq("id", g.id))}>Delete</Button>
              </span>
            </li>
          ))}
          {!gyms.length && <li className="py-2 text-zinc-500">No gyms yet. Members add them from Settings, and they work straight away. Delete any that look wrong.</li>}
        </ul>
      </Card>

      <Card>
        <p className="mb-2 font-semibold">Members ({members.length})</p>
        <ul className="divide-y divide-white/5 text-sm">
          {members.map((m) => (
            <li key={m.id} className="flex items-center gap-3 py-2">
              <Avatar url={m.avatar_url} name={m.username ?? "?"} size={32} />
              <span className="flex-1">
                {m.display_name ?? m.username ?? "(not set up yet)"} {m.role === "admin" && <span className="text-xs text-indigo-300">admin</span>}
                {m.disabled && <span className="text-xs text-red-400"> disabled</span>}
              </span>
              {m.id !== profile.id && (
                <Button variant="ghost" className="px-3 py-1"
                  onClick={() => run(supabase().rpc("admin_set_disabled", { p_user: m.id, p_disabled: !m.disabled }))}>
                  {m.disabled ? "Enable" : "Disable"}
                </Button>
              )}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-zinc-500">You can see accounts and points only, never anyone&apos;s personal logs.</p>
      </Card>
      <AdminLeagues teamId={profile.team_id!} />
      <AdminQuests />
      <AdminShop />
      <AdminQuotes teamId={profile.team_id!} />
      <ErrorText error={error} />
    </div>
  );
}
