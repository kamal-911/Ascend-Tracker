"use client";

import { LookName } from "@/components/Looks";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { FramedAvatar } from "@/components/Flair";
import { Card, PageTitle } from "@/components/ui";
import { supabase } from "@/lib/supabase/client";
import { REACTIONS, activityText, noteText, timeAgo, whoName, type Activity, type Note } from "@/lib/social";

export default function InboxPage() {
  return <Suspense><Inbox /></Suspense>;
}

function Inbox() {
  const params = useSearchParams();
  const [tab, setTab] = useState<"you" | "team">(params.get("tab") === "team" ? "team" : "you");
  return (
    <div>
      <PageTitle title="Inbox" back="/" />
      <div className="mb-4 flex gap-2">
        {(["you", "team"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`flex-1 rounded-xl py-2 text-sm ${tab === t ? "bg-gradient-to-b from-[#8b91ff] to-[#6a63f5] text-white shadow-[0_4px_14px_-4px_rgba(124,131,255,0.6)]" : "bg-white/[0.06] text-zinc-300"}`}>
            {t === "you" ? "For you" : "Team feed"}
          </button>
        ))}
      </div>
      {tab === "you" ? <ForYou /> : <TeamFeed />}
    </div>
  );
}

function ForYou() {
  const [notes, setNotes] = useState<Note[] | null>(null);
  useEffect(() => {
    (async () => {
      const sb = supabase();
      const { data } = await sb.from("notifications").select("*").order("id", { ascending: false }).limit(50);
      setNotes((data ?? []) as Note[]);
      await sb.rpc("mark_notifications_read");
    })();
  }, []);
  if (!notes) return null;
  if (!notes.length) return <Card className="text-sm text-zinc-400">Nothing yet. Challenges, rivals and reactions show up here.</Card>;
  return (
    <div className="space-y-2">
      {notes.map((n) => {
        const { text, href } = noteText(n);
        return (
          <Link key={n.id} href={href}>
            <Card className={`mb-2 flex gap-3 text-sm ${n.read_at ? "" : "ring-indigo-500/50"}`}>
              {!n.read_at && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-indigo-400" />}
              <p className="flex-1">{text}</p>
              <span className="text-xs text-zinc-500">{timeAgo(n.created_at)}</span>
            </Card>
          </Link>
        );
      })}
    </div>
  );
}

function TeamFeed() {
  const { user } = useApp();
  const [items, setItems] = useState<Activity[] | null>(null);
  const load = useCallback(async () => {
    const { data } = await supabase().rpc("team_feed", { p_before: null });
    setItems((data ?? []) as Activity[]);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function toggle(a: Activity, emoji: string) {
    const sb = supabase();
    const mine = a.mine.includes(emoji);
    // Update on screen first, then save.
    setItems((list) => list?.map((x) => x.id !== a.id ? x : {
      ...x,
      mine: mine ? x.mine.filter((e) => e !== emoji) : [...x.mine, emoji],
      reactions: { ...x.reactions, [emoji]: (x.reactions[emoji] ?? 0) + (mine ? -1 : 1) },
    }) ?? null);
    if (mine) await sb.from("reactions").delete().eq("activity_id", a.id).eq("user_id", user.id).eq("emoji", emoji);
    else await sb.from("reactions").insert({ activity_id: a.id, emoji });
  }

  if (!items) return null;
  if (!items.length) return <Card className="text-sm text-zinc-400">No team news yet. Medals, level-ups and wins appear here.</Card>;
  return (
    <div className="space-y-2">
      {items.map((a) => (
        <Card key={a.id}>
          <div className="flex items-start gap-3">
            <Link href={`/u/${a.user.username}`}>
              <FramedAvatar uid={a.user.id} url={a.user.avatar_url} name={a.user.username} size={36} accent={a.user.accent} frame={a.user.show_frame} />
            </Link>
            <p className="flex-1 text-sm"><span className="font-semibold"><LookName uid={a.user.id}>{whoName(a.user)}</LookName></span> {activityText(a)}</p>
            <span className="text-xs text-zinc-500">{timeAgo(a.created_at)}</span>
          </div>
          <div className="mt-2 flex gap-1.5 pl-12">
            {REACTIONS.map((e) => {
              const n = a.reactions[e] ?? 0;
              const on = a.mine.includes(e);
              return (
                <button key={e} onClick={() => toggle(a, e)}
                  className={`rounded-full px-2 py-0.5 text-sm ${on ? "bg-indigo-500/30 ring-1 ring-indigo-400" : "bg-white/[0.07]"}`}>
                  {e}{n > 0 && <span className="ml-1 text-xs text-zinc-300">{n}</span>}
                </button>
              );
            })}
          </div>
        </Card>
      ))}
    </div>
  );
}
