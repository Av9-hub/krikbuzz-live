import type { Delivery } from "./cricket.js";

const outcomes: Delivery[] = [
  0,
  0,
  0,
  0,
  0,
  0,
  1,
  1,
  1,
  1,
  1,
  1,
  2,
  2,
  3,
  4,
  4,
  6,
  "wide",
  { noBall: 0 },
  "wicket",
];

export function generateDelivery(
  freeHit: boolean,
  random = Math.random,
): Delivery {
  const outcome = outcomes[Math.floor(random() * outcomes.length)];
  return freeHit && outcome === "wicket" ? 0 : outcome;
}
