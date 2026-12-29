import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import type { Readable } from "node:stream";
import zlib from "node:zlib";

// The only way the app may load a website that a user typed in.
// It refuses anything that is not a public http(s) address, so nobody can use the
// server to reach localhost, the hosting network or a cloud metadata service.
//
// The check runs on the hostname AND on the IP it resolves to. The connection uses
// exactly the addresses that were checked (custom `lookup`), so a domain cannot pass
// the check and then switch to a private IP. Every redirect goes through it again.

const UA = "Mozilla/5.0 (compatible; PulsoraBot/0.1; +https://example.com/bot)";
export const MAX_REDIRECTS = 5;
export const MAX_BYTES = 3 * 1024 * 1024;

/** The address is not one we are willing to visit (as opposed to a site that is down). */
export class UrlNotAllowedError extends Error {}

const PRIVATE_MESSAGE =
  "This address can't be analysed because it points to a private or internal network. Enter a public website, for example yourcompany.com.";

const blockedV4 = new net.BlockList();
for (const [subnet, prefix] of [
  ["0.0.0.0", 8], // "this" network
  ["10.0.0.0", 8], // private
  ["100.64.0.0", 10], // carrier NAT, includes Alibaba metadata
  ["127.0.0.0", 8], // loopback
  ["168.63.129.16", 32], // Azure platform service
  ["169.254.0.0", 16], // link-local, includes AWS/GCP/Azure metadata
  ["172.16.0.0", 12], // private
  ["192.0.0.0", 24], // protocol assignments
  ["192.0.2.0", 24], // documentation
  ["192.88.99.0", 24], // 6to4 relay
  ["192.168.0.0", 16], // private
  ["198.18.0.0", 15], // benchmarking
  ["198.51.100.0", 24], // documentation
  ["203.0.113.0", 24], // documentation
  ["224.0.0.0", 4], // multicast
  ["240.0.0.0", 4], // reserved + broadcast
] as const) blockedV4.addSubnet(subnet, prefix, "ipv4");

// IPv6 is the other way round: only global unicast (2000::/3) is public. That already
// excludes ::1, fe80::, fc00::/7 (AWS metadata) and IPv4-mapped/NAT64 addresses.
const globalV6 = new net.BlockList();
globalV6.addSubnet("2000::", 3, "ipv6");
const blockedV6 = new net.BlockList();
for (const [subnet, prefix] of [
  ["2001::", 23], // Teredo and other special-purpose ranges
  ["2001:db8::", 32], // documentation
  ["2002::", 16], // 6to4, can embed a private IPv4
  ["3fff::", 20], // documentation
] as const) blockedV6.addSubnet(subnet, prefix, "ipv6");

export function isBlockedAddress(address: string): boolean {
  const ip = address.replace(/%.*$/, ""); // drop an IPv6 zone such as fe80::1%eth0
  const family = net.isIP(ip);
  if (family === 4) return blockedV4.check(ip, "ipv4");
  if (family === 6) return !globalV6.check(ip, "ipv6") || blockedV6.check(ip, "ipv6");
  return true;
}

const BLOCKED_HOST = /(^|\.)(localhost|localdomain|local|internal|intranet|lan|home\.arpa)$/;

type Lookup = (
  hostname: string,
  options: { all: true },
  callback: (err: NodeJS.ErrnoException | null, addresses: dns.LookupAddress[]) => void,
) => void;

export type FetchOptions = {
  timeoutMs?: number;
  maxBytes?: number;
  /** Keep the first `maxBytes` of a bigger response instead of failing. */
  truncate?: boolean;
};
export type FetchResult = { status: number; body: string };

/** The parameters exist for the tests; the app only uses `safeFetch` below. */
export function createSafeFetch({
  isBlocked = isBlockedAddress,
  lookup = (host, options, cb) => dns.lookup(host, options, cb),
}: { isBlocked?: (ip: string) => boolean; lookup?: Lookup } = {}) {
  function assertAllowed(url: URL) {
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new UrlNotAllowedError("Only http:// and https:// website addresses are supported.");
    }
    const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
    // `URL` has already turned forms like 2130706433 or 0x7f.1 into 127.0.0.1.
    if (BLOCKED_HOST.test(host) || (net.isIP(host) && isBlocked(host))) throw new UrlNotAllowedError(PRIVATE_MESSAGE);
  }

  const guardedLookup: net.LookupFunction = (hostname, options, callback) => {
    lookup(hostname, { all: true }, (err, addresses) => {
      if (err) return callback(err, "", 0);
      if (!addresses.length || addresses.some((a) => isBlocked(a.address))) {
        return callback(new UrlNotAllowedError(PRIVATE_MESSAGE), "", 0);
      }
      if (options.all) return callback(null, addresses);
      callback(null, addresses[0].address, addresses[0].family);
    });
  };

  function request(url: URL, signal: AbortSignal): Promise<http.IncomingMessage> {
    return new Promise((resolve, reject) => {
      const req = (url.protocol === "https:" ? https : http).get(
        url,
        {
          agent: false,
          lookup: guardedLookup,
          signal,
          headers: { "user-agent": UA, accept: "text/html,application/xhtml+xml,*/*", "accept-encoding": "gzip, deflate, br" },
        },
        resolve,
      );
      req.on("error", reject);
    });
  }

  return async function safeFetch(input: string, opts: FetchOptions = {}): Promise<FetchResult> {
    // One deadline for DNS, every redirect and the download together.
    const signal = AbortSignal.timeout(opts.timeoutMs ?? 15_000);
    let url = new URL(input);
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      assertAllowed(url);
      const res = await request(url, signal);
      const status = res.statusCode ?? 0;
      if ([301, 302, 303, 307, 308].includes(status) && res.headers.location) {
        res.destroy();
        url = new URL(res.headers.location, url);
        continue;
      }
      return { status, body: await readBody(res, opts.maxBytes ?? MAX_BYTES, !!opts.truncate) };
    }
    throw new Error(`The website redirected more than ${MAX_REDIRECTS} times.`);
  };
}

/** Reads at most `maxBytes`, counted after decompression so a small "zip bomb" is caught too. */
async function readBody(res: http.IncomingMessage, maxBytes: number, truncate: boolean): Promise<string> {
  const encoding = res.headers["content-encoding"]?.toLowerCase().trim();
  const decoder =
    encoding === "gzip" || encoding === "x-gzip" ? zlib.createGunzip()
    : encoding === "deflate" ? zlib.createInflate()
    : encoding === "br" ? zlib.createBrotliDecompress()
    : null;
  let stream: Readable = res;
  if (decoder) {
    res.on("error", (err) => decoder.destroy(err));
    stream = res.pipe(decoder);
  }
  const chunks: Buffer[] = [];
  let size = 0;
  try {
    for await (const chunk of stream as AsyncIterable<Buffer>) {
      size += chunk.length;
      if (size > maxBytes) {
        if (!truncate) throw new Error(`The page is too large (over ${Math.round(maxBytes / 1024 / 1024)} MB).`);
        chunks.push(chunk.subarray(0, chunk.length - (size - maxBytes)));
        break;
      }
      chunks.push(chunk);
    }
  } finally {
    res.destroy();
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

export const safeFetch = createSafeFetch();
