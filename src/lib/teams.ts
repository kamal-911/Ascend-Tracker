export type MyTeam = { id: string; name: string; icon: string; color: string; role: "admin" | "member"; members: number; is_current: boolean };
export type TeamPerson = {
  id: string; username: string | null; display_name: string | null; avatar_url: string | null;
  accent: string | null; show_frame: boolean; role: "admin" | "member"; onboarded: boolean; joined_at: string;
};
export type TeamPreview = { id: string; name: string; icon: string; color: string; members: number; already: boolean };

/** Icon choices when creating a team, each with its tile color. */
export const TEAM_ICONS: [string, string][] = [
  ["🏋️", "#b45309"], ["📚", "#4f46e5"], ["🕌", "#047857"], ["🏠", "#be185d"], ["🎯", "#0e7490"], ["🔥", "#7c3aed"],
  ["⚽", "#15803d"], ["💼", "#334155"], ["🌙", "#3730a3"], ["🚀", "#9d174d"],
];

export const MAX_TEAMS = 10;

export function inviteLink(code: string) {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return `${origin}/join?code=${code}`;
}
