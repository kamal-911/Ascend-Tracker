// Prints the seed INSERTs for 0008_shop.sql from shop-seed.mjs.
import { ITEMS, MORE, SETS } from "./shop-seed.mjs";
const q = (s) => s == null ? "null" : `'${String(s).replace(/'/g, "''")}'`;
const all = [...ITEMS, ...MORE,
  { key: "aurora_frame", category: "frame", name: "Aurora Frame", rarity: "legendary", price: 1500, buyable: false,
    style: { c: ["#34d399", "#22d3ee", "#a78bfa", "#f0abfc"], anim: "spin" } }];
const rows = all.map((i) => `  (${q(i.key)}, ${q(i.category)}, ${q(i.name)}, ${q(i.rarity)}, ${i.price}, ${q(JSON.stringify(i.style))}::jsonb, ${i.buyable === false ? "false" : "true"}, ${i.ends_at ? q(i.ends_at) + "::date" : "null"}, ${i.ends_at ? "now()" : "'2026-01-01'"})`);
console.log(`insert into public.shop_items (key, category, name, rarity, price, style, buyable, ends_at, created_at) values\n${rows.join(",\n")}\non conflict (key) do nothing;\n`);
console.log(`insert into public.shop_sets (key, name, reward_key, items) values\n${SETS.map((s) => `  (${q(s.key)}, ${q(s.name)}, ${q(s.reward_key)}, array[${s.items.map(q).join(", ")}])`).join(",\n")}\non conflict (key) do nothing;`);
