"use client";

import { useCallback, useEffect, useState } from "react";
import { useApp } from "@/components/AppProvider";
import Link from "next/link";
import { Button, Card, ErrorText, PageTitle } from "@/components/ui";
import { supabase } from "@/lib/supabase/client";
import { AdminChallenges } from "@/components/AdminChallenges";
import { AdminQuotes } from "@/components/AdminQuotes";
import { AdminLeagues } from "@/components/AdminLeagues";
import { AdminQuests } from "@/components/AdminQuests";
import { AdminShop } from "@/components/AdminShop";
import type { Gym } from "@/lib/types";

export default function Admin() {
  const { profile, today } = useApp();
  const [teamName, setTeamName] = useState("");
  const [gyms, setGyms] = useState<Gym[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const sb = supabase();
    const [{ data: t }, { data: g }] = await Promise.all([
      sb.from("teams").select("name").eq("id", profile.team_id!).single(),
      sb.from("gyms").select("*").eq("team_id", profile.team_id!).order("name"),
    ]);
    setTeamName(t?.name ?? "");
    setGyms(g ?? []);
  }, [profile.team_id]);
  useEffect(() => { load(); }, [load]);

  if (profile.role !== "admin") return <p>Admins only.</p>;

  async function run(p: PromiseLike<{ error: { message: string } | null }>) {
    setError(null);
    const { error } = await p;
    if (error) setError(error.message);
    load();
  }

  return (
    <div className="space-y-4">
      <PageTitle title={`Admin · ${teamName}`} />
      <Link href="/team">
        <Card className="flex items-center justify-between">
          <span><span className="font-semibold">Invite link and members</span>
            <span className="block text-xs text-zinc-400">Share the link, make admins, remove people.</span></span>
          <span className="text-zinc-500">›</span>
        </Card>
      </Link>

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

      <AdminLeagues teamId={profile.team_id!} />
      <AdminQuests />
      <AdminShop />
      <AdminQuotes teamId={profile.team_id!} />
      <ErrorText error={error} />
    </div>
  );
}
