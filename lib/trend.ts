/** A short verdict instead of a percentage the reader has to interpret. */
export function trend(views: number[]): { icon: string; text: string; tone: "good" | "flat" | "bad" } {
  const [before = 0, now = 0] = views.slice(-2);
  const change = before ? (now - before) / before : now ? 1 : 0;
  if (change >= 0.15) return { icon: "▲", text: "Growing fast", tone: "good" };
  if (change > 0.02) return { icon: "▲", text: "Growing", tone: "good" };
  if (change >= -0.02) return { icon: "●", text: "Steady", tone: "flat" };
  return { icon: "▼", text: "Slowing down", tone: "bad" };
}
