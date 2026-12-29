import * as cheerio from "cheerio";
import { safeFetch, UrlNotAllowedError, type FetchOptions } from "./safe-fetch";
import type { PageSnapshot, SiteSnapshot } from "./types";

const MAX_PAGES = 5;
// Per-page cap on extracted text so a huge page can't blow up the prompt.
const MAX_TEXT_PER_PAGE = 12_000;
// The HTML parser (cheerio) gets extremely slow on pages with a huge number of tags
// (known advisories without a fixed release yet), so such pages are refused up front.
const MAX_TAGS = 20_000;
const INTERESTING = /(about|pricing|features|product|solutions|customers|why|how-it-works|platform)/i;

export function normalizeUrl(input: string): string {
  let u = input.trim();
  if (!/^https?:\/\//i.test(u)) {
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(u)) {
      throw new UrlNotAllowedError("Only http:// and https:// website addresses are supported.");
    }
    u = `https://${u}`;
  }
  if (!URL.canParse(u)) throw new UrlNotAllowedError("That doesn't look like a website address. Try something like yourcompany.com.");
  const parsed = new URL(u);
  parsed.hash = "";
  return parsed.toString();
}

type PageResponse = { ok: boolean; status: number; body: string; error?: Error };

/** Load a page of a user-supplied website. Never throws: `error` says why it could not be loaded. */
export async function fetchText(url: string, opts: FetchOptions = {}): Promise<PageResponse> {
  try {
    const { status, body } = await safeFetch(url, opts);
    return { ok: status >= 200 && status < 300, status, body };
  } catch (err) {
    return { ok: false, status: 0, body: "", error: err instanceof Error ? err : new Error(String(err)) };
  }
}

/** Turn a failed page load into an error the user can act on. */
export function loadError(url: string, page: PageResponse): Error {
  const err = page.error;
  if (err instanceof UrlNotAllowedError) return err;
  const code = (err as NodeJS.ErrnoException | undefined)?.code;
  const why =
    code === "ENOTFOUND" ? "no website was found at this address"
    : err?.name === "AbortError" || err?.name === "TimeoutError" ? "the website took too long to answer"
    : err ? err.message || code || "network error"
    : page.ok ? "the page is empty"
    : `status ${page.status}`;
  return new Error(`Could not load ${url}: ${why.replace(/\.$/, "")}.`);
}

export function parseHtml(html: string): cheerio.CheerioAPI {
  let tags = 0;
  for (const _ of html.matchAll(/<[a-z]/gi)) {
    if (++tags > MAX_TAGS) throw new Error("This page is too complex to analyse.");
  }
  return cheerio.load(html);
}

export function extractPage(url: string, html: string): PageSnapshot {
  const $ = parseHtml(html);
  const title = $("title").first().text().trim();
  const description =
    $('meta[name="description"]').attr("content")?.trim() ||
    $('meta[property="og:description"]').attr("content")?.trim() ||
    "";
  const headings = $("h1, h2, h3")
    .map((_, el) => $(el).text().replace(/\s+/g, " ").trim())
    .get()
    .filter(Boolean)
    .slice(0, 40);
  $("script, style, noscript, svg, iframe").remove();
  const text = $("body").text().replace(/\s+/g, " ").trim().slice(0, MAX_TEXT_PER_PAGE);
  return { url, title, description, headings, text };
}

function internalLinks(baseUrl: string, html: string): string[] {
  const $ = parseHtml(html);
  const base = new URL(baseUrl);
  const seen = new Set<string>();
  $("a[href]").each((_, el) => {
    try {
      const u = new URL($(el).attr("href")!, base);
      if (u.host !== base.host || !/^https?:$/.test(u.protocol)) return;
      u.hash = "";
      u.search = "";
      if (INTERESTING.test(u.pathname)) seen.add(u.toString());
    } catch {
      /* ignore bad hrefs */
    }
  });
  return [...seen];
}

/** Crawl the homepage plus a few high-signal internal pages (about, pricing, features…). */
export async function crawlSite(inputUrl: string): Promise<{ site: SiteSnapshot; homepageHtml: string }> {
  const url = normalizeUrl(inputUrl);
  const home = await fetchText(url);
  if (!home.ok || !home.body) {
    throw loadError(url, home);
  }
  const homePage = extractPage(url, home.body);
  const links = internalLinks(url, home.body).slice(0, MAX_PAGES - 1);
  const others = await Promise.all(
    links.map(async (l) => {
      const r = await fetchText(l, { timeoutMs: 10_000 });
      try {
        return r.ok ? extractPage(l, r.body) : null;
      } catch {
        return null; // one unreadable sub-page should not stop the analysis
      }
    }),
  );
  const pages = [homePage, ...others.filter((p): p is PageSnapshot => !!p)];
  return {
    site: { url, title: homePage.title, description: homePage.description, pages },
    homepageHtml: home.body,
  };
}

export function siteToPrompt(site: SiteSnapshot): string {
  return site.pages
    .map(
      (p) =>
        `<page url="${p.url}">\nTITLE: ${p.title}\nDESCRIPTION: ${p.description}\nHEADINGS: ${p.headings.join(" | ")}\nTEXT: ${p.text}\n</page>`,
    )
    .join("\n\n");
}
