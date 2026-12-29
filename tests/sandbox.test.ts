import assert from "node:assert/strict";
import { test } from "node:test";
import { NextRequest } from "next/server";
import { asVisitor, fakeCookies, isolate, params } from "./helpers";

// DEMO_PASSWORD is still set on the server: showcase mode must be open anyway.
isolate({ PULSORA_SHOWCASE: "1", DEMO_PASSWORD: "old-password" });
fakeCookies();

test("the showcase demo opens without a password and gives each visitor an id", async () => {
  const { proxy } = await import("../proxy");
  for (const path of ["/", "/p/demo", "/api/projects"]) {
    const res = await proxy(new NextRequest(`http://test${path}`));
    assert.equal(res.headers.get("x-middleware-next"), "1", path);
    assert.match(res.cookies.get("pulsora_visitor")!.value, /^[0-9a-f-]{36}$/);
  }
  const known = new NextRequest("http://test/", { headers: { cookie: `pulsora_visitor=${crypto.randomUUID()}` } });
  assert.equal((await proxy(known)).cookies.get("pulsora_visitor"), undefined);
});

test("visitors never see each other's changes, and can start over", async () => {
  const db = await import("../lib/db");
  const { PATCH } = await import("../app/api/drafts/[id]/route");
  const { POST: reset } = await import("../app/api/demo/reset/route");
  const edit = (body: object) => PATCH(new Request("http://test", { method: "PATCH", body: JSON.stringify(body) }), params({ id: "seed0" }));
  const title = async () => (await db.listDrafts("demo")).find((d) => d.id === "seed0")!.title;
  const [ann, bob] = [crypto.randomUUID(), crypto.randomUUID()];

  asVisitor(ann);
  const original = await title();
  assert.equal((await edit({ title: "Edited" })).status, 200);
  assert.equal(await title(), "Edited");
  asVisitor(bob);
  assert.equal(await title(), original);
  asVisitor(undefined);
  await edit({ title: "No cookie" });
  assert.equal(await title(), original);

  asVisitor(ann);
  assert.equal((await edit({ body: "x".repeat(500_000) })).status, 409);
  assert.equal(await title(), "Edited");
  assert.equal((await reset()).status, 200);
  assert.equal(await title(), original);
});

test("the sample queue has every status and every agent has history", async () => {
  const db = await import("../lib/db");
  const { AGENTS } = await import("../lib/types");
  asVisitor(crypto.randomUUID());
  const [drafts, runs] = [await db.listDrafts("demo"), await db.listRuns("demo")];
  for (const s of ["pending", "approved", "posted", "rejected"]) assert.ok(drafts.some((d) => d.status === s), s);
  for (const a of AGENTS) assert.ok(runs.some((r) => r.agent === a) && drafts.some((d) => d.agent === a), a);
});

test("the public sample is a made-up company with a consistent audit", async () => {
  const { loadSeed, isFictional } = await import("../lib/showcase");
  const { scoreChecks } = await import("../lib/seo");
  const seed = (await loadSeed())!;
  assert.ok(isFictional(seed.project.url));
  assert.equal(seed.project.audit!.score, scoreChecks(seed.project.audit!.checks));
  for (const page of seed.project.site.pages) assert.ok(isFictional(page.url));
});
