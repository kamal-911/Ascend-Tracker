"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { Flame, ShopName } from "@/components/ShopArt";
import { supabase } from "@/lib/supabase/client";
import type { ItemStyle, ShopCategory } from "@/lib/shop";

/** Shop items a person wears: category -> drawing style. */
export type Looks = Partial<Record<ShopCategory, ItemStyle>>;

type Ctx = { of: (uid: string | null | undefined) => Looks; refresh: () => Promise<void> };
const LooksCtx = createContext<Ctx>({ of: () => ({}), refresh: async () => {} });

export function useLooks() {
  return useContext(LooksCtx);
}

/** Mixes a hex color with alpha: hexA("#34d399", 0.2). */
function hexA(hex: string, a: number) {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((x) => x + x).join("") : h.slice(0, 6), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

/** Loads what everyone in the team wears, and applies my theme to the whole app. */
export function LooksProvider({ children }: { children: React.ReactNode }) {
  const { user } = useApp();
  const [map, setMap] = useState<Record<string, Looks>>({});

  const refresh = useCallback(async () => {
    const { data } = await supabase().rpc("team_looks");
    const rows = (data ?? []) as { user_id: string; looks: Looks }[];
    setMap(Object.fromEntries(rows.map((r) => [r.user_id, r.looks])));
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const theme = map[user.id]?.theme;
  useEffect(() => {
    const root = document.documentElement.style;
    const keys = ["--bg", "--glow-a", "--glow-b", "--btn-a", "--btn-b", "--accent"];
    const [top, , acc] = theme?.c ?? [];
    if (!top || !acc) { keys.forEach((k) => root.removeProperty(k)); return; }
    root.setProperty("--bg", top);
    root.setProperty("--glow-a", hexA(acc, 0.2));
    root.setProperty("--glow-b", hexA(acc, 0.1));
    root.setProperty("--btn-a", acc);
    root.setProperty("--btn-b", acc);
    root.setProperty("--accent", acc);
  }, [theme]);

  const of = useCallback((uid: string | null | undefined) => (uid && map[uid]) || {}, [map]);
  return <LooksCtx.Provider value={{ of, refresh }}>{children}</LooksCtx.Provider>;
}

/** A name in the person's shop color, with their badge. Falls back to className (e.g. the level-30 gold name). */
export function LookName({ uid, children, className = "" }: { uid: string | null | undefined; children: React.ReactNode; className?: string }) {
  const l = useLooks().of(uid);
  return (
    <>
      {l.name ? <ShopName style={l.name}>{children}</ShopName> : <span className={className}>{children}</span>}
      {l.badge?.emoji && <span className="ml-1 font-normal">{l.badge.emoji}</span>}
    </>
  );
}

/** The title bought in the shop, if any. */
export function LookTitle({ uid, className = "", fallback = null }: { uid: string | null | undefined; className?: string; fallback?: React.ReactNode }) {
  const t = useLooks().of(uid).title;
  if (!t?.text) return <>{fallback}</>;
  return <span className={`font-bold italic ${className}`}><ShopName style={t}>{t.text}</ShopName></span>;
}

/** My streak flame: the shop skin if I have one, else the emoji. */
export function MyFlame({ size = 14 }: { size?: number }) {
  const { user } = useApp();
  const f = useLooks().of(user.id).flame;
  return f ? <span className="inline-flex translate-y-[1px]"><Flame style={f} size={size} /></span> : <>🔥</>;
}
