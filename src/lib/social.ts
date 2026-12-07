import { LEAGUE_STYLE, type League } from "./leagues";
import { MEDAL_BY_KEY, tierName } from "./medals";
import { prettyDay } from "./day";

export type Who = { id: string; username: string; display_name: string | null; avatar_url: string | null; accent: string | null; show_frame: boolean };
export const whoName = (w: Who) => w.display_name ?? w.username;

export const METRICS: Record<string, { label: string; unit: string }> = {
  points: { label: "Points", unit: "pts" },
  deep_work_hours: { label: "Deep work hours", unit: "h" },
  deep_work_days: { label: "Days deep work target met", unit: "days" },
  gym_checkins: { label: "Gym check-ins", unit: "check-ins" },
  fajr_on_time: { label: "Fajr on time", unit: "times" },
  prayers_on_time: { label: "Prayers on time", unit: "prayers" },
  jamaat_prayers: { label: "Prayers in jamaat", unit: "prayers" },
  perfect_days: { label: "Perfect Days", unit: "days" },
  sleep_on_time_days: { label: "Days asleep on time", unit: "days" },
  diet_days: { label: "Days on calorie target", unit: "days" },
};

export const KIND_LABEL: Record<string, string> = {
  individual: "Individual", unison: "Unison (team)", duo: "Duo",
};

export const REACTIONS = ["🔥", "👏", "💪", "🤲", "⭐"];

export type Activity = {
  id: number; kind: string; ref: string | null; tier: number | null; created_at: string;
  user: Who; reactions: Record<string, number>; mine: string[];
};

const ORD = ["", "1st", "2nd", "3rd"];
const MONTH = (m: string) => new Date(`${m}-01T00:00:00`).toLocaleString("en", { month: "long", year: "numeric" });

/** "earned Steadfast · Silver", "reached level 10", ... */
export function activityText(a: { kind: string; ref: string | null; tier: number | null }) {
  switch (a.kind) {
    case "medal": {
      const d = a.ref ? MEDAL_BY_KEY[a.ref] : null;
      return d ? `earned ${d.icon} ${d.name} · ${tierName(d, a.tier ?? 1)}` : "earned a medal";
    }
    case "level": return `reached level ${a.tier}`;
    case "season": return `finished ${ORD[a.tier ?? 0]} in the ${a.ref ? MONTH(a.ref) : ""} season`;
    case "challenge": return `completed the challenge “${a.ref}”`;
    case "rival": return `won a rival week against @${a.ref}`;
    case "chest": return "opened a LEGENDARY chest 🌟";
    case "gift": {
      const [item, to] = (a.ref ?? "").split("|");
      return `gifted ${to} the ${item} 🎁`;
    }
    case "set": return `completed the ${a.ref} set 🏆`;
    case "league": return `moved up to the ${LEAGUE_STYLE[a.ref as League]?.name ?? a.ref} League`;
    default: return "";
  }
}

export type Note = { id: number; kind: string; data: Record<string, unknown>; created_at: string; read_at: string | null };

/** Text and link for an in-app alert. */
export function noteText(n: Note): { text: string; href: string } {
  const d = n.data as Record<string, never>;
  const from = d.from ? whoName(d.from as Who) : "";
  switch (n.kind) {
    case "reaction":
      return { text: `${from} reacted ${d.emoji} to your post: ${activityText(d.activity)}`, href: "/inbox?tab=team" };
    case "rival_invite":
      return { text: `${from} challenged you to a rival week (from ${prettyDay(d.week_start)})`, href: "/compete" };
    case "rival_accepted":
      return { text: `${from} accepted your rival challenge`, href: "/compete" };
    case "rival_declined":
      return { text: `${from} declined your rival challenge`, href: "/compete" };
    case "rival_result": {
      const o = whoName(d.opponent as Who);
      const res = d.tie ? `tied with ${o}` : d.won ? `beat ${o} (+50 points)` : `lost to ${o}`;
      return { text: `Rival week over: you ${res}, ${d.me} to ${d.them}`, href: "/compete" };
    }
    case "challenge_new":
      return { text: `New challenge: ${d.title}`, href: "/compete" };
    case "challenge_result":
      return {
        text: d.won ? `You won “${d.title}”${d.reward ? ` (+${d.reward} points)` : ""}` : `“${d.title}” has ended`,
        href: "/compete",
      };
    case "season":
      return { text: `You finished ${ORD[d.rank]} in the ${MONTH(String(d.month).slice(0, 7))} season`, href: "/achievements" };
    case "league": {
      const to = LEAGUE_STYLE[d.to as League]?.name ?? d.to;
      return {
        text: d.result === "promoted" ? `You moved up to the ${to} League with ${d.pts} points 🎉` : `You dropped to the ${to} League (${d.pts} points). Win it back this week.`,
        href: "/leaderboard?tab=league",
      };
    }
    case "gift":
      return { text: `${from} gifted you ${d.item} 🎁 Equip it in the shop.`, href: "/shop" };
    case "set":
      return { text: `You completed the ${d.set} set and got ${d.item} free 🏆`, href: "/shop" };
    case "recap":
      if (d.period === "year") return { text: `🎁 Your ${String(d.start).slice(0, 4)} Wrapped is here. Open it before Jan 15.`, href: `/wrapped?period=year&start=${d.start}` };
      if (d.period === "month") return { text: `✨ Your ${MONTH(String(d.start).slice(0, 7))} Wrapped is ready`, href: `/wrapped?period=month&start=${d.start}` };
      return { text: `Your recap for the week of ${prettyDay(d.start)} is ready`, href: `/recap?period=${d.period}&start=${d.start}` };
    default:
      return { text: n.kind, href: "/" };
  }
}

export function timeAgo(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}
