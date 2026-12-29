import { cookies } from "next/headers";
import { initialDb } from "./showcase";
import type { DB } from "./types";

// Showcase mode is public, so every visitor works on a private copy of the sample data:
// what one person approves, edits or generates is never shown to anyone else.
// Copies live in memory only. They are created on the first change and the least
// recently used ones are dropped, so the demo cannot fill up a small server.

export const VISITOR_COOKIE = "pulsora_visitor";
const VISITOR_ID = /^[0-9a-f-]{36}$/;
const MAX_SANDBOXES = 200;
const MAX_SIZE = 400_000; // characters of JSON per visitor; the sample data is about 100,000

export class SandboxFullError extends Error {
  constructor() {
    super("This demo session is full. Click “Start over” to reset the sample data.");
  }
}

// On globalThis because Next.js may load this module once for pages and once for API routes.
const store = globalThis as typeof globalThis & { __pulsoraSandboxes?: Map<string, string> };
const sandboxes = (store.__pulsoraSandboxes ??= new Map());

export const isVisitorId = (id: string | undefined): id is string => !!id && VISITOR_ID.test(id);

async function visitorId(): Promise<string | undefined> {
  const id = (await cookies()).get(VISITOR_COOKIE)?.value;
  return isVisitorId(id) ? id : undefined;
}

export async function readSandbox(): Promise<DB> {
  const id = await visitorId();
  const saved = id && sandboxes.get(id);
  return saved ? (JSON.parse(saved) as DB) : initialDb();
}

export async function writeSandbox(db: DB): Promise<void> {
  const id = await visitorId();
  if (!id) return; // no cookie: show the sample data, remember nothing
  const json = JSON.stringify(db);
  if (json.length > MAX_SIZE) throw new SandboxFullError();
  sandboxes.delete(id); // re-insert, so the Map stays ordered by last use
  sandboxes.set(id, json);
  if (sandboxes.size > MAX_SANDBOXES) sandboxes.delete(sandboxes.keys().next().value!);
}

export async function resetSandbox(): Promise<void> {
  const id = await visitorId();
  if (id) sandboxes.delete(id);
}
