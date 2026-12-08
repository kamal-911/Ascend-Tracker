"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase/client";
import { dayKey } from "@/lib/day";
import type { Profile, Settings } from "@/lib/types";

type Ctx = {
  user: User;
  profile: Profile;
  settings: Settings;
  today: string;
  reload: () => Promise<void>;
};

const AppCtx = createContext<Ctx | null>(null);

export function useApp() {
  const c = useContext(AppCtx);
  if (!c) throw new Error("useApp outside AppProvider");
  return c;
}

/**
 * Loads the signed-in user and routes them to the right step:
 * no session -> /login, no team -> /join, not set up -> /onboarding.
 */
export function AppProvider({ children, stage }: { children: React.ReactNode; stage: "app" | "onboarding" }) {
  const router = useRouter();
  const pathname = usePathname();
  const [state, setState] = useState<Omit<Ctx, "reload" | "today"> | null>(null);
  const [today, setToday] = useState("");

  const load = useCallback(async () => {
    const sb = supabase();
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return router.replace("/login");
    const [{ data: profile }, { data: settings }] = await Promise.all([
      sb.from("profiles").select("*").eq("id", user.id).single(),
      sb.from("settings").select("*").eq("user_id", user.id).single(),
    ]);
    if (!profile || !settings) return router.replace("/login");
    if (profile.disabled) {
      await sb.auth.signOut();
      return router.replace("/login?disabled=1");
    }
    // No team yet, or an invite link was opened before signing in: show the join screen.
    let invite: string | null = null;
    try { invite = localStorage.getItem("ascend_invite"); } catch {}
    if (!profile.team_id || invite) return router.replace("/join");
    if (stage === "app" && !profile.onboarded) return router.replace("/onboarding");
    if (stage === "onboarding" && profile.onboarded) return router.replace("/");
    setState({ user, profile, settings });
    setToday(dayKey(new Date(), settings.timezone));
  }, [router, stage]);

  useEffect(() => { load(); }, [load, pathname]);

  // Roll over to the new day at 8 AM without a reload.
  useEffect(() => {
    if (!state) return;
    const t = setInterval(() => setToday(dayKey(new Date(), state.settings.timezone)), 60_000);
    return () => clearInterval(t);
  }, [state]);

  if (!state) {
    return <div className="flex min-h-dvh items-center justify-center text-zinc-500">Loading…</div>;
  }
  return <AppCtx.Provider value={{ ...state, today, reload: load }}>{children}</AppCtx.Provider>;
}
