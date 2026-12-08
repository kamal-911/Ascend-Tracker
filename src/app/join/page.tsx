"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import { Button, Card, ErrorText, Input, Label } from "@/components/ui";
import { TeamMark } from "@/components/Teams";
import { TEAM_ICONS, type TeamPreview } from "@/lib/teams";

function JoinForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [code, setCode] = useState(params.get("code") ?? "");
  const [preview, setPreview] = useState<TeamPreview | null>(null);
  const [mode, setMode] = useState<"join" | "create">(params.get("new") ? "create" : "join");
  const [name, setName] = useState("");
  const [icon, setIcon] = useState(TEAM_ICONS[0]);
  const [hasTeam, setHasTeam] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // Remember an invite code across the sign-in redirect.
    const c = params.get("code");
    if (c) localStorage.setItem("ascend_invite", c);
    const use = c ?? localStorage.getItem("ascend_invite") ?? "";
    if (!c && use) setCode(use);
    const sb = supabase();
    sb.auth.getUser().then(async ({ data }: { data: { user: { id: string } | null } }) => {
      if (!data.user) return router.replace("/login");
      const { data: p } = await sb.from("profiles").select("team_id").eq("id", data.user.id).single();
      setHasTeam(!!p?.team_id);
      if (use) {
        const { data: t } = await sb.rpc("team_preview", { p_code: use });
        setPreview(((t ?? []) as TeamPreview[])[0] ?? null);
      }
    });
  }, [params, router]);

  async function done() {
    localStorage.removeItem("ascend_invite");
    const sb = supabase();
    const { data: { user } } = await sb.auth.getUser();
    const { data: p } = await sb.from("profiles").select("onboarded").eq("id", user!.id).single();
    window.location.href = p?.onboarded ? "/leaderboard" : "/onboarding";
  }

  async function join(c: string) {
    setBusy(true); setError(null);
    const { error } = await supabase().rpc("join_team", { p_code: c });
    setBusy(false);
    if (error) return setError(error.message);
    done();
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    const { error } = await supabase().rpc("create_team", { p_name: name, p_icon: icon[0], p_color: icon[1] });
    setBusy(false);
    if (error) return setError(error.message);
    localStorage.removeItem("ascend_invite");
    window.location.href = "/team";
  }

  // Opened from an invite link: show the team and one button.
  if (preview && mode === "join") {
    return (
      <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center px-5 text-center">
        <div style={{ filter: `drop-shadow(0 20px 40px ${preview.color}aa)` }}>
          <TeamMark name={preview.name} icon={preview.icon} color={preview.color} size={96} />
        </div>
        <p className="mt-6 text-[15px] text-zinc-400">You&apos;re invited to</p>
        <h1 className="mt-1 text-[38px] font-extrabold leading-tight">{preview.name}</h1>
        <p className="mt-2 text-sm text-zinc-400">{preview.members} member{preview.members === 1 ? "" : "s"}</p>
        <Button className="mt-10 w-full py-4 text-[17px]" disabled={busy} onClick={() => join(code)}>
          {preview.already ? `Open ${preview.name}` : `Join ${preview.name}`}
        </Button>
        {hasTeam && !preview.already && <p className="mt-3 text-sm text-zinc-400">You stay in your other teams.</p>}
        <ErrorText error={error} />
        <button className="mt-8 text-sm text-zinc-500" onClick={() => { setPreview(null); localStorage.removeItem("ascend_invite"); setCode(""); }}>
          Not now
        </button>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-4 px-4">
      {hasTeam && <button className="self-start text-sm font-medium text-[#9aa0ff]" onClick={() => router.back()}>‹ Back</button>}
      <h1 className="text-3xl font-bold">{mode === "join" ? "Join a team" : "Create a team"}</h1>
      {mode === "join" ? (
        <Card>
          <form onSubmit={(e) => { e.preventDefault(); join(code); }} className="space-y-3">
            <Label>Invite code</Label>
            <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. 3f9a1c2b7d4e" required />
            <Button className="w-full" disabled={busy}>Join</Button>
            <p className="text-xs text-zinc-500">Ask someone in the team for their invite link.</p>
          </form>
        </Card>
      ) : (
        <Card>
          <form onSubmit={create} className="space-y-3">
            <p className="text-sm text-zinc-400">You&apos;ll be its admin. Invite anyone with a link.</p>
            <Label>Team name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Gym Bros" maxLength={60} required />
            <Label>Icon</Label>
            <div className="flex flex-wrap gap-2.5">
              {TEAM_ICONS.map((it) => (
                <button type="button" key={it[0]} onClick={() => setIcon(it)}
                  className={`rounded-[15px] ${icon[0] === it[0] ? "outline outline-[3px] outline-offset-2 outline-white" : ""}`}>
                  <TeamMark name={name} icon={it[0]} color={it[1]} size={46} />
                </button>
              ))}
            </div>
            <p className="rounded-2xl bg-white/[0.04] p-3 text-[13px] leading-relaxed text-zinc-300 ring-1 ring-white/[0.08]">
              Each team gets its own leaderboard, league, feed and challenges. Your points count in all your teams.
            </p>
            <Button className="w-full" disabled={busy}>Create team</Button>
          </form>
        </Card>
      )}
      <button className="text-sm font-medium text-[#9aa0ff]" onClick={() => { setMode(mode === "join" ? "create" : "join"); setError(null); }}>
        {mode === "join" ? "Or create your own team" : "Have an invite code? Join instead"}
      </button>
      <ErrorText error={error} />
      {!hasTeam && (
        <button className="text-xs text-zinc-500" onClick={async () => { await supabase().auth.signOut(); router.replace("/login"); }}>
          Sign out
        </button>
      )}
    </main>
  );
}

export default function JoinPage() {
  return <Suspense><JoinForm /></Suspense>;
}
