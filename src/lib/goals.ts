// Mirrors private.score_day: points come from moving toward the goal, not from logging.
export type Goal = "lose" | "maintain" | "gain";

export const DIET_PTS = 2;
export const WEIGHT_PTS = 10;
export const MAINTAIN_KCAL = 0.1; // within 10% of target
export const MAINTAIN_KG = 1;     // within 1 kg of last weigh-in

export function dietRule(goal: Goal | null, target: number | null) {
  if (!goal || !target) return null;
  const t = target.toLocaleString();
  if (goal === "lose") return `Eat ${t} kcal or less`;
  if (goal === "gain") return `Eat ${t} kcal or more`;
  const lo = Math.round(target * (1 - MAINTAIN_KCAL)).toLocaleString(), hi = Math.round(target * (1 + MAINTAIN_KCAL)).toLocaleString();
  return `Eat between ${lo} and ${hi} kcal`;
}

export function dietMet(goal: Goal | null, target: number | null, kcal: number, meals: number) {
  if (!goal || !target || meals < 3) return false;
  if (goal === "lose") return kcal <= target;
  if (goal === "gain") return kcal >= target;
  return Math.abs(kcal - target) <= target * MAINTAIN_KCAL;
}

export function weightRule(goal: Goal | null) {
  if (goal === "lose") return "Weigh less than last time";
  if (goal === "gain") return "Weigh more than last time";
  if (goal === "maintain") return `Stay within ${MAINTAIN_KG} kg of last time`;
  return null;
}
