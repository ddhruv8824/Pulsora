import { CHANNELS } from "@/components/ChannelIcon";
import { Dashboard, type Fact, type Goal, type Stop } from "@/components/home/Dashboard";
import { AGENT_META } from "@/lib/agents";
import { getProject, listDrafts, listRuns } from "@/lib/db";
import { planDay, todaysTasks } from "@/lib/today";
import { trend } from "@/lib/trend";
import type { AgentRun, Metrics } from "@/lib/types";

const num = (n: number) => n.toLocaleString("en");
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function vsLastWeek(now: number, before: number): { note?: string; up?: boolean } {
  if (!before) return {};
  const pct = Math.round(((now - before) / before) * 100);
  return { up: pct >= 0, note: `${pct >= 0 ? "▲" : "▼"} ${Math.abs(pct)}% on last week` };
}

function summarise(m: Metrics): { headline: Fact; insight: string; facts: Fact[] } {
  const channels = CHANNELS.flatMap((c) => (m.channels[c.id] ? [{ ...c, stats: m.channels[c.id]! }] : []));
  const week = (back: number) => sum(channels.map((c) => c.stats.weeklyViews.at(-1 - back) ?? 0));
  const visits = sum(channels.map((c) => c.stats.visits));
  const social = channels.filter((c) => c.stats.audience.label === "Followers").map((c) => c.stats.audience);
  const best = channels.toSorted((a, b) => b.stats.visits - a.stats.visits)[0];
  const slowing = channels.find((c) => trend(c.stats.weeklyViews).tone === "bad");
  return {
    headline: { value: num(week(0)), label: "times people saw you this week", ...vsLastWeek(week(0), week(1)) },
    insight: [
      best && `${best.name} brings the most visitors.`,
      slowing && `${slowing.name} is slowing down.`,
      visits > 0 && `About ${Math.round((m.signups / visits) * 100)} of every 100 visitors sign up.`,
    ].filter(Boolean).join(" "),
    facts: [
      { label: "Followers", value: num(sum(social.map((a) => a.value))), note: `▲ ${sum(social.map((a) => a.change))} new` },
      { label: "Website visits", value: num(visits), ...vsLastWeek(visits, m.visitsLastWeek) },
      { label: "New sign-ups", value: num(m.signups), ...vsLastWeek(m.signups, m.signupsLastWeek) },
    ],
  };
}

const runName = (r: AgentRun) =>
  r.agent in AGENT_META ? AGENT_META[r.agent as keyof typeof AGENT_META].name
  : r.agent === "documents" ? "Strategy documents"
  : r.agent === "seo" ? "Website audit"
  : "Strategy";

export default async function Home({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const project = (await getProject(id))!;
  const [drafts, runs] = await Promise.all([listDrafts(id), listRuns(id)]);
  const base = `/p/${id}`;
  const count = (st: string) => drafts.filter((d) => d.status === st).length;
  const [pending, approved, posted] = [count("pending"), count("approved"), count("posted")];
  const pages = project.site.pages.length;
  const m = project.metrics;

  const summary = m ? summarise(m) : {
    headline: { value: num(drafts.length), label: `draft${drafts.length === 1 ? "" : "s"} written for you` },
    insight: pending ? `${pending} waiting for your yes or no. Nothing goes out without you.` : "Run an agent to get new drafts. Nothing goes out without you.",
    facts: [
      { label: "Waiting for you", value: num(pending) },
      { label: "Ready to share", value: num(approved) },
      { label: "Posted", value: num(posted) },
    ],
  };

  const today = planDay(project);
  const done = new Set(project.doneTasks);
  const plan = project.strategy.firstWeekPlan.map((d, i) => ({ ...d, done: done.has(`day:${i}`), today: i === today }));

  const stops: Stop[] = [
    { title: "Website read", text: plural(pages, "page"), href: project.showcase ? `${base}/how` : `${base}/audit`, done: true },
    { title: "Plan written", text: "Who to reach, and how", href: `${base}/strategy`, done: true },
    { title: "Drafts written", text: drafts.length ? `${drafts.length} by your agents` : "not started", href: `${base}/agents`, done: drafts.length > 0 },
    { title: "You say yes or no", text: pending ? `${pending} waiting` : "nothing waiting", href: `${base}/queue`, done: drafts.length > 0 && pending === 0 },
    { title: "Posts go out", text: approved ? `${approved} ready` : `${posted} shared`, href: `${base}/queue?status=approved`, done: pending === 0 && approved === 0 && posted > 0 },
    { title: "Customers arrive", text: m ? `${m.signups} this week` : "the goal", href: `${base}/strategy`, done: false },
  ];

  const checks = project.audit?.checks ?? [];
  const goals: Goal[] = m?.goals ?? [
    { label: "Days of your plan done", now: plan.filter((d) => d.done).length, target: plan.length },
    { label: "Drafts you decided on", now: drafts.length - pending, target: drafts.length },
    { label: "Website checks passed", now: checks.filter((c) => c.status === "pass").length, target: checks.length },
  ];

  return (
    <Dashboard
      projectId={id}
      company={project.strategy.companyName}
      sample={!!project.showcase}
      {...summary}
      facts={[...summary.facts, { label: "Website health", value: project.audit ? `${project.audit.score}/100` : "—" }]}
      tasks={todaysTasks(project, drafts)}
      plan={plan}
      activity={runs.slice(0, 8).map((r) => ({ id: r.id, name: runName(r), message: r.message, ok: r.status === "success" }))}
      drafts={drafts}
      metrics={m}
      stops={stops}
      goals={goals}
    />
  );
}
