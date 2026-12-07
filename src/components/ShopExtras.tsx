"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Button, ErrorText } from "@/components/ui";
import { FramedAvatar } from "@/components/Flair";
import { ItemArt } from "@/components/ShopArt";
import { supabase } from "@/lib/supabase/client";
import { RARITY } from "@/lib/rewards";
import { MYSTERY_ODDS, MYSTERY_PRICE, type ShopItem, type ShopSet } from "@/lib/shop";

const raysStyle = (color: string, dur = "18s") => ({
  background: `repeating-conic-gradient(from 0deg, ${color}55 0 8deg, transparent 8deg 22deg)`,
  maskImage: "radial-gradient(circle, #000 22%, transparent 68%)",
  WebkitMaskImage: "radial-gradient(circle, #000 22%, transparent 68%)",
  animationDuration: dur,
});

/** Gift box with a glowing question mark. */
export function MysteryArt({ size = 84, shake }: { size?: number; shake?: boolean }) {
  return (
    <div className={`relative ${shake ? "chest-shake" : "chest-bob"}`} style={{ width: size, height: size }}>
      <div className="absolute inset-x-[8%] bottom-0 top-[30%] rounded-[14%]"
        style={{ background: "linear-gradient(160deg, #a855f7, #6d28d9 55%, #3b0764)", boxShadow: "inset 0 2px 0 #ffffff40, 0 10px 24px -8px #a855f7aa" }} />
      <div className="absolute inset-x-0 top-[18%] h-[20%] rounded-[12%]"
        style={{ background: "linear-gradient(160deg, #c084fc, #7c3aed)", boxShadow: "inset 0 2px 0 #ffffff55" }} />
      <div className="absolute bottom-0 left-1/2 top-[18%] w-[16%] -translate-x-1/2" style={{ background: "linear-gradient(#fde68a, #f59e0b)" }} />
      <div className="absolute left-1/2 top-[2%] h-[22%] w-[56%] -translate-x-1/2">
        <span className="absolute left-0 top-0 h-full w-1/2 rounded-full border-[3px] border-amber-300" style={{ transform: "rotate(-25deg)" }} />
        <span className="absolute right-0 top-0 h-full w-1/2 rounded-full border-[3px] border-amber-300" style={{ transform: "rotate(25deg)" }} />
      </div>
      <span className="absolute inset-x-0 bottom-[12%] text-center font-black text-white" style={{ fontSize: size * 0.34, textShadow: "0 0 12px #f0abfc" }}>?</span>
    </div>
  );
}

/** Shop card: pay gems for a random item you don't own yet. */
export function MysteryCard({ gems, left, onOpened }: { gems: number; left: number; onOpened: (item: ShopItem) => void }) {
  const [odds, setOdds] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const short = MYSTERY_PRICE - gems;

  async function open() {
    setBusy(true); setError(null);
    const { data, error: e } = await supabase().rpc("open_mystery");
    setBusy(false);
    if (e) return setError(e.message);
    onOpened((Array.isArray(data) ? data[0] : data) as ShopItem);
  }

  return (
    <div className="relative overflow-hidden rounded-[26px] p-4 ring-1 ring-fuchsia-400/30"
      style={{ background: "radial-gradient(70% 120% at 15% 50%, #a855f733, transparent 70%), #0f0f16" }}>
      <div className="flex items-center gap-4">
        <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
          <div className="rays absolute -inset-6 opacity-60" style={raysStyle("#c084fc")} />
          <MysteryArt />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-xl font-black">Mystery Box</h3>
          <p className="text-xs text-zinc-400">A random item you don&apos;t own. Could be Legendary.</p>
          <button type="button" onClick={() => setOdds((o) => !o)} className="mt-1 text-xs font-semibold text-fuchsia-300">{odds ? "Hide odds" : "See odds"}</button>
        </div>
      </div>
      {odds && (
        <div className="mt-3 flex gap-1.5">
          {MYSTERY_ODDS.map(([r, p]) => (
            <div key={r} className="flex-1 rounded-xl bg-white/[0.05] py-1.5 text-center">
              <div className="text-[13px] font-bold tabular-nums" style={{ color: RARITY[r].color }}>{p}%</div>
              <div className="text-[9px] uppercase tracking-wider text-zinc-500">{RARITY[r].name}</div>
            </div>
          ))}
        </div>
      )}
      <Button className="mt-3 w-full !bg-gradient-to-b !from-fuchsia-500 !to-violet-600" disabled={busy || short > 0 || left === 0} onClick={open}>
        {left === 0 ? "You own everything!" : short > 0 ? `Need 💎 ${short} more` : `Open for 💎 ${MYSTERY_PRICE}`}
      </Button>
      <ErrorText error={error} />
    </div>
  );
}

/** Full-screen reveal after the mystery box opens. */
export function MysteryReveal({ item, onEquip, onClose }: { item: ShopItem; onEquip: () => void; onClose: () => void }) {
  const [phase, setPhase] = useState<"shake" | "reveal">("shake");
  useEffect(() => { const t = setTimeout(() => setPhase("reveal"), 1400); return () => clearTimeout(t); }, []);
  const r = RARITY[item.rarity];
  return createPortal(
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/85 px-6 backdrop-blur-md">
      {phase === "shake" ? <MysteryArt size={140} shake /> : (
        <>
          <div className="relative flex h-56 w-56 items-center justify-center">
            <div className="rays absolute -inset-10" style={raysStyle(r.color, "12s")} />
            <div className="burst-in relative" style={{ filter: `drop-shadow(0 0 24px ${r.glow})` }}>
              <ItemArt category={item.category} style={item.style} big />
            </div>
          </div>
          <p className="mt-2 text-xs font-black uppercase tracking-[0.2em]" style={{ color: r.color }}>{r.name}</p>
          <h2 className="mt-1 text-3xl font-black">{item.name}</h2>
          <div className="mt-6 flex w-full max-w-xs gap-2">
            <Button variant="ghost" className="flex-1" onClick={onClose}>Later</Button>
            <Button className="flex-1" onClick={onEquip}>Equip now</Button>
          </div>
        </>
      )}
    </div>,
    document.body,
  );
}

/** Sets: own every piece, get the reward item free. */
export function SetsSection({ sets, items, onOpen }: { sets: ShopSet[]; items: ShopItem[]; onOpen: (i: ShopItem) => void }) {
  const byKey = Object.fromEntries(items.map((i) => [i.key, i]));
  return (
    <section>
      <div className="mb-2 flex items-baseline justify-between px-1">
        <h2 className="text-lg font-bold">Sets</h2>
        <span className="text-xs text-zinc-500">Complete a set, get its reward free</span>
      </div>
      <div className="-mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {sets.map((s) => {
          const reward = byKey[s.reward_key];
          const rr = reward ? RARITY[reward.rarity] : RARITY.epic;
          return (
            <div key={s.key} className="w-[230px] shrink-0 rounded-[22px] p-3.5 ring-1"
              style={{ background: `radial-gradient(90% 70% at 100% 0%, ${rr.color}26, transparent 70%), #111118`, ["--tw-ring-color" as string]: s.done ? "#34d39977" : "#ffffff14" }}>
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-bold">{s.name}</h3>
                  <p className="text-[11px] tabular-nums text-zinc-400">{s.owned} / {s.items.length} owned</p>
                </div>
                {reward && (
                  <div className="flex flex-col items-center">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl ring-1" style={{ background: `${rr.color}1f`, ["--tw-ring-color" as string]: `${rr.color}66` }}>
                      <div className="scale-[0.6]"><ItemArt category={reward.category} style={reward.style} /></div>
                    </div>
                    <span className="mt-0.5 text-[9px] font-bold uppercase tracking-wider" style={{ color: rr.color }}>{s.done ? "Earned" : "Reward"}</span>
                  </div>
                )}
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full" style={{ width: `${(s.owned / s.items.length) * 100}%`, background: s.done ? "#34d399" : rr.color }} />
              </div>
              <div className="mt-3 flex gap-1.5">
                {s.items.map((k) => {
                  const it = byKey[k];
                  if (!it) return null;
                  return (
                    <button key={k} type="button" onClick={() => onOpen(it)}
                      className={`relative flex h-12 flex-1 items-center justify-center overflow-hidden rounded-xl bg-white/[0.05] ring-1 ${it.owned ? "ring-emerald-400/50" : "ring-white/10"}`}>
                      <div className={`scale-[0.5] ${it.owned ? "" : "opacity-50 grayscale"}`}><ItemArt category={it.category} style={it.style} /></div>
                      {it.owned && <span className="absolute right-0.5 top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-emerald-400 text-[8px] font-black text-black">✓</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

type Mate = { id: string; username: string | null; display_name: string | null; avatar_url: string | null; accent: string | null; show_frame: boolean; owns: boolean };

/** Pick a teammate to gift this item to. */
export function GiftPicker({ item, gems, onBack, onDone }: { item: ShopItem; gems: number; onBack: () => void; onDone: (to: string) => void }) {
  const [mates, setMates] = useState<Mate[] | null>(null);
  const [to, setTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    supabase().rpc("gift_targets", { p_key: item.key }).then(({ data }: { data: Mate[] | null }) => setMates(data ?? []));
  }, [item.key]);
  const short = item.price - gems;
  const pick = mates?.find((m) => m.id === to);

  async function send() {
    if (!to) return;
    setBusy(true); setError(null);
    const { error: e } = await supabase().rpc("gift_item", { p_key: item.key, p_to: to });
    setBusy(false);
    if (e) return setError(e.message);
    onDone(pick?.display_name ?? "them");
  }

  return (
    <div>
      <button type="button" onClick={onBack} className="mb-2 text-sm font-medium text-[#9aa0ff]">‹ Back</button>
      <h3 className="text-xl font-black">🎁 Gift {item.name}</h3>
      <p className="mb-3 text-xs text-zinc-400">They get it right away, with a note in their inbox and the team feed.</p>
      <div className="max-h-[42vh] space-y-1.5 overflow-y-auto">
        {mates === null ? <p className="text-zinc-500">Loading…</p> : mates.map((m) => (
          <button key={m.id} type="button" disabled={m.owns} onClick={() => setTo(m.id)}
            className={`flex w-full items-center gap-3 rounded-2xl p-2.5 text-left ring-1 transition disabled:opacity-40 ${to === m.id ? "bg-white/[0.1] ring-[#8b91ff]" : "bg-white/[0.04] ring-white/[0.06]"}`}>
            <FramedAvatar url={m.avatar_url} name={m.display_name ?? "?"} size={36} accent={m.accent} frame={m.show_frame} />
            <div className="flex-1">
              <div className="text-sm font-semibold">{m.display_name}</div>
              <div className="text-xs text-zinc-500">@{m.username}</div>
            </div>
            {m.owns ? <span className="text-xs text-zinc-500">Has it</span>
              : <span className={`flex h-5 w-5 items-center justify-center rounded-full ring-2 ${to === m.id ? "bg-[#8b91ff] ring-[#8b91ff]" : "ring-white/25"}`}>{to === m.id && <span className="text-[10px] font-black">✓</span>}</span>}
          </button>
        ))}
      </div>
      <Button className="mt-4 w-full !py-3.5 text-base" disabled={busy || !to || short > 0} onClick={send}>
        {short > 0 ? `Need 💎 ${short} more` : pick ? `Send to ${pick.display_name} · 💎 ${item.price}` : "Pick a teammate"}
      </Button>
      <ErrorText error={error} />
    </div>
  );
}
