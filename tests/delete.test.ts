import assert from "node:assert/strict";
import { test } from "node:test";
import { isolate, params } from "./helpers";

isolate({ PULSORA_SHOWCASE: "1" });

test("the showcase project cannot be deleted, normal projects can", async () => {
  const db = await import("../lib/db");
  const { DELETE } = await import("../app/api/projects/[id]/route");
  const del = (id: string) => DELETE(new Request("http://test", { method: "DELETE" }), params({ id }));

  const demo = (await db.getProject("demo"))!;
  assert.ok(demo.showcase);
  const drafts = (await db.listDrafts("demo")).length;
  assert.ok(drafts > 0);

  const refused = await del("demo");
  assert.equal(refused.status, 403);
  assert.match((await refused.json()).error, /can't be deleted/);
  assert.ok(await db.getProject("demo"));
  assert.equal((await db.listDrafts("demo")).length, drafts);

  const normal = await db.createProject({ url: demo.url, site: demo.site, strategy: demo.strategy, demo: true });
  assert.equal((await del(normal.id)).status, 200);
  assert.equal(await db.getProject(normal.id), undefined);
  assert.ok(await db.getProject("demo"));
});

test("the showcase project stays protected after showcase mode is switched off", async () => {
  process.env.PULSORA_SHOWCASE = "0";
  const { deleteProject } = await import("../lib/db");
  assert.equal(await deleteProject("demo"), false);
});
