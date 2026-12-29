import { NextResponse } from "next/server";
import { getProject, setTaskDone } from "@/lib/db";
import { SandboxFullError } from "@/lib/sandbox";
import { isManualTask } from "@/lib/today";

/** Tick or untick one of today's to-dos. */
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const { task, done } = (await req.json().catch(() => ({}))) as { task?: unknown; done?: unknown };
  const project = await getProject(id);
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  if (!isManualTask(project, task) || typeof done !== "boolean") return NextResponse.json({ error: "Unknown task" }, { status: 400 });
  try {
    await setTaskDone(id, task, done);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof SandboxFullError) return NextResponse.json({ error: err.message }, { status: 409 });
    throw err;
  }
}
