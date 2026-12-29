import Link from "next/link";
import { ChannelIcon, type CHANNELS } from "@/components/ChannelIcon";
import { RunAgentButton } from "@/components/RunAgentButton";
import type { ChannelStats } from "@/lib/types";
import { WeekBars } from "./WeekBars";

/** A short verdict instead of a percentage the reader has to interpret. */
export function trend(views: number[]): { icon: string; text: string; className: string } {
  const [before = 0, now = 0] = views.slice(-2);
  const change = before ? (now - before) / before : now ? 1 : 0;
  if (change >= 0.15) return { icon: "▲", text: "Growing fast", className: "bg-[#d9f5e0] text-[#006c10]" };
  if (change > 0.02) return { icon: "▲", text: "Growing", className: "bg-[#d9f5e0] text-[#006c10]" };
  if (change >= -0.02) return { icon: "●", text: "Steady", className: "bg-[#e6ebf4] text-ink" };
  return { icon: "▼", text: "Slowing down", className: "bg-[#ffe9c2] text-[#6b4300]" };
}

const ago = (days: number) => (days === 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`);

export function ChannelBox({ projectId, channel, stats, pending, total }: {
  projectId: string;
  channel: (typeof CHANNELS)[number];
  stats?: ChannelStats;
  pending: number;
  total: number;
}) {
  const t = stats && trend(stats.weeklyViews);
  const post = stats?.lastPost;
  return (
    <article className="panel flex flex-col overflow-hidden">
      <div className="h-1.5" style={{ background: channel.color }} />
      <div className="flex flex-1 flex-col gap-4 p-4">
        <header className="flex items-center gap-3">
          <ChannelIcon agent={channel.id} />
          <h3 className="min-w-0 flex-1 font-semibold">{channel.name}</h3>
          {t && <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${t.className}`}>{t.icon} {t.text}</span>}
        </header>

        {stats && post ? (
          <>
            <div>
              <div className="text-3xl font-semibold">{stats.audience.value.toLocaleString("en")}</div>
              <div className="text-sm muted">{stats.audience.label} · <span className="font-medium text-[#006c10]">+{stats.audience.change} this week</span></div>
            </div>
            <WeekBars values={stats.weeklyViews} color={channel.color} name={channel.name} />
            <div className="rounded-xl bg-[var(--bg)] p-3">
              <div className="text-xs muted">Last post, {ago(post.daysAgo)}</div>
              <div className="mt-0.5 line-clamp-2 text-sm font-medium">{post.title}</div>
              <dl className="mt-2 flex gap-4 text-xs">
                {([["Views", post.views], [post.reactionsLabel, post.reactions], ["Comments", post.comments]] as const).map(([k, v]) =>
                  v === undefined ? null : (
                    <div key={k} className="flex flex-col-reverse"><dt className="muted">{k}</dt><dd className="text-base font-semibold">{v.toLocaleString("en")}</dd></div>
                  ),
                )}
              </dl>
            </div>
          </>
        ) : (
          <div className="flex-1 rounded-xl bg-[var(--bg)] p-3 text-sm">
            <div className="font-medium">No numbers yet</div>
            <p className="mt-1 muted">Followers and views will show here once accounts can be connected. That is not available yet.</p>
          </div>
        )}

        <footer className="mt-auto flex flex-wrap items-start justify-between gap-2">
          <RunAgentButton projectId={projectId} agent={channel.id} label="Write a new draft" className="btn btn-ghost" />
          <Link href={`/p/${projectId}/queue?agent=${channel.id}`} className="py-2 text-sm font-medium text-brand-600 underline">
            {pending ? `${pending} waiting for you` : `${total} draft${total === 1 ? "" : "s"}`}
          </Link>
        </footer>
      </div>
    </article>
  );
}
