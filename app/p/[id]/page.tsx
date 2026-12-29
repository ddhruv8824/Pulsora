import Link from "next/link";
import { CHANNELS } from "@/components/ChannelIcon";
import { ChannelBox, trend } from "@/components/home/ChannelBox";
import { JourneyMap, type Stop } from "@/components/home/JourneyMap";
import { TodayList } from "@/components/home/TodayList";
import { VisitorMap } from "@/components/home/VisitorMap";
import { AGENT_META } from "@/lib/agents";
import { getProject, listDrafts, listRuns } from "@/lib/db";
import { planDay, todaysTasks } from "@/lib/today";
import type { AgentRun, Metrics } from "@/lib/types";

const num = (n: number) => n.toLocaleString("en");
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

function vsLastWeek(now: number, before: number) {
  if (!before) return null;
  const pct = Math.round(((now - before) / before) * 100);
  return { up: pct >= 0, text: `${pct >= 0 ? "▲" : "▼"} ${Math.abs(pct)}% ${pct >= 0 ? "more" : "less"} than last week` };
}

function summarise(m: Metrics) {
  const channels = CHANNELS.flatMap((c) => (m.channels[c.id] ? [{ ...c, stats: m.channels[c.id]! }] : []));
  const week = (back: number) => sum(channels.map((c) => c.stats.weeklyViews.at(-1 - back) ?? 0));
  return {
    channels,
    views: week(0),
    viewsBefore: week(1),
    visits: sum(channels.map((c) => c.stats.visits)),
    followers: sum(channels.filter((c) => c.stats.audience.label === "Followers").map((c) => c.stats.audience.value)),
    newFollowers: sum(channels.filter((c) => c.stats.audience.label === "Followers").map((c) => c.stats.audience.change)),
    best: channels.toSorted((a, b) => b.stats.visits - a.stats.visits)[0],
    slowing: channels.find((c) => trend(c.stats.weeklyViews).icon === "▼"),
  };
}

const runName = (r: AgentRun) =>
  r.agent in AGENT_META ? AGENT_META[r.agent as keyof typeof AGENT_META].name
  : r.agent === "documents" ? "Strategy documents"
  : r.agent === "seo" ? "Website audit"
  : "Strategy";

function Tile({ label, value, note, up, color, children }: { label: string; value: string; note?: string; up?: boolean; color: string; children?: React.ReactNode }) {
  return (
    <div className="panel p-4" style={{ background: color }}>
      <div className="text-sm">{label}</div>
      <div className="mt-1 text-3xl font-semibold">{value}</div>
      {note && <div className={`mt-1 text-xs font-medium ${up === undefined ? "muted" : up ? "text-[#006c10]" : "text-[#8a2b00]"}`}>{note}</div>}
      {children}
    </div>
  );
}

function Bar({ value, color, track }: { value: number; color: string; track: string }) {
  return (
    <div aria-hidden="true" className="mt-2 h-3 overflow-hidden rounded-full" style={{ background: track }}>
      <div className="h-full rounded-full" style={{ width: `${Math.min(Math.max(value, 0), 1) * 100}%`, background: color }} />
    </div>
  );
}

export default async function Home({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const project = (await getProject(id))!;
  const [drafts, runs] = await Promise.all([listDrafts(id), listRuns(id)]);
  const s = project.strategy;
  const base = `/p/${id}`;
  const count = (st: string) => drafts.filter((d) => d.status === st).length;
  const [pending, approved, posted] = [count("pending"), count("approved"), count("posted")];

  const tasks = todaysTasks(project, drafts);
  const next = tasks.find((t) => !t.done);
  const m = project.metrics;
  const sm = m && summarise(m);
  const viewChange = sm && vsLastWeek(sm.views, sm.viewsBefore);
  const visitChange = m && sm && vsLastWeek(sm.visits, m.visitsLastWeek);

  const today = planDay(project);
  const done = new Set(project.doneTasks);
  const planDone = s.firstWeekPlan.filter((_, i) => done.has(`day:${i}`)).length;

  const stops: Stop[] = [
    { title: "We read your website", text: `${project.site.pages.length} page${project.site.pages.length === 1 ? "" : "s"}`, href: project.showcase ? `${base}/how` : `${base}/audit`, done: true },
    { title: "Plan is written", text: "Who to reach, and how", href: `${base}/strategy`, done: true },
    { title: "Agents write drafts", text: drafts.length ? `${drafts.length} drafts ready` : "Not started", href: `${base}/agents`, done: drafts.length > 0 },
    { title: "You say yes or no", text: pending ? `${pending} waiting for you` : "Nothing waiting", href: `${base}/queue`, done: drafts.length > 0 && pending === 0 },
    { title: "Posts go out", text: approved ? `${approved} ready to share` : `${posted} shared`, href: `${base}/queue?status=approved`, done: pending === 0 && approved === 0 && posted > 0 },
    { title: "Customers arrive", text: m ? `${m.signups} sign-ups this week` : "The goal", href: "#visitors", done: false },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* The one-minute answer */}
      <section className="relative overflow-hidden rounded-3xl bg-ink p-6 text-white sm:p-8">
        <svg aria-hidden="true" className="absolute inset-y-0 right-0 hidden h-full w-1/2 md:block" viewBox="0 0 400 240" preserveAspectRatio="xMaxYMid slice" fill="none" strokeWidth="7" opacity=".5">
          {CHANNELS.map((c, i) => <path key={c.id} stroke={c.color} d={`M${120 + i * 14} 260C${190 + i * 14} 150 ${230 + i * 10} ${150 - i * 18} 420 ${20 + i * 14}`} />)}
        </svg>
        <div className="relative max-w-2xl">
          <h1 className="text-base font-medium">Hello, {s.companyName} 👋</h1>
          {sm ? (
            <>
              <p className="mt-3 text-5xl font-semibold tracking-tight">{num(sm.views)}</p>
              <p className="mt-1 text-lg">times people saw you this week{viewChange && <span className="ml-2 inline-block rounded-full bg-white/15 px-2.5 py-0.5 text-sm font-medium">{viewChange.text}</span>}</p>
            </>
          ) : (
            <p className="mt-3 text-3xl font-semibold tracking-tight">{drafts.length ? `${drafts.length} drafts written, ${pending} waiting for you` : "Your marketing plan is ready"}</p>
          )}
          <div className="mt-6 rounded-2xl bg-white/10 p-4 backdrop-blur-sm">
            <div className="text-sm">{next ? "Your next move" : "Today"}</div>
            <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 text-lg font-semibold">{next ? next.title : "Everything is done. Enjoy your day!"}</div>
              {next && <Link href={next.href} className="btn btn-sun font-semibold">Start now →</Link>}
            </div>
          </div>
          {project.showcase && (
            <p className="mt-4 text-sm">New here? <Link href={`${base}/how`} className="underline">See how it works</Link> or <Link href="/?start=1" className="underline">watch the AI do its first analysis</Link>.</p>
          )}
        </div>
      </section>

      {/* The key numbers */}
      <section aria-label="Key numbers" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {m && sm ? (
          <>
            <Tile label="Followers" value={num(sm.followers)} note={`▲ ${num(sm.newFollowers)} new this week`} up color="#e8f2fe" />
            <Tile label="Website visits" value={num(sm.visits)} note={visitChange?.text} up={visitChange?.up} color="#e0f7f1" />
            <Tile label="New sign-ups" value={num(m.signups)} note={vsLastWeek(m.signups, m.signupsLastWeek)?.text} up={m.signups >= m.signupsLastWeek} color="#fff3d6" />
          </>
        ) : (
          <>
            <Tile label="Waiting for you" value={num(pending)} color="#e8f2fe" />
            <Tile label="Ready to share" value={num(approved)} color="#e0f7f1" />
            <Tile label="Already posted" value={num(posted)} color="#fff3d6" />
          </>
        )}
        <Tile label="Website health" value={project.audit ? `${project.audit.score} / 100` : "Not checked"} color="#fdeaf2">
          {project.audit && <Bar value={project.audit.score / 100} color="#b83a72" track="#f6cbdd" />}
        </Tile>
      </section>

      {/* What to do */}
      <div className="grid gap-6 lg:grid-cols-5">
        <section className="panel p-5 lg:col-span-3">
          <h2 className="mb-3 text-lg font-semibold">What to do today</h2>
          <TodayList projectId={id} tasks={tasks} />
        </section>

        <section className="panel p-5 lg:col-span-2">
          <h2 className="text-lg font-semibold">This week</h2>
          <p className="mt-3 text-sm font-medium">{planDone} of {s.firstWeekPlan.length} days done</p>
          <div aria-hidden="true" className="mt-2 flex gap-1">
            {s.firstWeekPlan.map((d, i) => (
              <span key={d.day} className={`h-3 flex-1 rounded-full ${done.has(`day:${i}`) ? "bg-[#257de0]" : i === today ? "bg-[#ffc84a]" : "bg-[#dbe2ee]"}`} />
            ))}
          </div>
          <ol className="mt-4 space-y-2.5">
            {s.firstWeekPlan.map((d, i) => {
              const ok = done.has(`day:${i}`);
              return (
                <li key={d.day} className={`flex gap-3 text-sm ${i === today ? "-mx-2 rounded-lg bg-[#fff3d6] px-2 py-1.5" : ""}`}>
                  <span className="w-14 shrink-0 font-semibold">{ok ? "✓ " : ""}{i === today ? "Today" : d.day}</span>
                  <span className={ok ? "muted" : ""}>{d.task}</span>
                </li>
              );
            })}
          </ol>
        </section>
      </div>

      <section className="panel p-5">
        <h2 className="text-lg font-semibold">Your journey to new customers</h2>
        <p className="mb-6 text-sm muted">Green is done. Press any stop to open it.</p>
        <JourneyMap stops={stops} />
      </section>

      {/* One box per channel */}
      <section>
        <h2 className="text-lg font-semibold">Your channels</h2>
        <p className="mb-3 text-sm muted">{sm ? "Followers, views and your last post, one box for each place you are active." : "One box for each place your agents write for."}</p>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {CHANNELS.map((c) => {
            const mine = drafts.filter((d) => d.agent === c.id);
            return <ChannelBox key={c.id} projectId={id} channel={c} stats={m?.channels[c.id]} pending={mine.filter((d) => d.status === "pending").length} total={mine.length} />;
          })}
        </div>
      </section>

      {m && sm && (
        <>
          <div className="grid gap-6 lg:grid-cols-5">
            <section id="visitors" className="panel flex min-w-0 scroll-mt-6 flex-col p-5 lg:col-span-3">
              <h2 className="text-lg font-semibold">Where your visitors come from</h2>
              <p className="mb-4 text-sm muted">Website visits this week. A wider stream means more people.</p>
              <VisitorMap metrics={m} />
            </section>

            <div className="min-w-0 space-y-6 lg:col-span-2">
              <section className="panel p-5">
                <h2 className="text-lg font-semibold">What this means</h2>
                <ul className="mt-3 space-y-3 text-sm">
                  {sm.best && <li>🏆 <b>{sm.best.name}</b> brings the most visitors: {num(sm.best.stats.visits)} this week. Keep going here.</li>}
                  {sm.slowing && <li>👀 <b>{sm.slowing.name}</b> is slowing down. Write something new, or spend that time on {sm.best.name}.</li>}
                  <li>🙋 {num(m.signups)} visitors signed up{m.signups > m.signupsLastWeek ? `, ${m.signups - m.signupsLastWeek} more than last week` : ""}.</li>
                </ul>
              </section>
              <section className="panel p-5">
                <h2 className="text-lg font-semibold">90-day goals</h2>
                <ul className="mt-3 space-y-4">
                  {m.goals.map((g, i) => {
                    const [color, track] = [["#257de0", "#d6e6fb"], ["#00b894", "#cdeee6"], ["#f2a600", "#fdebc4"]][i % 3];
                    return (
                      <li key={g.label} className="text-sm">
                        <div className="flex justify-between gap-3"><span>{g.label}</span><span className="shrink-0"><b>{num(g.now)}</b> of {num(g.target)}</span></div>
                        <Bar value={g.now / g.target} color={color} track={track} />
                      </li>
                    );
                  })}
                </ul>
              </section>
            </div>
          </div>

          <details className="panel min-w-0 p-5">
            <summary className="cursor-pointer font-semibold">See all channel numbers in a table</summary>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm tabular-nums">
                <thead className="muted"><tr>{["Channel", "Audience", "New", "Views this week", "Views last week", "Website visits", "Last post views"].map((h) => <th key={h} className="py-2 pr-4 font-medium">{h}</th>)}</tr></thead>
                <tbody>
                  {sm.channels.map(({ id: cid, name, stats }) => (
                    <tr key={cid} className="border-t border-app">
                      <th className="py-2 pr-4 font-medium">{name}</th>
                      <td className="pr-4">{num(stats.audience.value)} <span className="muted">{stats.audience.label.toLowerCase().replace("ai ", "AI ")}</span></td>
                      <td className="pr-4">+{stats.audience.change}</td>
                      <td className="pr-4">{num(stats.weeklyViews.at(-1) ?? 0)}</td>
                      <td className="pr-4">{num(stats.weeklyViews.at(-2) ?? 0)}</td>
                      <td className="pr-4">{num(stats.visits)}</td>
                      <td>{num(stats.lastPost.views)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}

      <section className="panel p-5">
        <h2 className="mb-3 text-lg font-semibold">What your agents did</h2>
        {runs.length === 0 ? (
          <p className="text-sm muted">No activity yet.</p>
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {runs.slice(0, 8).map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                <span className={r.status === "success" ? "text-emerald-600" : "text-red-500"}>{r.status === "success" ? "●" : "✕"}</span>
                <span className="font-medium">{runName(r)}</span>
                <span className="muted">{r.message}</span>
                {r.demo && <span className="chip">demo</span>}
                <span className="ml-auto text-xs muted">{new Date(r.createdAt).toLocaleString()}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
