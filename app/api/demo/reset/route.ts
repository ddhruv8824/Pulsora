import { NextResponse } from "next/server";
import { resetSandbox } from "@/lib/sandbox";
import { isShowcase } from "@/lib/showcase";

/** Showcase mode: put this visitor's sample data back to the start. */
export async function POST() {
  if (!isShowcase()) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await resetSandbox();
  return NextResponse.json({ ok: true });
}
