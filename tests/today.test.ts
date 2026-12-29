import assert from "node:assert/strict";
import { test } from "node:test";
import { planDay, todaysTasks } from "../lib/today";
import { asVisitor, fakeCookies, isolate, params } from "./helpers";

isolate({ PULSORA_SHOWCASE: "1" });
fakeCookies();

test("to-dos can be ticked, finish by themselves, and reject unknown ids", async () => {
  const db = await import("../lib/db");
  const { PATCH } = await import("../app/api/projects/[id]/tasks/route");
  const patch = async (task: unknown, done: unknown = true) =>
    (await PATCH(new Request("http://test", { method: "PATCH", body: JSON.stringify({ task, done }) }), params({ id: "demo" }))).status;
  const tasks = async () => todaysTasks((await db.getProject("demo"))!, await db.listDrafts("demo"));
  const isDone = async (id: string) => (await tasks()).find((t) => t.id === id)!.done;
  asVisitor(crypto.randomUUID());

  assert.deepEqual((await tasks()).map((t) => t.id), ["review", "share", "day:2", "fix:4", "fix:5"]);
  assert.equal(await patch("day:2"), 200);
  assert.equal(await isDone("day:2"), true);
  assert.equal(await patch("day:2", false), 200);
  assert.equal(await isDone("day:2"), false);
  for (const bad of ["review", "day:99", "fix:-1", "__proto__", 5, undefined]) assert.equal(await patch(bad), 400, String(bad));

  assert.equal(await isDone("review"), false);
  for (const d of await db.listDrafts("demo")) if (d.status === "pending") await db.updateDraft(d.id, { status: "rejected" });
  assert.equal(await isDone("review"), true);
});

test("real projects follow the calendar", async () => {
  const { loadSeed } = await import("../lib/showcase");
  const { project } = (await loadSeed())!;
  const real = { ...project, showcase: undefined, createdAt: "2026-01-01T00:00:00Z" };
  assert.equal(planDay(real, Date.parse("2026-01-01T12:00:00Z")), 0);
  assert.equal(planDay(real, Date.parse("2026-01-04T12:00:00Z")), 3);
  assert.equal(planDay(real, Date.parse("2026-03-01T00:00:00Z")), 6);
});
