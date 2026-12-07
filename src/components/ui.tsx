"use client";

import Link from "next/link";
import { addDays, prettyDay } from "@/lib/day";

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-3xl bg-white/[0.045] p-4 ring-1 ring-white/[0.08] backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] ${className}`}>
      {children}
    </div>
  );
}

export function Button({ children, variant = "primary", className = "", ...rest }:
  React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger" }) {
  const styles = {
    primary: "bg-gradient-to-b from-[var(--btn-a)] to-[var(--btn-b)] text-white shadow-[0_6px_20px_-6px_rgba(124,131,255,0.7),inset_0_1px_0_rgba(255,255,255,0.25)] hover:brightness-110",
    ghost: "bg-white/[0.07] text-zinc-100 ring-1 ring-white/10 hover:bg-white/[0.11]",
    danger: "bg-gradient-to-b from-rose-500 to-rose-600 text-white hover:brightness-110",
  }[variant];
  return (
    <button {...rest}
      className={`rounded-2xl px-4 py-2.5 text-sm font-semibold transition duration-150 active:scale-[0.97] disabled:opacity-40 disabled:active:scale-100 ${styles} ${className}`}>
      {children}
    </button>
  );
}

const field = "w-full rounded-2xl bg-white/[0.06] px-3.5 py-3 text-[15px] text-white outline-none ring-1 ring-white/10 transition placeholder:text-zinc-500 focus:bg-white/[0.08] focus:ring-2 focus:ring-[#7c83ff]";

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${field} ${props.className ?? ""}`} />;
}

export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${field} ${props.className ?? ""}`} />;
}

export function Label({ children }: { children: React.ReactNode }) {
  return <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-400">{children}</label>;
}

export function PageTitle({ title, back }: { title: string; back?: string }) {
  return (
    <div className="mb-5">
      {back && <Link href={back} className="mb-1 inline-flex items-center gap-1 text-sm font-medium text-[#9aa0ff]">‹ Back</Link>}
      <h1 className="text-[32px] font-bold leading-tight">{title}</h1>
    </div>
  );
}

export function ErrorText({ error }: { error: string | null }) {
  return error ? <p className="mt-2 text-sm text-rose-400">{error}</p> : null;
}

/** iOS-style segmented control. */
export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="flex rounded-2xl bg-white/[0.06] p-1 ring-1 ring-white/[0.08]">
      {options.map(([v, label]) => (
        <button key={v} type="button" onClick={() => onChange(v)}
          className={`flex-1 rounded-xl px-3 py-2 text-sm font-medium transition ${value === v ? "bg-white/[0.14] text-white shadow-[0_1px_3px_rgba(0,0,0,0.4)]" : "text-zinc-400"}`}>
          {label}
        </button>
      ))}
    </div>
  );
}

/** Today / Yesterday switch: only these two days are editable. */
export function DayPicker({ today, value, onChange }: { today: string; value: string; onChange: (d: string) => void }) {
  const yesterday = addDays(today, -1);
  return (
    <div className="mb-4">
      <Segmented value={value} onChange={onChange}
        options={[[today, `Today · ${prettyDay(today)}`], [yesterday, `Yesterday · ${prettyDay(yesterday)}`]]} />
    </div>
  );
}

export function Avatar({ url, name, size = 40 }: { url: string | null; name: string; size?: number }) {
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt={name} width={size} height={size}
      className="rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <div className="flex items-center justify-center rounded-full bg-gradient-to-br from-[#7c83ff]/50 to-[#b26bff]/40 font-semibold text-white"
      style={{ width: size, height: size, fontSize: size / 2.4 }}>
      {name.slice(0, 1).toUpperCase()}
    </div>
  );
}
