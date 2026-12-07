import type { League } from "./leagues";

/** public.wrapped(p_period, p_start) result. Weight is only ever sent for yourself. */
export type WrappedData = {
  period: "year" | "month";
  from: string; to: string;
  days: number;            // days in the period since you joined
  active_days: number;     // days with any points
  points: number;
  perfect_days: number;
  xp: number;              // current XP (level shown is today's)
  rank: number | null; of: number;
  prayers: { on_time: number; jamaat: number; late: number; missed: number; fajr_on_time: number; men: boolean };
  deep: { minutes: number; best_day: string | null; best_minutes: number; sessions: number };
  sleep: { on_time_days: number; logged_days: number };
  gym: { visits: number; possible: number };
  diet: { on_goal_days: number };
  streak: { category: string; best: number };
  comebacks: number;
  best: { start: string; points: number } | null;   // best month (year) or best week (month)
  medals: { key: string; tier: number }[];
  league_peak: League | null;
  gems: number;
  weight: { start: number; end: number; goal: string } | null;
};

export type Persona = { title: string; line: string; emoji: string; a: string; b: string };

/** First rule that fits wins. Rules lean on rates so a short month and a full year compare fairly. */
export function personaFor(w: WrappedData): Persona {
  const d = Math.max(1, w.days);
  const prayed = w.prayers.on_time + w.prayers.jamaat + w.prayers.late + w.prayers.missed;
  if (w.prayers.men && prayed > 0 && w.prayers.jamaat / prayed >= 0.4)
    return { title: "Jamaat Regular", line: "The masjid knew your face.", emoji: "🕌", a: "#065f46", b: "#10b981" };
  if (w.prayers.fajr_on_time / d >= 0.8)
    return { title: "Dawn Keeper", line: "You owned the hardest prayer of the day.", emoji: "🌅", a: "#9a3412", b: "#fbbf24" };
  if (w.deep.minutes / d >= 180)
    return { title: "Deep Diver", line: "Hours of focus while others scrolled.", emoji: "🎯", a: "#1e3a8a", b: "#22d3ee" };
  if (w.gym.possible > 0 && w.gym.visits / w.gym.possible >= 0.8)
    return { title: "Iron Regular", line: "Gym days were not optional.", emoji: "🏋️", a: "#7f1d1d", b: "#f97316" };
  if (w.sleep.on_time_days / d >= 0.8)
    return { title: "Early Sleeper", line: "You protected your sleep. Everything else got better.", emoji: "🌙", a: "#312e81", b: "#a78bfa" };
  if (w.perfect_days / d >= 0.25)
    return { title: "The Perfectionist", line: "All rings, again and again.", emoji: "✨", a: "#713f12", b: "#fde047" };
  if (w.comebacks >= 2)
    return { title: "Comeback Kid", line: "You fell off and came back. That's the whole game.", emoji: "🔁", a: "#831843", b: "#f472b6" };
  return { title: "The Climber", line: "Every week a little higher.", emoji: "🧗", a: "#3730a3", b: "#818cf8" };
}

export const STREAK_LABEL: Record<string, string> = {
  salah: "Salah", deep_work: "Deep work", sleep: "Sleep", gym: "Gym", diet: "Diet", perfect: "Perfect Day",
};

/** Is Wrapped for this period open today? Year: 31 Dec to 15 Jan. Month: first 7 days of the next month. */
export function wrappedOpen(today: string): { period: "year" | "month"; start: string; label: string }[] {
  const [y, m, d] = today.split("-").map(Number);
  const out: { period: "year" | "month"; start: string; label: string }[] = [];
  if ((m === 12 && d === 31) || (m === 1 && d <= 15)) {
    const yr = m === 12 ? y : y - 1;
    out.push({ period: "year", start: `${yr}-01-01`, label: `Your ${yr} Wrapped` });
  }
  if (d <= 7) {
    const pm = m === 1 ? 12 : m - 1, py = m === 1 ? y - 1 : y;
    const name = new Date(Date.UTC(py, pm - 1, 1)).toLocaleString("en", { month: "long", timeZone: "UTC" });
    out.push({ period: "month", start: `${py}-${String(pm).padStart(2, "0")}-01`, label: `Your ${name} Wrapped` });
  }
  return out;
}
