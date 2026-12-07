// Alert types a person can switch on or off. Missing = on.
export const PUSH_TYPES = [
  ["prayers", "Prayer times"],
  ["wind_down", "Wind-down reminder"],
  ["gym", "Gym time"],
  ["streak_risk", "Streak at risk countdown"],
  ["bad_streak", "Bad streak warnings"],
  ["leagues", "League results"],
  ["challenges", "Challenges"],
  ["rivals", "Rivals"],
  ["reactions", "Reactions to your posts"],
  ["team", "Teammates' medals and level-ups"],
  ["recaps", "Weekly and monthly recaps"],
  ["gifts", "Gifts and set rewards"],
] as const;
export type PushType = (typeof PUSH_TYPES)[number][0];

export function prefOn(prefs: Record<string, boolean> | null | undefined, t: PushType) {
  return prefs?.[t] !== false;
}

/** Which switch controls an inbox alert kind. */
export function prefForKind(kind: string): PushType {
  if (kind === "reaction") return "reactions";
  if (kind.startsWith("rival")) return "rivals";
  if (kind === "recap") return "recaps";
  if (kind === "league") return "leagues";
  if (kind === "gift" || kind === "set") return "gifts";
  return "challenges";
}
