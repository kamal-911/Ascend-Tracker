"use client";

import { Avatar } from "@/components/ui";
import { bannerBg, conic, gradient, type ItemStyle, type ShopCategory } from "@/lib/shop";

/** Avatar inside a shop frame. */
export function ShopFrame({ style, url, name, size = 56 }: { style: ItemStyle; url: string | null; name: string; size?: number }) {
  const pad = Math.max(2, Math.round(size / 18));
  const glow = (style.c ?? ["#6366f1"])[0];
  return (
    <div className="relative rounded-full" style={{ width: size, height: size }}>
      <div className={`absolute inset-0 rounded-full ${style.anim === "spin" ? "frame-spin" : style.anim === "pulse" ? "frame-pulse" : ""}`}
        style={{ background: conic(style.c), boxShadow: `0 0 ${size / 3.5}px ${glow}88` }} />
      <div className="absolute rounded-full bg-black" style={{ inset: pad }} />
      <div className="absolute" style={{ inset: pad * 2 }}>
        <Avatar url={url} name={name} size={size - pad * 4} />
      </div>
    </div>
  );
}

/** A name in a shop color. */
export function ShopName({ style, children, className = "" }: { style: ItemStyle; children: React.ReactNode; className?: string }) {
  return (
    <span className={`bg-clip-text font-bold text-transparent ${style.anim === "shimmer" ? "name-shimmer" : ""} ${className}`}
      style={{ backgroundImage: gradient(style.c, 90), backgroundSize: style.anim === "shimmer" ? "200% 100%" : undefined }}>
      {children}
    </span>
  );
}

/** Small preview of the perfect-day effect. */
function EffectArt({ style }: { style: ItemStyle }) {
  const c = style.c ?? ["#f5c542", "#7c83ff", "#f43f5e"];
  const glyph = { confetti: null, fireworks: "✦", petals: "❀", stars: "★" }[style.kind ?? "confetti"];
  const spots = [[18, 20, -20], [70, 14, 30], [40, 42, 10], [82, 56, -40], [14, 66, 50], [56, 74, -10], [30, 86, 25], [76, 86, 60]];
  return (
    <div className="relative h-full w-full">
      {spots.map(([x, y, r], i) => (
        <span key={i} className="absolute" style={{ left: `${x}%`, top: `${y}%`, transform: `rotate(${r}deg)`, color: c[i % c.length], fontSize: 13 }}>
          {glyph ?? <span className="block h-2.5 w-1.5 rounded-[1px]" style={{ background: c[i % c.length] }} />}
        </span>
      ))}
      <span className="absolute inset-0 flex items-center justify-center text-[11px] font-bold tracking-wide text-white/90">PERFECT</span>
    </div>
  );
}

/** Streak flame drawn in the item's colors. */
export function Flame({ style, size = 40 }: { style: ItemStyle; size?: number }) {
  const c = style.c ?? ["#f97316", "#fde047"];
  const id = "fl" + c.join("").replace(/[^a-z0-9]/gi, "");
  return (
    <svg viewBox="0 0 24 30" width={size * 0.8} height={size} className={style.anim === "pulse" ? "frame-pulse" : ""}
      style={{ filter: `drop-shadow(0 0 ${size / 6}px ${c[0]}aa)` }} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="1" x2="0" y2="0">
          {c.map((col, i) => <stop key={i} offset={c.length === 1 ? 0 : i / (c.length - 1)} stopColor={col} />)}
        </linearGradient>
      </defs>
      <path d="M12 1c1 5 7 8 7 16a7 7 0 0 1-14 0c0-4 2-6 3-8 0 3 1 5 3 5-1-4 0-9 1-13z" fill={`url(#${id})`} />
      <path d="M12 16c.5 2 3 3 3 6a3 3 0 0 1-6 0c0-2 1-3 1.5-4 .2 1 .8 1.6 1.5 1.6-.4-1.3-.4-2.4 0-3.6z" fill="#ffffffcc" />
    </svg>
  );
}

/** A tiny phone showing the theme. c = [bg top, bg bottom, accent]. */
function ThemeArt({ style, big }: { style: ItemStyle; big?: boolean }) {
  const [a, b, acc] = style.c ?? ["#0b0b10", "#16161c", "#7c83ff"];
  const w = big ? 84 : 46, h = big ? 140 : 64;
  return (
    <div className="relative overflow-hidden ring-1 ring-white/15" style={{ width: w, height: h, borderRadius: w / 5, background: `linear-gradient(${a}, ${b})` }}>
      <div className="absolute left-1/2 -translate-x-1/2 rounded-full" style={{ top: h * 0.14, width: w * 0.5, height: w * 0.5, border: `${Math.max(3, w / 12)}px solid ${acc}`, boxShadow: `0 0 ${w / 4}px ${acc}88` }} />
      {[0.62, 0.74, 0.86].map((t, i) => (
        <div key={i} className="absolute left-[14%] rounded-full" style={{ top: h * t, height: Math.max(3, h / 26), width: `${[72, 52, 62][i]}%`, background: i === 0 ? acc : "#ffffff26" }} />
      ))}
    </div>
  );
}

/** Square preview tile used in the grid and the buy sheet. */
export function ItemArt({ category, style, big }: { category: ShopCategory; style: ItemStyle; big?: boolean }) {
  const s = big ? 96 : 56;
  switch (category) {
    case "frame":
      return <ShopFrame style={style} url={null} name="You" size={s} />;
    case "name":
      return <ShopName style={style} className={big ? "text-3xl" : "text-lg"}>Name</ShopName>;
    case "banner":
      return <div className="rounded-xl ring-1 ring-white/10" style={{ width: big ? 220 : 96, height: big ? 90 : 48, background: bannerBg(style) }} />;
    case "badge":
      return <span style={{ fontSize: big ? 64 : 36, lineHeight: 1 }}>{style.emoji ?? "⭐"}</span>;
    case "title":
      return (
        <span className={`rounded-full px-2.5 py-1 whitespace-nowrap font-bold italic ring-1 ring-white/15 ${big ? "text-xl" : "text-[10px]"}`}
          style={{ background: "#ffffff0d" }}>
          <ShopName style={style}>{style.text ?? "Title"}</ShopName>
        </span>
      );
    case "flame":
      return <Flame style={style} size={big ? 84 : 46} />;
    case "theme":
      return <ThemeArt style={style} big={big} />;
    case "effect":
      return <div className="overflow-hidden rounded-xl bg-white/[0.04]" style={{ width: big ? 200 : 96, height: big ? 110 : 56 }}><EffectArt style={style} /></div>;
  }
}
