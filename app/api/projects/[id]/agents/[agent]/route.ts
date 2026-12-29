import { NextResponse } from "next/server";
import { runAgent } from "@/lib/agents";
import { addDrafts, addRun, getProject, listRuns } from "@/lib/db";
import { SandboxFullError } from "@/lib/sandbox";
import { isSeedRun, isShowcase, loadSeed, sleep } from "@/lib/showcase";
import { describeError } from "@/lib/llm";
import { AGENTS, type AgentId } from "@/lib/types";

export const maxDuration = 300;

export async function POST(_req: Request, ctx: { params: Promise<{ id: string; agent: string }> }) {
  const { id, agent } = await ctx.params;
  if (!AGENTS.includes(agent as AgentId)) return NextResponse.json({ error: "Unknown agent" }, { status: 404 });
  const project = await getProject(id);
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  if (isShowcase() && project.showcase) {
    // Pre-generated batches, handed out one per click after a realistic pause.
    await sleep(3500 + Math.random() * 2500);
    const batches = (await loadSeed())?.reserve[agent as AgentId] ?? [];
    const done = (await listRuns(id)).filter((r) => r.agent === agent && r.status === "success" && !isSeedRun(r)).length;
    const batch = batches.length ? batches[done % batches.length] : [];
    try {
      await addDrafts(batch.map((d) => ({ ...d, projectId: id, agent: agent as AgentId })));
    } catch (err) {
      if (err instanceof SandboxFullError) return NextResponse.json({ error: err.message }, { status: 409 });
      throw err;
    }
    await addRun({ projectId: id, agent: agent as AgentId, status: "success", message: `Created ${batch.length} draft(s) for review.`, draftCount: batch.length, demo: false });
    return NextResponse.json({ count: batch.length });
  }

  try {
    const { drafts, demo, notice } = await runAgent(agent as AgentId, project);
    await addDrafts(drafts.map((d) => ({ ...d, projectId: id, agent: agent as AgentId })));
    const message = [notice, `Created ${drafts.length} draft(s) for review.`].filter(Boolean).join(" ");
    await addRun({ projectId: id, agent: agent as AgentId, status: "success", message, draftCount: drafts.length, demo });
    return NextResponse.json({ count: drafts.length, notice });
  } catch (err) {
    const message = describeError(err);
    await addRun({ projectId: id, agent: agent as AgentId, status: "error", message, draftCount: 0, demo: false });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
