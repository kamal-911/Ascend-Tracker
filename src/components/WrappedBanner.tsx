"use client";

import Link from "next/link";
import { useApp } from "@/components/AppProvider";
import { wrappedOpen } from "@/lib/wrapped";

/** Today card that opens Wrapped while it is available. */
export function WrappedBanner() {
  const { today } = useApp();
  const open = wrappedOpen(today);
  if (!open.length) return null;
  return (
    <div className="space-y-2.5">
      {open.map((o) => (
        <Link key={o.period} href={`/wrapped?period=${o.period}&start=${o.start}`}
          className="relative block overflow-hidden rounded-3xl p-5 ring-1 ring-white/15 active:scale-[0.99]"
          style={{ background: o.period === "year"
            ? "radial-gradient(120% 90% at 100% 0%, #db2777, transparent 60%), radial-gradient(90% 90% at 0% 100%, #7c3aed, transparent 60%), #0b0b12"
            : "radial-gradient(120% 90% at 100% 0%, #2563eb, transparent 60%), radial-gradient(90% 90% at 0% 100%, #0d9488, transparent 60%), #0b0b12" }}>
          <span className="shine absolute inset-0" />
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/70">{o.period === "year" ? "Ready now" : "New"}</p>
          <p className="mt-1 text-2xl font-black">{o.label} ✨</p>
          <p className="mt-0.5 text-sm text-white/75">{o.period === "year" ? "Your year in 9 cards. Open until Jan 15." : "Your month in 4 cards."}</p>
          <span className="mt-3 inline-block rounded-full bg-white px-4 py-1.5 text-sm font-bold text-black">Watch</span>
        </Link>
      ))}
    </div>
  );
}
