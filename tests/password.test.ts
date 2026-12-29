import assert from "node:assert/strict";
import { test } from "node:test";
import { NextRequest } from "next/server";
import { POST } from "../app/api/login/route";
import { ACCESS_COOKIE } from "../lib/access";
import { proxy } from "../proxy";
import { isolate } from "./helpers";

isolate({ DEMO_PASSWORD: "open-sesame" });

const login = (body: unknown) => POST(new Request("http://test/api/login", { method: "POST", body: JSON.stringify(body) }));
const visit = (path: string, cookie?: string, method = "GET") =>
  proxy(new NextRequest(`http://test${path}`, { method, headers: cookie ? { cookie: `${ACCESS_COOKIE}=${cookie}` } : {} }));
const passes = (res: Response) => res.headers.get("x-middleware-next") === "1";

test("a wrong or missing password is refused and sets no cookie", async () => {
  for (const body of [{ password: "nope" }, {}]) {
    const res = await login(body);
    assert.equal(res.status, 401);
    assert.equal(res.headers.get("set-cookie"), null);
  }
});

test("the right password sets a cookie that opens the app and is not the password", async () => {
  const res = await login({ password: "open-sesame" });
  assert.equal(res.status, 200);
  const cookie = res.cookies.get(ACCESS_COOKIE)!;
  assert.ok(cookie.httpOnly);
  assert.ok(!cookie.value.includes("open-sesame"));
  assert.ok(passes(await visit("/p/demo", cookie.value)));
});

test("without a valid cookie, pages go to /login and the API answers 401", async () => {
  for (const cookie of [undefined, "forged", "open-sesame"]) {
    const page = await visit("/p/demo", cookie);
    assert.equal(page.status, 307);
    assert.equal(page.headers.get("location"), "http://test/login?next=%2Fp%2Fdemo");
    assert.equal((await visit("/api/projects/demo", cookie, "DELETE")).status, 401);
  }
});

test("no DEMO_PASSWORD means no gate", async () => {
  delete process.env.DEMO_PASSWORD;
  assert.ok(passes(await visit("/p/demo")));
});
