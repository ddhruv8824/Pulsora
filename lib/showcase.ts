import { promises as fs } from "fs";
import path from "path";
import type { DraftInput } from "./agents";
import type { AgentId, AgentRun, DB, DraftStatus, Project } from "./types";

// Showcase mode (PULSORA_SHOWCASE=1): the app serves a pre-generated analysis of
// one sample company from seed/showcase.json instead of calling the AI live.
// The seed ships with the code, so the demo survives restarts on free hosting.

export type ShowcaseSeed = {
  project: Project;
  /** Drafts already waiting in the approval queue. */
  drafts: (DraftInput & { agent: AgentId })[];
  /** Extra batches handed out, one per "Run agent" click. */
  reserve: Partial<Record<AgentId, DraftInput[][]>>;
};

const SEED_PATH = path.join(process.cwd(), "seed", "showcase.json");
let seedCache: ShowcaseSeed | null | undefined;

export const isShowcase = () => process.env.PULSORA_SHOWCASE === "1";

export async function loadSeed(): Promise<ShowcaseSeed | null> {
  if (seedCache !== undefined) return seedCache;
  try {
    seedCache = JSON.parse(await fs.readFile(SEED_PATH, "utf8")) as ShowcaseSeed;
  } catch {
    seedCache = null;
  }
  return seedCache;
}

// A new queue would be all "pending". Spread the sample drafts over every status, so
// visitors see what a team that has been working for a few days looks like.
const SAMPLE_STATUSES: DraftStatus[] = [
  "pending", "posted", "rejected", "pending", "approved", "posted", "pending", "approved", "pending", "approved", "pending",
];
const SEED_RUN = "seedrun";

/** Made-up companies use the reserved .example ending, so their address never leads to a real site. */
export const isFictional = (url: string) => new URL(url).hostname.endsWith(".example");

/** True for the sample history, false for runs the visitor started. */
export const isSeedRun = (run: AgentRun) => run.id.startsWith(SEED_RUN);

/** The starting database in showcase mode: the seed project, its queue and its history. */
export async function initialDb(): Promise<DB> {
  const seed = isShowcase() ? await loadSeed() : null;
  if (!seed) return { projects: [], drafts: [], runs: [] };
  const p = { ...seed.project, showcase: true };
  const start = Date.parse(p.createdAt);
  const at = (minutes: number) => new Date(start + minutes * 60_000).toISOString();

  const run = (agent: AgentRun["agent"], message: string, draftCount: number, minutes: number): AgentRun => ({
    id: `${SEED_RUN}-${agent}`, projectId: p.id, agent, status: "success", message, draftCount, demo: false, createdAt: at(minutes),
  });
  const agents = [...new Set(seed.drafts.map((d) => d.agent))];
  const ranAt = (agent: AgentId) => 10 + agents.indexOf(agent) * 7;

  return {
    projects: [p],
    drafts: seed.drafts.map((d, i) => ({
      ...d,
      id: `seed${i}`,
      projectId: p.id,
      status: SAMPLE_STATUSES[i % SAMPLE_STATUSES.length],
      createdAt: at(ranAt(d.agent)),
      updatedAt: at(ranAt(d.agent)),
    })),
    runs: [
      run("strategy", `Analysed ${p.site.pages.length} pages and built the strategy.`, 0, 0),
      run("documents", "Wrote 5 strategy documents for the agents.", 0, 2),
      run("seo", `Website audit score ${p.audit?.score ?? "—"}/100.`, 0, 3),
      ...agents.map((agent) => {
        const n = seed.drafts.filter((d) => d.agent === agent).length;
        return run(agent, `Created ${n} draft(s) for review.`, n, ranAt(agent));
      }),
    ],
  };
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
