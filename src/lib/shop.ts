import type { Rarity } from "./rewards";

export type ShopCategory = "frame" | "name" | "banner" | "badge" | "title" | "flame" | "theme" | "effect";

export const CATEGORIES: [ShopCategory, string][] = [
  ["frame", "Frames"], ["name", "Names"], ["banner", "Banners"], ["badge", "Badges"], ["title", "Titles"],
  ["flame", "Flames"], ["theme", "Themes"], ["effect", "Effects"],
];

export const CATEGORY_HINT: Record<ShopCategory, string> = {
  frame: "Ring around your photo, everywhere you appear.",
  name: "Color of your name on boards and the feed.",
  banner: "Background at the top of your profile.",
  badge: "Small icon next to your name.",
  title: "Words under your name on your profile and boards.",
  flame: "Color of your streak flames.",
  theme: "Recolors your whole app. Only you see it.",
  effect: "Plays when you hit a Perfect Day.",
};

/** Drawing data for an item. Admin can add items without code by filling this in. */
export type ItemStyle = {
  c?: string[];                                         // 1-4 colors
  anim?: "none" | "spin" | "pulse" | "shimmer";         // frames and names
  pattern?: "none" | "stars" | "waves" | "dots" | "grid" | "aurora"; // banners
  emoji?: string;                                       // badges
  text?: string;                                        // titles
  // themes: c = [background top, background bottom, accent]
  kind?: "confetti" | "fireworks" | "petals" | "stars"; // effects
};

/** shop_catalog() row. price already has the Featured discount. */
export type ShopItem = {
  key: string; category: ShopCategory; name: string; rarity: Rarity;
  price: number; base_price: number; style: ItemStyle;
  featured: boolean; is_new: boolean; owned: boolean; equipped: boolean;
  set_key: string | null;     // part of a set
  ends_at: string | null;     // limited: day it leaves the shop
  buyable: boolean;           // false for set rewards (earned, not sold)
};

/** shop_sets() row. Own every item in a set to get its reward item free. */
export type ShopSet = { key: string; name: string; reward_key: string; items: string[]; owned: number; done: boolean };

/** Mystery box odds (percent) and price. Only gives items you don't own. */
export const MYSTERY_PRICE = 200;
export const MYSTERY_ODDS: [Rarity, number][] = [["common", 50], ["uncommon", 28], ["rare", 15], ["epic", 6], ["legendary", 1]];

export type Equipped = Partial<Record<ShopCategory, string>>;

export const FEATURED_OFF = 20; // percent

export const DEFAULT_PRICE: Record<Rarity, number> = {
  common: 80, uncommon: 150, rare: 300, epic: 600, legendary: 1500,
};

export function gradient(c: string[] = ["#6366f1"], deg = 135) {
  return c.length === 1 ? c[0] : `linear-gradient(${deg}deg, ${c.join(", ")})`;
}

export function conic(c: string[] = ["#6366f1"]) {
  const s = c.length === 1 ? [c[0], c[0]] : c;
  return `conic-gradient(from 200deg, ${[...s, s[0]].join(", ")})`;
}

const PATTERNS: Record<string, string> = {
  stars: "radial-gradient(1.2px 1.2px at 12% 30%, #fff 50%, transparent 51%), radial-gradient(1px 1px at 38% 70%, #fffc 50%, transparent 51%), radial-gradient(1.4px 1.4px at 62% 22%, #fff 50%, transparent 51%), radial-gradient(1px 1px at 84% 58%, #fffb 50%, transparent 51%), radial-gradient(1px 1px at 24% 84%, #fff9 50%, transparent 51%), radial-gradient(1.2px 1.2px at 92% 14%, #fff 50%, transparent 51%)",
  dots: "radial-gradient(#ffffff22 1.2px, transparent 1.4px) 0 0 / 14px 14px",
  grid: "linear-gradient(#ffffff14 1px, transparent 1px) 0 0 / 18px 18px, linear-gradient(90deg, #ffffff14 1px, transparent 1px) 0 0 / 18px 18px",
  waves: "repeating-radial-gradient(circle at 0 120%, transparent 0 14px, #ffffff12 14px 16px)",
  aurora: "radial-gradient(60% 80% at 20% 10%, #ffffff30, transparent 60%), radial-gradient(50% 70% at 80% 90%, #ffffff20, transparent 60%)",
};

export function bannerBg(s: ItemStyle) {
  const base = gradient(s.c, 120);
  const p = s.pattern && s.pattern !== "none" ? PATTERNS[s.pattern] : null;
  return p ? `${p}, ${base}` : base;
}
