// Public discussion sources the community agents listen to.
// Reddit: public JSON search (low volume, MVP only — commercial use needs Reddit's Data API agreement).
// Hacker News: the free Algolia HN Search API.

export type Thread = {
  source: "reddit" | "hackernews";
  title: string;
  url: string;
  snippet: string;
  community: string;
  score: number;
  comments: number;
  createdAt: string;
};

/** What a search over several keywords produced. No threads and no failures means "no results". */
export type SearchResult = { threads: Thread[]; searches: number; failures: string[] };

const UA = "PulsoraBot/0.1 (marketing research MVP)";

export async function searchReddit(query: string, subreddits: string[], limit = 8): Promise<Thread[]> {
  const subs = subreddits.slice(0, 5).map((s) => s.replace(/^r\//i, "").trim()).filter(Boolean);
  const q = subs.length ? `${query} (${subs.map((s) => `subreddit:${s}`).join(" OR ")})` : query;
  const url = `https://www.reddit.com/search.json?q=${encodeURIComponent(q)}&sort=relevance&t=month&limit=${limit}`;
  const json = (await getJson(url, { "user-agent": UA })) as {
    data?: { children?: { data: Record<string, unknown> }[] };
  } | null;
  if (!Array.isArray(json?.data?.children)) throw new Error("unexpected response");
  return json.data.children.map(({ data: d }) => ({
    source: "reddit" as const,
    title: String(d.title ?? ""),
    url: `https://www.reddit.com${d.permalink ?? ""}`,
    snippet: String(d.selftext ?? "").slice(0, 600),
    community: `r/${d.subreddit ?? "?"}`,
    score: Number(d.score ?? 0),
    comments: Number(d.num_comments ?? 0),
    createdAt: new Date(Number(d.created_utc ?? 0) * 1000).toISOString(),
  }));
}

export async function searchHackerNews(query: string, limit = 8): Promise<Thread[]> {
  const since = Math.floor(Date.now() / 1000) - 60 * 60 * 24 * 90;
  const url = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(query)}&tags=(story,ask_hn)&numericFilters=created_at_i>${since}&hitsPerPage=${limit}`;
  const json = (await getJson(url)) as { hits?: Record<string, unknown>[] } | null;
  if (!Array.isArray(json?.hits)) throw new Error("unexpected response");
  return json.hits.map((h) => ({
    source: "hackernews" as const,
    title: String(h.title ?? ""),
    url: `https://news.ycombinator.com/item?id=${h.objectID}`,
    snippet: String(h.story_text ?? "").replace(/<[^>]+>/g, " ").slice(0, 600),
    community: "Hacker News",
    score: Number(h.points ?? 0),
    comments: Number(h.num_comments ?? 0),
    createdAt: String(h.created_at ?? ""),
  }));
}

/** Fetch JSON or throw a short, human-readable reason. */
async function getJson(url: string, headers?: Record<string, string>): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url, { headers, signal: AbortSignal.timeout(10_000) });
  } catch (err) {
    throw new Error(err instanceof Error && err.name === "TimeoutError" ? "timed out" : "could not connect");
  }
  if (res.status === 429) throw new Error("rate limited, HTTP 429");
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json().catch(() => {
    throw new Error("unexpected response");
  });
}

/** Run several keyword searches and de-duplicate by URL. Failed searches are reported, not hidden. */
export async function findThreads(
  source: "reddit" | "hackernews",
  keywords: string[],
  subreddits: string[] = [],
): Promise<SearchResult> {
  const terms = keywords.slice(0, 3);
  const results = await Promise.allSettled(
    terms.map((k) => (source === "reddit" ? searchReddit(k, subreddits, 6) : searchHackerNews(k, 6))),
  );
  const byUrl = new Map<string, Thread>();
  const failures: string[] = [];
  for (const r of results) {
    if (r.status === "rejected") {
      failures.push(r.reason instanceof Error ? r.reason.message : String(r.reason));
      continue;
    }
    for (const t of r.value) if (t.title && !byUrl.has(t.url)) byUrl.set(t.url, t);
  }
  return { threads: [...byUrl.values()].slice(0, 12), searches: terms.length, failures };
}

/** One sentence for the activity log when a search failed or found nothing. */
export function searchNotice(label: string, { threads, searches, failures }: SearchResult): string | undefined {
  const why = [...new Set(failures)].join("; ");
  if (failures.length && failures.length === searches) {
    return `${label} search failed (${why}), so there are no thread replies, only original post ideas.`;
  }
  if (failures.length) {
    return `${failures.length} of ${searches} ${label} searches failed (${why}), so some threads may be missing.`;
  }
  return threads.length ? undefined : `No matching ${label} threads found.`;
}
