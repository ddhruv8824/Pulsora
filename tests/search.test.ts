import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { isolate, params } from "./helpers";

// Live (non-demo) agent code with a fake network: nothing here can reach Reddit, HN or the paid API.
isolate({ ANTHROPIC_API_KEY: "test-key" });

let search: () => Response;
let prompts: string[] = [];
globalThis.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  if (url.hostname === "api.anthropic.com") {
    prompts.push(String(init?.body));
    const text = JSON.stringify({
      replies: [{ threadIndex: 0, reason: "fits", reply: "Helpful reply" }],
      newPostIdeas: [{ community: "r/startups", title: "Idea", body: "Post body" }],
    });
    return Response.json({ id: "msg", type: "message", role: "assistant", model: "fake", content: [{ type: "text", text }], stop_reason: "end_turn", usage: { input_tokens: 1, output_tokens: 1 } });
  }
  if (url.hostname === "www.reddit.com" || url.hostname === "hn.algolia.com") return search();
  throw new Error(`Unexpected request to ${url.hostname}`);
};

async function run(agent: "reddit" | "hackernews") {
  const db = await import("../lib/db");
  const { POST } = await import("../app/api/projects/[id]/agents/[agent]/route");
  const { demoStrategy } = await import("../lib/demo");
  const site = { url: "https://acme.test/", title: "Acme", description: "", pages: [] };
  const project = await db.createProject({ url: site.url, site, strategy: demoStrategy(site), demo: false });
  const res = await POST(new Request("http://test", { method: "POST" }), params({ id: project.id, agent }));
  assert.equal(res.status, 200);
  const [activity] = await db.listRuns(project.id);
  return { message: activity.message, notice: (await res.json()).notice, titles: (await db.listDrafts(project.id)).map((d) => d.title) };
}

beforeEach(() => { prompts = []; });
const IDEA = "New post (r/startups): Idea";

test("a failed search is named in the activity message and the post ideas are kept", async () => {
  search = () => new Response("blocked", { status: 403 });
  for (const [agent, label] of [["reddit", "Reddit"], ["hackernews", "Hacker News"]] as const) {
    const r = await run(agent);
    assert.match(r.message, new RegExp(`^${label} search failed \\(HTTP 403\\).*Created 1 draft`));
    assert.match(r.notice, /search failed/);
    assert.deepEqual(r.titles, [IDEA]);
  }
  assert.match(prompts[0], /The thread search failed/);
});

test("an answer that is not search data counts as a failure", async () => {
  search = () => new Response("<html>login</html>");
  assert.match((await run("reddit")).message, /search failed \(unexpected response\)/);
  search = () => Response.json({ error: "x" });
  assert.match((await run("hackernews")).message, /search failed \(unexpected response\)/);
});

test("no results is not reported as a failure", async () => {
  search = () => Response.json({ data: { children: [] } });
  const r = await run("reddit");
  assert.equal(r.message, "No matching Reddit threads found. Created 1 draft(s) for review.");
  assert.deepEqual(r.titles, [IDEA]);
});

test("a partly failed search says so and still uses the threads it found", async () => {
  let n = 0;
  search = () => (n++ ? Response.json({ hits: [{ title: "Ask HN: tools?", objectID: "1" }] }) : new Response("", { status: 429 }));
  const r = await run("hackernews");
  assert.match(r.message, /^1 of 3 Hacker News searches failed \(rate limited, HTTP 429\)/);
  assert.deepEqual(r.titles.sort(), [IDEA, "Reply: Ask HN: tools?"]);
});

test("a normal search adds no notice", async () => {
  search = () => Response.json({ hits: [{ title: "Ask HN: tools?", objectID: "1" }] });
  assert.equal((await run("hackernews")).message, "Created 2 draft(s) for review.");
});
