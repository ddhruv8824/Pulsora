import { NextResponse } from "next/server";
import { deleteProject } from "@/lib/db";

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!(await deleteProject(id))) {
    return NextResponse.json({ error: "The demo project can't be deleted." }, { status: 403 });
  }
  return NextResponse.json({ ok: true });
}
