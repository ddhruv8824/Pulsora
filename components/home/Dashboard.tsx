"use client";

import Link from "next/link";
import { useState } from "react";
import { ChannelIcon, CHANNELS } from "@/components/ChannelIcon";
import { ResetDemoButton } from "@/components/ResetDemoButton";
import { RunAgentButton } from "@/components/RunAgentButton";
import type { Task } from "@/lib/today";
import { trend } from "@/lib/trend";
import type { AgentId, ChannelStats, Draft, Metrics } from "@/lib/types";
import { ReviewDialog } from "./ReviewDialog";
import { TodayPanel, type Activity, type PlanDay } from "./TodayPanel";
import { VisitorMap } from "./VisitorMap";
import { WeekBars } from "./WeekBars";

export type Fact = { label: string; value: string; note?: string; up?: boolean };
export type Stop = { title: string; text: string; href: string; done: boolean };
export type Goal = { label: string; now: number; target: number };

type Props = {
  projectId: string;
  company: string;
  sample: boolean;
  headline: Fact;
  insight: string;
  facts: Fact[];
  tasks: Task[];
  plan: PlanDay[];
  activity: Activity[];
  drafts: Draft[];
  metrics?: Metrics;
  stops: Stop[];
  goals: Goal[];
};

const num = (n: number) => n.toLocaleString("en");
const ago = (days: number) => (days === 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`);
const TONE = { good: "text-[#006c10]", flat: "muted", bad: "text-[#8a3a00]" };
const GOAL_COLORS = [["#257de0", "#d6e6fb"], ["#00b894", "#cdeee6"], ["#f2a600", "#fdebc4"]];

// Small screens show one of these at a time, wide screens show all of them together.
const VIEWS = [["today", "To do"], ["channels", "Channels"], ["progress", "Progress"]] as const;

/** The whole business on one screen. Wide screens never scroll; phones switch between three views. */
export function Dashboard(p: Props) {
  const [view, setView] = useState<(typeof VIEWS)[number][0]>("today");
  const [middle, setMiddle] = useState<"boxes" | "map" | "table">("boxes");
  const [selected, setSelected] = useState<AgentId>("linkedin");
  const [detail, setDetail] = useState(false); // phones show either the boxes or one channel
  const [review, setReview] = useState<"pending" | "approved" | null>(null);
  const show = (v: typeof view) => (view === v ? "flex" : `hidden xl:flex`);
  const channel = CHANNELS.find((c) => c.id === selected)!;
  const middles = p.metrics ? ([["boxes", "Boxes"], ["map", "Visitor map"], ["table", "Table"]] as const) : [];

  return (
    <div className="one-screen flex min-h-[calc(100dvh-3.95rem)] flex-col gap-3 p-3 md:h-dvh md:min-h-[600px] short:gap-2 short:p-2">
      <h1 className="sr-only">{p.company}: home</h1>

      {/* How are we doing? */}
      <header className="flex shrink-0 flex-col gap-3 rounded-2xl bg-ink px-5 py-3 text-white short:py-2 lg:flex-row lg:items-center lg:gap-8">
        <div className="min-w-0 lg:flex-1">
          <div className="flex flex-wrap items-center gap-x-3 text-xs">
            <span>Hello, <b>{p.company}</b> 👋</span>
            {p.sample && <span className="rounded-full bg-[#ffc84a] px-2 py-0.5 font-semibold text-ink">Made-up company, sample numbers · <ResetDemoButton id={p.projectId} /></span>}
          </div>
          <p className="mt-0.5 flex flex-wrap items-baseline gap-x-2.5">
            <span className="text-3xl font-bold sm:text-[2.5rem] sm:leading-tight">{p.headline.value}</span>
            <span className="font-medium">{p.headline.label}</span>
            {p.headline.note && <span className="rounded-full bg-white/15 px-2 py-0.5 text-xs font-semibold">{p.headline.note}</span>}
          </p>
          <p className="hidden truncate text-[13px] text-white/85 sm:block short:hidden" title={p.insight}>{p.insight}</p>
        </div>
        <dl className={`grid-cols-4 gap-3 sm:grid lg:gap-7 ${view === "progress" ? "grid" : "hidden"}`}>
          {p.facts.map((f) => (
            <div key={f.label} className="flex flex-col">
              <dt className="text-[11px] leading-tight text-white/80 sm:text-xs">{f.label}</dt>
              <dd className="text-lg font-bold sm:text-2xl">{f.value}</dd>
              {f.note && <dd className="hidden text-[11px] font-semibold text-[#8ff0cf] sm:block">{f.note}</dd>}
            </div>
          ))}
        </dl>
      </header>

      <div role="tablist" aria-label="Home views" className="grid shrink-0 grid-cols-3 rounded-xl bg-white p-1 text-sm font-semibold xl:hidden">
        {VIEWS.map(([v, label]) => (
          <button key={v} role="tab" aria-selected={v === view} onClick={() => setView(v)} className={`rounded-lg py-2 ${v === view ? "bg-brand-600 text-white" : "muted"}`}>{label}</button>
        ))}
      </div>

      <div className={`min-h-0 flex-1 gap-3 short:gap-2 xl:flex ${view === "progress" ? "hidden" : "flex"}`}>
        {/* What do I do? */}
        <section aria-label="To do" className={`panel min-h-0 w-full flex-col gap-2.5 p-3 short:gap-2 short:p-2.5 xl:w-[19rem] xl:shrink-0 ${show("today")}`}>
          <TodayPanel projectId={p.projectId} tasks={p.tasks} plan={p.plan} activity={p.activity} onReview={setReview} />
        </section>

        {/* Where are we active? */}
        <section aria-label="Channels" className={`min-h-0 min-w-0 flex-1 flex-col gap-3 short:gap-2 md:flex-row ${show("channels")}`}>
          <div className={`panel min-h-0 min-w-0 flex-1 flex-col gap-2.5 p-3 short:gap-2 short:p-2.5 md:flex ${detail ? "hidden" : "flex"}`}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-bold">{middle === "map" ? "Where visitors come from" : "Your channels"}</h2>
              {middles.length > 0 && (
                <div role="tablist" aria-label="Channel views" className="flex rounded-lg bg-[var(--bg)] p-0.5 text-xs font-semibold">
                  {middles.map(([v, label]) => (
                    <button key={v} role="tab" aria-selected={v === middle} onClick={() => setMiddle(v)} className={`rounded-md px-2.5 py-1 ${v === middle ? "bg-white shadow-sm" : "muted"}`}>{label}</button>
                  ))}
                </div>
              )}
            </div>
            {middle === "map" && p.metrics ? <VisitorMap metrics={p.metrics} />
              : middle === "table" && p.metrics ? <NumbersTable metrics={p.metrics} />
              : (
                <div className="grid min-h-0 flex-1 grid-cols-2 gap-2 md:gap-2.5 short:gap-2 sm:grid-cols-3 sm:grid-rows-2">
                  {CHANNELS.map((c) => (
                    <ChannelTile key={c.id} channel={c} stats={p.metrics?.channels[c.id]} drafts={p.drafts.filter((d) => d.agent === c.id).length} active={c.id === selected} onSelect={() => { setSelected(c.id); setDetail(true); }} />
                  ))}
                </div>
              )}
          </div>
          <aside aria-label={`${channel.name} details`} aria-live="polite" className={`panel min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto p-3 short:gap-2 md:flex md:w-[17.5rem] md:flex-none ${detail ? "flex" : "hidden"}`} style={{ borderTop: `6px solid ${channel.color}` }}>
            <button onClick={() => setDetail(false)} className="self-start text-sm font-semibold text-brand-600 underline md:hidden">← All channels</button>
            <ChannelDetail key={channel.id} projectId={p.projectId} channel={channel} stats={p.metrics?.channels[channel.id]} waiting={p.drafts.filter((d) => d.agent === channel.id && d.status === "pending").length} />
          </aside>
        </section>
      </div>

      {/* How far are we? */}
      <div className={`shrink-0 flex-col gap-3 short:gap-2 lg:flex-row ${show("progress")}`}>
        <section className="panel min-w-0 flex-1 px-4 py-3 short:py-2">
          <h2 className="font-bold">Your journey to new customers</h2>
          <Journey stops={p.stops} />
        </section>
        <section className="panel flex flex-col px-4 py-3 short:py-2 lg:w-[17.5rem] lg:shrink-0">
          <h2 className="font-bold">Your goals</h2>
          <ul className="flex flex-1 flex-col justify-around gap-2 pt-1 text-xs">
            {p.goals.map((g, i) => (
              <li key={g.label}>
                <div className="flex justify-between gap-2"><span className="truncate" title={g.label}>{g.label}</span><span className="shrink-0"><b>{num(g.now)}</b> of {num(g.target)}</span></div>
                <div aria-hidden="true" className="mt-0.5 h-2 overflow-hidden rounded-full" style={{ background: GOAL_COLORS[i % 3][1] }}>
                  <div className="h-full rounded-full" style={{ width: `${Math.min(g.now / Math.max(g.target, 1), 1) * 100}%`, background: GOAL_COLORS[i % 3][0] }} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {review && (
        <ReviewDialog
          key={review}
          title={review === "pending" ? "Say yes or no" : "Ready to share"}
          drafts={p.drafts.filter((d) => d.status === review)}
          onClose={() => setReview(null)}
        />
      )}
    </div>
  );
}

function ChannelTile({ channel, stats, drafts, active, onSelect }: { channel: (typeof CHANNELS)[number]; stats?: ChannelStats; drafts: number; active: boolean; onSelect: () => void }) {
  const t = stats && trend(stats.weeklyViews);
  return (
    <button
      aria-pressed={active}
      onClick={onSelect}
      className="flex min-h-0 flex-col justify-between gap-1 overflow-hidden rounded-2xl border-[3px] px-2.5 py-1.5 md:py-2.5 short:gap-0 short:px-2.5 short:py-1 text-left transition-colors"
      style={{ background: `color-mix(in srgb, ${channel.color} 15%, white)`, borderColor: active ? channel.color : "transparent" }}
    >
      <span className="flex items-center gap-2">
        <ChannelIcon agent={channel.id} small />
        <span className="min-w-0 truncate text-sm font-bold">{channel.name}</span>
        {t && <span aria-hidden="true" className={`ml-auto text-xs md:hidden ${TONE[t.tone]}`}>{t.icon}</span>}
      </span>
      {stats && t ? (
        <>
          <span>
            <span className="block text-2xl font-bold leading-tight">{num(stats.audience.value)}</span>
            <span className="block truncate text-xs">{stats.audience.label}</span>
          </span>
          <span aria-hidden="true" className="hidden max-h-24 min-h-0 flex-1 items-end gap-1 tall:flex">
            {stats.weeklyViews.map((v, i, all) => (
              <span key={i} className="max-w-6 flex-1 rounded-t" style={{ height: `${(v / Math.max(...all, 1)) * 100}%`, background: channel.color, opacity: i === all.length - 1 ? 1 : 0.4 }} />
            ))}
          </span>
          <span className="hidden md:block">
            <span className="block text-xs">Last post: <b>{num(stats.lastPost.views)}</b> views</span>
            <span className={`block text-xs font-semibold ${TONE[t.tone]}`}>{t.icon} {t.text}</span>
          </span>
        </>
      ) : (
        <span>
          <span className="block text-2xl font-bold leading-tight">{drafts}</span>
          <span className="block text-xs">draft{drafts === 1 ? "" : "s"} written</span>
        </span>
      )}
    </button>
  );
}

function ChannelDetail({ projectId, channel, stats, waiting }: { projectId: string; channel: (typeof CHANNELS)[number]; stats?: ChannelStats; waiting: number }) {
  const post = stats?.lastPost;
  return (
    <>
      <div className="flex items-center gap-2.5">
        <ChannelIcon agent={channel.id} />
        <div className="min-w-0">
          <h2 className="font-bold leading-tight">{channel.name}</h2>
          {stats && <p className="text-xs"><b>{num(stats.audience.value)}</b> {stats.audience.label.replace(/^[A-Z](?=[a-z])/, (l) => l.toLowerCase())}, <span className="font-semibold text-[#006c10]">+{stats.audience.change} this week</span></p>}
        </div>
      </div>
      {stats && post ? (
        <>
          <WeekBars values={stats.weeklyViews} color={channel.color} name={channel.name} />
          <div className="rounded-xl bg-[var(--bg)] p-2.5">
            <div className="text-xs muted">Last post, {ago(post.daysAgo)}</div>
            <div className="line-clamp-2 text-[13px] font-semibold leading-snug" title={post.title}>{post.title}</div>
            <dl className="mt-1.5 flex justify-between gap-2">
              {([["Views", post.views], [post.reactionsLabel, post.reactions], ["Comments", post.comments]] as const).map(([k, v]) =>
                v === undefined ? null : <div key={k} className="flex flex-col-reverse"><dt className="text-[11px] muted">{k}</dt><dd className="font-bold leading-tight">{num(v)}</dd></div>,
              )}
            </dl>
          </div>
        </>
      ) : (
        <p className="rounded-xl bg-[var(--bg)] p-2.5 text-[13px]"><b>No numbers yet.</b> Followers and views will show here once accounts can be connected. That is not available yet.</p>
      )}
      <div className="mt-auto flex items-start justify-between gap-2">
        <RunAgentButton projectId={projectId} agent={channel.id} label="Write a new draft" className="btn btn-primary !px-3 !py-2 !text-[13px]" />
        {waiting > 0 && <Link href={`/p/${projectId}/queue?agent=${channel.id}`} className="py-2 text-xs font-semibold text-brand-600 underline">{waiting} waiting</Link>}
      </div>
    </>
  );
}

function Journey({ stops }: { stops: Stop[] }) {
  const open = stops.findIndex((s) => !s.done);
  const here = open === -1 ? stops.length - 1 : open;
  return (
    <ol className="mt-2 flex flex-col gap-2 short:mt-1 md:flex-row md:gap-0">
      {stops.map((s, i) => (
        <li key={s.title} className="relative flex-1">
          {/* The road to the next stop: down on phones, to the right on wider screens */}
          {i < stops.length - 1 && <span aria-hidden="true" className={`absolute left-[13px] top-4 h-[calc(100%+0.5rem)] w-2 md:left-1/2 md:top-3 md:h-2 md:w-full ${i < here ? "bg-[#00b894]" : "bg-[#dbe2ee]"}`} />}
          <Link href={s.href} className="group relative flex items-center gap-3 md:flex-col md:gap-0.5 md:px-1 md:text-center">
            <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border-[3px] border-white text-xs font-bold ${s.done ? "bg-[#00b894]" : i === here ? "bg-[#ffc84a] ring-4 ring-[#ffe7a8]" : "bg-[#dbe2ee]"}`}>{s.done ? "✓" : i + 1}</span>
            <span>
              <span className="block text-[13px] font-bold leading-tight group-hover:underline">{i === here && <span className="sr-only">You are here: </span>}{s.title}</span>
              <span className={`block text-xs ${i === here ? "font-semibold" : "muted"}`}>{i === here ? "📍 " : ""}{s.text}</span>
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}

function NumbersTable({ metrics }: { metrics: Metrics }) {
  return (
    <div className="min-h-0 flex-1 overflow-auto">
      <table className="h-full w-full text-left text-[13px] tabular-nums">
        <thead className="text-xs muted"><tr>{["Channel", "Audience", "New", "Views", "Last week", "Visits"].map((h) => <th key={h} className="pr-3 font-semibold">{h}</th>)}</tr></thead>
        <tbody>
          {CHANNELS.map((c) => {
            const s = metrics.channels[c.id];
            return s && (
              <tr key={c.id} className="border-t border-app">
                <th className="py-1.5 pr-3 font-semibold"><span aria-hidden="true" className="mr-2 inline-block h-2.5 w-2.5 rounded-sm" style={{ background: c.color }} />{c.name}</th>
                <td className="pr-3" title={s.audience.label}>{num(s.audience.value)}</td>
                <td className="pr-3">+{s.audience.change}</td>
                <td className="pr-3">{num(s.weeklyViews.at(-1) ?? 0)}</td>
                <td className="pr-3">{num(s.weeklyViews.at(-2) ?? 0)}</td>
                <td>{num(s.visits)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
