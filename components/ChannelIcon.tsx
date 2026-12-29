import type { AgentId } from "@/lib/types";

/** One fixed colour per channel, used everywhere. The order is colour-blind safe for neighbours: keep it. */
export const CHANNELS: { id: AgentId; name: string; color: string }[] = [
  { id: "linkedin", name: "LinkedIn", color: "#257de0" },
  { id: "reddit", name: "Reddit", color: "#f47230" },
  { id: "content", name: "Blog", color: "#00b894" },
  { id: "hackernews", name: "Hacker News", color: "#f2a600" },
  { id: "x", name: "X (Twitter)", color: "#ee7fac" },
  { id: "geo", name: "AI search", color: "#008a17" },
];

const GLYPH: Record<AgentId, React.ReactNode> = {
  linkedin: "in",
  reddit: "r/",
  hackernews: "Y",
  x: "𝕏",
  content: <path d="M4 20l1-5L16 4l4 4L9 19l-5 1zM13.5 6.5l4 4" />,
  geo: <path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z" />,
};

export function ChannelIcon({ agent, small }: { agent: AgentId; small?: boolean }) {
  const glyph = GLYPH[agent];
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center font-bold ${small ? "h-7 w-7 rounded-lg text-sm [&_svg]:h-4" : "h-11 w-11 rounded-xl text-lg"}`}
      style={{ background: CHANNELS.find((c) => c.id === agent)!.color, color: ["linkedin", "geo"].includes(agent) ? "#fff" : "#14192b" }}
    >
      {typeof glyph === "string" ? glyph : (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">{glyph}</svg>
      )}
    </span>
  );
}
