"use client";

import { Avatar } from "@/components/ui";
import { useLooks } from "@/components/Looks";
import { ShopFrame } from "@/components/ShopArt";
import { ACCENTS, UNLOCK } from "@/lib/medals";

/** Avatar with a shop frame if one is worn (pass uid), else the level-10 frame and level-5 accent color. */
export function FramedAvatar({ url, name, size = 40, accent, frame, uid }: {
  url: string | null; name: string; size?: number; accent?: string | null; frame?: boolean; uid?: string | null;
}) {
  const shop = useLooks().of(uid).frame;
  if (shop) return <ShopFrame style={shop} url={url} name={name} size={size} />;
  const c = (accent && ACCENTS[accent]) || "#6366f1";
  if (!frame && !accent) return <Avatar url={url} name={name} size={size} />;
  const pad = Math.max(2, Math.round(size / 24));
  return (
    <div className="rounded-full" style={{
      padding: pad,
      background: frame ? `conic-gradient(from 200deg, ${c}, #f5c542, ${c}, #ffffff, ${c})` : c,
      boxShadow: frame ? `0 0 ${size / 4}px ${c}66` : undefined,
    }}>
      <div className="rounded-full bg-black" style={{ padding: pad }}>
        <Avatar url={url} name={name} size={size - pad * 4} />
      </div>
    </div>
  );
}

/** Level 30+ get a gold name. */
export function nameClass(level: number) {
  return level >= UNLOCK.goldName ? "bg-gradient-to-r from-amber-200 via-yellow-400 to-amber-200 bg-clip-text text-transparent" : "";
}
