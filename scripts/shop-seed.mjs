// Starting shop library. Prices: common 80, uncommon 150, rare 300, epic 600, legendary 1500.
const P = { common: 80, uncommon: 150, rare: 300, epic: 600, legendary: 1500 };
const f = (key, name, rarity, c, anim = "none") => ({ key: "frame_" + key, category: "frame", name, rarity, style: { c, anim } });
const n = (key, name, rarity, c, anim = "none") => ({ key: "name_" + key, category: "name", name, rarity, style: { c, anim } });
const b = (key, name, rarity, c, pattern = "none") => ({ key: "banner_" + key, category: "banner", name, rarity, style: { c, pattern } });
const g = (key, name, rarity, emoji) => ({ key: "badge_" + key, category: "badge", name, rarity, style: { emoji } });
const e = (key, name, rarity, kind, c) => ({ key: "effect_" + key, category: "effect", name, rarity, style: { kind, c } });
export const ITEMS = [
  f("slate", "Slate", "common", ["#64748b", "#cbd5e1"]),
  f("mint", "Mint", "common", ["#34d399", "#a7f3d0"]),
  f("coral", "Coral", "common", ["#fb7185", "#fdba74"]),
  f("ocean", "Ocean", "uncommon", ["#0ea5e9", "#22d3ee", "#1e3a8a"]),
  f("forest", "Forest", "uncommon", ["#166534", "#4ade80", "#14532d"]),
  f("sunset", "Sunset", "uncommon", ["#f97316", "#f43f5e", "#a855f7"]),
  f("ice", "Ice", "rare", ["#e0f2fe", "#7dd3fc", "#ffffff"], "pulse"),
  f("ember", "Ember", "rare", ["#dc2626", "#f59e0b", "#7f1d1d"], "pulse"),
  f("royal", "Royal", "rare", ["#4c1d95", "#f5c542", "#7c3aed"]),
  f("neon", "Neon", "epic", ["#22d3ee", "#a855f7", "#f472b6"], "spin"),
  f("toxic", "Toxic", "epic", ["#a3e635", "#14532d", "#bef264"], "spin"),
  f("galaxy", "Galaxy", "epic", ["#1e1b4b", "#8b5cf6", "#ec4899", "#0ea5e9"], "spin"),
  f("solar", "Solar Flare", "legendary", ["#fde047", "#f97316", "#fff7ed", "#ef4444"], "spin"),
  f("diamond", "Diamond", "legendary", ["#ffffff", "#a5f3fc", "#c4b5fd", "#e0f2fe"], "spin"),
  n("sky", "Sky", "common", ["#7dd3fc", "#38bdf8"]),
  n("rose", "Rose", "common", ["#fda4af", "#fb7185"]),
  n("lime", "Lime", "common", ["#bef264", "#84cc16"]),
  n("peach", "Peach", "uncommon", ["#fed7aa", "#fb923c", "#f472b6"]),
  n("lagoon", "Lagoon", "uncommon", ["#5eead4", "#3b82f6"]),
  n("lava", "Lava", "rare", ["#fbbf24", "#ef4444", "#fbbf24"], "shimmer"),
  n("frost", "Frost", "rare", ["#ffffff", "#93c5fd", "#ffffff"], "shimmer"),
  n("rainbow", "Rainbow", "epic", ["#f43f5e", "#f59e0b", "#84cc16", "#06b6d4", "#8b5cf6", "#f43f5e"], "shimmer"),
  n("aurora", "Aurora", "epic", ["#34d399", "#22d3ee", "#a78bfa", "#34d399"], "shimmer"),
  n("gold", "Pure Gold", "legendary", ["#fef3c7", "#f59e0b", "#fffbeb", "#d97706", "#fef3c7"], "shimmer"),
  b("dusk", "Dusk", "common", ["#1e1b4b", "#4c1d95"]),
  b("teal", "Teal", "common", ["#134e4a", "#0f766e"]),
  b("dots", "Dotted", "common", ["#27272a", "#3f3f46"], "dots"),
  b("grid", "Blueprint", "uncommon", ["#1e3a8a", "#1d4ed8"], "grid"),
  b("waves", "Tide", "uncommon", ["#0c4a6e", "#0891b2"], "waves"),
  b("night", "Night Sky", "rare", ["#020617", "#1e1b4b", "#312e81"], "stars"),
  b("desert", "Desert", "rare", ["#78350f", "#d97706", "#fde68a"], "waves"),
  b("northern", "Northern Lights", "epic", ["#052e16", "#10b981", "#6366f1", "#1e1b4b"], "aurora"),
  b("nebula", "Nebula", "epic", ["#4a044e", "#be185d", "#1e1b4b"], "stars"),
  b("kaaba", "Haram Night", "legendary", ["#0a0a0a", "#1c1917", "#a16207"], "stars"),
  g("fire", "On Fire", "common", "🔥"),
  g("bolt", "Bolt", "common", "⚡"),
  g("leaf", "Leaf", "common", "🌿"),
  g("moon", "Crescent", "uncommon", "🌙"),
  g("muscle", "Iron", "uncommon", "💪"),
  g("book", "Scholar", "uncommon", "📖"),
  g("rocket", "Rocket", "rare", "🚀"),
  g("lion", "Lion", "rare", "🦁"),
  g("eagle", "Eagle", "epic", "🦅"),
  g("crown", "Crown", "epic", "👑"),
  g("gem", "Gem", "legendary", "💎"),
  e("confetti", "Confetti", "uncommon", "confetti", ["#f5c542", "#7c83ff", "#f43f5e", "#34d399"]),
  e("petals", "Petals", "rare", "petals", ["#fda4af", "#fbcfe8", "#f9a8d4"]),
  e("stars", "Starfall", "epic", "stars", ["#fde047", "#ffffff", "#93c5fd"]),
  e("fireworks", "Fireworks", "legendary", "fireworks", ["#f43f5e", "#fde047", "#22d3ee", "#a855f7"]),
].map((i) => ({ ...i, price: P[i.rarity] }));

// Add-ons (2026-12-04): titles, flames, themes, limited winter items, set rewards.
const t = (key, name, rarity, text, c, anim = "none") => ({ key: "title_" + key, category: "title", name, rarity, style: { text, c, anim } });
const fl = (key, name, rarity, c, anim = "none") => ({ key: "flame_" + key, category: "flame", name, rarity, style: { c, anim } });
const th = (key, name, rarity, c) => ({ key: "theme_" + key, category: "theme", name, rarity, style: { c } });
export const MORE = [
  t("disciplined", "The Disciplined", "common", "The Disciplined", ["#e4e4e7", "#a1a1aa"]),
  t("early", "Early Riser", "common", "Early Riser", ["#fde68a", "#fb923c"]),
  t("iron", "Iron Will", "uncommon", "Iron Will", ["#cbd5e1", "#64748b", "#e2e8f0"]),
  t("deep", "Deep Diver", "uncommon", "Deep Diver", ["#67e8f9", "#3b82f6"]),
  t("unbreakable", "The Unbreakable", "rare", "The Unbreakable", ["#fca5a5", "#ef4444", "#fca5a5"], "shimmer"),
  t("monk", "Monk Mode", "rare", "Monk Mode", ["#d9f99d", "#22c55e", "#d9f99d"], "shimmer"),
  t("unstoppable", "Unstoppable", "epic", "Unstoppable", ["#f0abfc", "#8b5cf6", "#22d3ee", "#f0abfc"], "shimmer"),
  t("legend", "Legend", "legendary", "Legend", ["#fef3c7", "#f59e0b", "#fffbeb", "#d97706", "#fef3c7"], "shimmer"),
  fl("blue", "Blue Fire", "uncommon", ["#1d4ed8", "#38bdf8", "#e0f2fe"]),
  fl("green", "Jade Fire", "uncommon", ["#15803d", "#4ade80", "#ecfccb"]),
  fl("purple", "Void Fire", "rare", ["#6b21a8", "#c084fc", "#f5d0fe"]),
  fl("white", "White Heat", "epic", ["#94a3b8", "#e2e8f0", "#ffffff"], "pulse"),
  fl("black", "Black Flame", "epic", ["#000000", "#3f3f46", "#a855f7"], "pulse"),
  fl("rainbow", "Prism Fire", "legendary", ["#ef4444", "#f59e0b", "#22c55e", "#3b82f6", "#a855f7"], "pulse"),
  th("emerald", "Emerald", "uncommon", ["#03140d", "#0b241a", "#34d399"]),
  th("rose", "Rose Quartz", "uncommon", ["#1a0b12", "#26101b", "#fb7185"]),
  th("ocean", "Deep Ocean", "rare", ["#020c1b", "#0a1f3a", "#38bdf8"]),
  th("crimson", "Crimson", "epic", ["#160404", "#2a0909", "#ef4444"]),
  th("gold", "Midnight Gold", "epic", ["#0c0a06", "#1a160c", "#f5c542"]),
  th("aurora", "Aurora", "legendary", ["#04120f", "#140b2a", "#5eead4"]),
  // Limited: Winter, leaves the shop Dec 31.
  { ...f("snow", "Snowflake", "rare", ["#e0f2fe", "#93c5fd", "#ffffff"], "spin"), ends_at: "2026-12-31" },
  { ...b("snowfall", "Snowfall", "rare", ["#0f172a", "#1e3a5f", "#64748b"], "stars"), ends_at: "2026-12-31" },
  { ...g("snowman", "Snowman", "uncommon", "⛄"), ends_at: "2026-12-31" },
  // Set rewards: free when you own the whole set. Never sold.
  { ...g("camel", "Camel", "epic", "🐪"), buyable: false },
  { ...g("whale", "Whale", "epic", "🐋"), buyable: false },
  { ...g("planet", "Planet", "epic", "🪐"), buyable: false },
  { ...t("royalty", "Royalty", "legendary", "Royalty", ["#fde68a", "#a855f7", "#fde68a"], "shimmer"), buyable: false },
].map((i) => ({ ...i, price: P[i.rarity] }));

export const SETS = [
  { key: "desert", name: "Desert Storm", reward_key: "badge_camel", items: ["banner_desert", "frame_ember", "name_lava"] },
  { key: "ocean", name: "Ocean", reward_key: "badge_whale", items: ["frame_ocean", "name_lagoon", "banner_waves", "theme_ocean"] },
  { key: "cosmos", name: "Cosmos", reward_key: "badge_planet", items: ["frame_galaxy", "banner_nebula", "flame_purple"] },
  { key: "royal", name: "Royal", reward_key: "title_royalty", items: ["frame_royal", "name_gold", "theme_gold"] },
];
