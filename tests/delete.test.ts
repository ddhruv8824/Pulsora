import assert from "node:assert/strict";
import { test } from "node:test";
import { asVisitor, fakeCookies, isolate, params } from "./helpers";

isolate({ PULSORA_SHOWCASE: "1" });
fakeCookies();

async function del(id: string) {
  const { DELETE } = await import("../app/api/projects/[id]/route");
  return DELETE(new Request("http://test", { method: "DELETE" }), params({ id }));
}

test("the showcase project cannot be deleted in showcase mode", async () => {
  const db = await import("../lib/db");
  asVisitor(crypto.randomUUID());
  const drafts = (await db.listDrafts("demo")).length;
  assert.ok(drafts > 0);
  const refused = await del("demo");
  assert.equal(refused.status, 403);
  assert.match((await refused.json()).error, /can't be deleted/);
  assert.ok(await db.getProject("demo"));
  assert.equal((await db.listDrafts("demo")).length, drafts);
});

test("outside showcase mode, normal projects can be deleted and showcase ones cannot", async () => {
  const db = await import("../lib/db");
  const sample = (await db.getProject("demo"))!;
  process.env.PULSORA_SHOWCASE = "0";
  const base = { url: sample.url, site: sample.site, strategy: sample.strategy, demo: true };
  const normal = await db.createProject(base);
  const showcase = await db.createProject({ ...base, showcase: true });
  assert.equal((await del(normal.id)).status, 200);
  assert.equal(await db.getProject(normal.id), undefined);
  assert.equal((await del(showcase.id)).status, 403);
  assert.ok(await db.getProject(showcase.id));
});
