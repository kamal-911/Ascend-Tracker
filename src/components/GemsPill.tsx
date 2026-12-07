"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";

/** Gem balance for the header. Tap to open the shop. */
export function GemsPill({ refreshKey }: { refreshKey?: unknown }) {
  const [gems, setGems] = useState<number | null>(null);
  useEffect(() => {
    supabase().rpc("my_gems").then(({ data }: { data: number | null }) => setGems(data ?? 0));
  }, [refreshKey]);
  if (gems === null) return null;
  return (
    <Link href="/shop" aria-label="Shop" className="flex items-center gap-1 rounded-full bg-sky-400/10 px-2.5 py-1 text-sm font-bold tabular-nums text-sky-200 ring-1 ring-sky-300/20">
      💎 {gems.toLocaleString()}
    </Link>
  );
}
