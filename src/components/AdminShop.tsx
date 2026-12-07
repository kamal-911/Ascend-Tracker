"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, Card, ErrorText, Input, Label, Select } from "@/components/ui";
import { ItemArt } from "@/components/ShopArt";
import { supabase } from "@/lib/supabase/client";
import { RARITY, type Rarity } from "@/lib/rewards";
import { CATEGORIES, DEFAULT_PRICE, type ItemStyle, type ShopCategory } from "@/lib/shop";

type Row = { key: string; team_id: string | null; category: ShopCategory; name: string; rarity: Rarity; price: number;
  style: ItemStyle; buyable: boolean; ends_at: string | null; active: boolean };

const RARITIES = Object.keys(RARITY) as Rarity[];
const COLOR_HINT: Partial<Record<ShopCategory, string>> = {
  theme: "Colors: background top, background bottom, accent",
  badge: "Badges use the emoji only",
};

const blank = { category: "frame" as ShopCategory, name: "", rarity: "rare" as Rarity, price: "", c: ["#7c83ff", "#f472b6", "#22d3ee", ""],
  anim: "none", pattern: "none", emoji: "⭐", text: "", kind: "confetti", ends_at: "" };

/** Add shop items without code. Edit price, end date, or hide existing ones. */
export function AdminShop() {
  const [rows, setRows] = useState<Row[]>([]);
  const [f, setF] = useState(blank);
  const [show, setShow] = useState<ShopCategory>("frame");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase().rpc("admin_shop_items");
    setRows((data ?? []) as Row[]);
  }, []);
  useEffect(() => { load(); }, [load]);

  const style: ItemStyle = {
    c: f.c.filter(Boolean),
    ...(f.category === "frame" || f.category === "name" || f.category === "title" || f.category === "flame" ? { anim: f.anim as ItemStyle["anim"] } : {}),
    ...(f.category === "banner" ? { pattern: f.pattern as ItemStyle["pattern"] } : {}),
    ...(f.category === "badge" ? { emoji: f.emoji } : {}),
    ...(f.category === "title" ? { text: f.text || f.name } : {}),
    ...(f.category === "effect" ? { kind: f.kind as ItemStyle["kind"] } : {}),
  };

  async function upsert(p: Record<string, unknown>) {
    setError(null); setSaved(null);
    const { error: e } = await supabase().rpc("admin_upsert_shop_item", { p });
    if (e) { setError(e.message); return false; }
    await load();
    return true;
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (f.name.trim().length < 2) return setError("Give it a name");
    const ok = await upsert({ category: f.category, name: f.name.trim(), rarity: f.rarity,
      price: Number(f.price) || DEFAULT_PRICE[f.rarity], style, ends_at: f.ends_at || null });
    if (ok) { setSaved(`Added ${f.name.trim()}. It shows as NEW for 14 days.`); setF({ ...blank, category: f.category }); }
  }

  const list = rows.filter((r) => r.category === show);
  const motion = f.category === "frame" ? ["none", "spin", "pulse"] : f.category === "flame" ? ["none", "pulse"] : ["none", "shimmer"];

  return (
    <Card className="space-y-4">
      <p className="font-semibold">Shop items</p>

      <form onSubmit={add} className="space-y-3 rounded-2xl bg-white/[0.04] p-3">
        <p className="text-sm font-semibold">Add an item</p>
        <div className="grid grid-cols-2 gap-2">
          <div><Label>Type</Label>
            <Select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as ShopCategory })}>
              {CATEGORIES.map(([k, l]) => <option key={k} value={k}>{l.replace(/s$/, "")}</option>)}
            </Select></div>
          <div><Label>Rarity</Label>
            <Select value={f.rarity} onChange={(e) => setF({ ...f, rarity: e.target.value as Rarity })}>
              {RARITIES.map((r) => <option key={r} value={r}>{RARITY[r].name}</option>)}
            </Select></div>
          <div><Label>Name</Label><Input value={f.name} maxLength={40} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Midnight Blue" /></div>
          <div><Label>Price (gems)</Label><Input inputMode="numeric" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value.replace(/\D/g, "") })} placeholder={String(DEFAULT_PRICE[f.rarity])} /></div>
        </div>

        {f.category !== "badge" && (
          <div>
            <Label>{COLOR_HINT[f.category] ?? "Colors (up to 4)"}</Label>
            <div className="flex gap-2">
              {f.c.slice(0, f.category === "theme" ? 3 : 4).map((col, i) => (
                <input key={i} type="color" value={col || "#000000"} aria-label={`Color ${i + 1}`}
                  onChange={(e) => setF({ ...f, c: f.c.map((x, j) => j === i ? e.target.value : x) })}
                  className={`h-10 w-12 cursor-pointer rounded-xl bg-transparent ${col ? "" : "opacity-30"}`} />
              ))}
              {f.category !== "theme" && f.c[3] && <button type="button" className="text-xs text-zinc-400" onClick={() => setF({ ...f, c: [...f.c.slice(0, 3), ""] })}>Use 3</button>}
            </div>
          </div>
        )}
        {["frame", "name", "title", "flame"].includes(f.category) && (
          <div><Label>Motion</Label>
            <Select value={f.anim} onChange={(e) => setF({ ...f, anim: e.target.value })}>{motion.map((m) => <option key={m}>{m}</option>)}</Select></div>
        )}
        {f.category === "banner" && (
          <div><Label>Pattern</Label>
            <Select value={f.pattern} onChange={(e) => setF({ ...f, pattern: e.target.value })}>
              {["none", "stars", "waves", "dots", "grid", "aurora"].map((m) => <option key={m}>{m}</option>)}</Select></div>
        )}
        {f.category === "badge" && <div><Label>Emoji</Label><Input value={f.emoji} maxLength={4} onChange={(e) => setF({ ...f, emoji: e.target.value })} /></div>}
        {f.category === "title" && <div><Label>Title text</Label><Input value={f.text} maxLength={24} onChange={(e) => setF({ ...f, text: e.target.value })} placeholder={f.name || "The Relentless"} /></div>}
        {f.category === "effect" && (
          <div><Label>Effect</Label>
            <Select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>
              {["confetti", "fireworks", "petals", "stars"].map((m) => <option key={m}>{m}</option>)}</Select></div>
        )}
        <div><Label>Limited: last day on sale (optional)</Label><Input type="date" value={f.ends_at} onChange={(e) => setF({ ...f, ends_at: e.target.value })} /></div>

        <div className="flex items-center gap-3">
          <div className="flex h-24 flex-1 items-center justify-center rounded-2xl bg-black/30"><ItemArt category={f.category} style={style} /></div>
          <Button type="submit" className="flex-1">Add to shop</Button>
        </div>
        {saved && <p className="text-sm text-emerald-300">{saved}</p>}
      </form>

      <div>
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
          {CATEGORIES.map(([k, l]) => (
            <button key={k} type="button" onClick={() => setShow(k)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${show === k ? "bg-white text-black" : "bg-white/[0.06] text-zinc-300"}`}>{l}</button>
          ))}
        </div>
        <div className="mt-2 space-y-1.5">
          {list.map((r) => (
            <div key={r.key} className={`flex items-center gap-2 rounded-xl bg-white/[0.04] p-2 ${r.active ? "" : "opacity-50"}`}>
              <div className="flex h-10 w-14 shrink-0 items-center justify-center overflow-hidden"><div className="scale-[0.6]"><ItemArt category={r.category} style={r.style} /></div></div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{r.name}</p>
                <p className="text-[11px]" style={{ color: RARITY[r.rarity].color }}>
                  {RARITY[r.rarity].name}{!r.buyable ? " · reward only" : ""}{r.ends_at ? ` · until ${r.ends_at}` : ""}
                </p>
              </div>
              <input inputMode="numeric" defaultValue={r.price} aria-label="Price"
                className="w-16 rounded-lg bg-white/[0.06] px-2 py-1 text-right text-sm tabular-nums"
                onBlur={(e) => Number(e.target.value) !== r.price && upsert({ key: r.key, price: Number(e.target.value) || r.price })} />
              <button type="button" onClick={() => upsert({ key: r.key, active: !r.active })}
                className="rounded-lg bg-white/[0.06] px-2 py-1 text-xs">{r.active ? "Hide" : "Show"}</button>
            </div>
          ))}
        </div>
      </div>
      <ErrorText error={error} />
    </Card>
  );
}
