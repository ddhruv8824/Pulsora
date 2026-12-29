import assert from "node:assert/strict";
import dns from "node:dns";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, mock, test } from "node:test";
import zlib from "node:zlib";
import { fetchText, normalizeUrl, parseHtml } from "../lib/crawl";
import { createSafeFetch, isBlockedAddress, safeFetch, UrlNotAllowedError } from "../lib/safe-fetch";
import { runChecks } from "../lib/seo";
import { isolate } from "./helpers";

isolate({ PULSORA_DEMO: "1" });

// A local site. The test fetcher treats 127.0.0.1 as "public" and every other rule stays real.
let hits: string[] = [];
const server = http.createServer((req, res) => {
  const path = req.url!;
  hits.push(path);
  const to = new URL(path, "http://x").searchParams.get("to");
  if (to) return void res.writeHead(302, { location: to }).end();
  if (path === "/loop") return void res.writeHead(302, { location: "/loop" }).end();
  if (path === "/gzip") return void res.writeHead(200, { "content-encoding": "gzip" }).end(zlib.gzipSync("héllo"));
  if (path === "/bomb") return void res.writeHead(200, { "content-encoding": "gzip" }).end(zlib.gzipSync(Buffer.alloc(5_000_000)));
  if (path === "/big") return void res.end("x".repeat(5_000_000));
  res.end("hello");
});
let base = "";
before(async () => {
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  base = `http://site.test:${(server.address() as AddressInfo).port}`;
});
after(() => server.close());

const RECORDS: Record<string, string[]> = {
  "site.test": ["127.0.0.1"],
  "evil.test": ["10.0.0.1"],
  "mixed.test": ["127.0.0.1", "169.254.169.254"],
  "evil6.test": ["fd00:ec2::254"],
};
const testFetch = createSafeFetch({
  isBlocked: (ip) => ip !== "127.0.0.1" && isBlockedAddress(ip),
  lookup: (host, _options, cb) =>
    cb(null, (RECORDS[host] ?? []).map((address) => ({ address, family: address.includes(":") ? 6 : 4 }))),
});

test("private, link-local and metadata IPs are blocked, public ones are not", () => {
  for (const ip of [
    "0.0.0.0", "10.1.2.3", "100.100.100.200", "127.0.0.1", "168.63.129.16", "169.254.169.254", "172.16.0.1", "172.31.255.255",
    "192.168.1.1", "224.0.0.1", "255.255.255.255", "::", "::1", "fe80::1", "fe80::1%eth0", "fc00::1", "fd00:ec2::254", "ff02::1",
    "::ffff:127.0.0.1", "::ffff:8.8.8.8", "64:ff9b::a00:1", "2002:7f00:1::", "2001:db8::1", "not-an-ip",
  ]) assert.equal(isBlockedAddress(ip), true, ip);
  for (const ip of ["8.8.8.8", "93.184.216.34", "172.32.0.1", "100.128.0.1", "2606:4700:4700::1111", "2a00:1450:4001::1"]) {
    assert.equal(isBlockedAddress(ip), false, ip);
  }
});

test("forbidden URLs are refused before any request is made", async () => {
  for (const url of [
    "http://localhost:3000", "http://LOCALHOST./", "http://app.localhost", "http://127.0.0.1", "http://2130706433", "http://0x7f.1",
    "http://0177.0.0.1", "http://[::1]", "http://[::ffff:169.254.169.254]", "http://169.254.169.254/latest/meta-data/",
    "http://metadata.google.internal", "http://192.168.0.1", "ftp://example.com", "file:///etc/passwd",
  ]) await assert.rejects(safeFetch(url), UrlNotAllowedError, url);
});

test("a public-looking domain that resolves to a private IP is refused", async () => {
  for (const host of ["evil.test", "mixed.test", "evil6.test"]) {
    await assert.rejects(testFetch(`http://${host}/`), UrlNotAllowedError, host);
  }
});

test("redirects are followed, but every hop is checked again", async () => {
  assert.deepEqual(await testFetch(`${base}/?to=/ok`), { status: 200, body: "hello" });
  for (const to of ["http://169.254.169.254/", "http://localhost/", "http://evil.test/", "http://[::1]/", "file:///etc/passwd"]) {
    await assert.rejects(testFetch(`${base}/?to=${encodeURIComponent(to)}`), UrlNotAllowedError, to);
  }
});

test("endless redirects and oversized responses are stopped", async () => {
  hits = [];
  await assert.rejects(testFetch(`${base}/loop`), /redirected more than 5 times/);
  assert.equal(hits.length, 6);
  await assert.rejects(testFetch(`${base}/big`), /too large/);
  await assert.rejects(testFetch(`${base}/bomb`), /too large/);
  assert.equal((await testFetch(`${base}/big`, { maxBytes: 1000, truncate: true })).body.length, 1000);
  assert.equal((await testFetch(`${base}/gzip`)).body, "héllo");
});

test("the crawler and the audit's robots/sitemap/llms requests use the guard", async () => {
  // Real app code, with DNS pointing a normal-looking domain at our local server.
  const lookup = mock.method(dns, "lookup", (_host: string, _options: unknown, cb: (e: null, a: dns.LookupAddress[]) => void) =>
    cb(null, [{ address: "127.0.0.1", family: 4 }]));
  hits = [];
  assert.ok((await fetchText(base)).error instanceof UrlNotAllowedError);
  const checks = await runChecks(base, "<html></html>");
  for (const id of ["robots", "sitemap", "llms"]) assert.equal(checks.find((c) => c.id === id)!.status, "warn", id);
  assert.equal(lookup.mock.callCount(), 4);
  assert.deepEqual(hits, []);
  lookup.mock.restore();
});

test("the user gets a clear message and a 400", async () => {
  const { POST } = await import("../app/api/projects/route");
  for (const [url, message] of [
    ["http://169.254.169.254/", /private or internal network/],
    ["localhost:3000", /private or internal network/],
    ["ftp://example.com", /Only http/],
    ["not a website", /doesn't look like a website address/],
  ] as const) {
    const res = await POST(new Request("http://test", { method: "POST", body: JSON.stringify({ url }) }));
    assert.equal(res.status, 400, url);
    assert.match((await res.json()).error, message);
  }
});

test("normal input still works, and pages built to choke the parser are refused", () => {
  assert.equal(normalizeUrl(" example.com:8080/a#b "), "https://example.com:8080/a");
  assert.equal(parseHtml("<title>Hi</title>")("title").text(), "Hi");
  assert.throws(() => parseHtml("<div>".repeat(100_000)), /too complex/);
});
