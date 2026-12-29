import { CHANNELS } from "@/components/ChannelIcon";
import type { Metrics } from "@/lib/types";

const ROW = 46;
const MAX = 38; // height of the widest stream

/** Streams from each channel to the website. A wider stream means more visitors. */
export function VisitorMap({ metrics }: { metrics: Metrics }) {
  const rows = CHANNELS.map((c) => ({ ...c, visits: metrics.channels[c.id]?.visits ?? 0 }));
  const total = rows.reduce((s, r) => s + r.visits, 0);
  const scale = MAX / Math.max(...rows.map((r) => r.visits), 1);
  const height = ROW * rows.length;
  const thick = rows.map((r) => (r.visits ? Math.max(r.visits * scale, 2) : 0));
  let y = (height - thick.reduce((s, t) => s + t + 2, -2)) / 2;
  const streams = rows.map((r, i) => {
    const from = ROW * i + (ROW - thick[i]) / 2;
    const to = y;
    y += thick[i] + 2;
    return { ...r, d: `M0 ${from}C50 ${from} 50 ${to} 100 ${to}V${to + thick[i]}C50 ${to + thick[i]} 50 ${from + thick[i]} 0 ${from + thick[i]}Z` };
  });
  const per100 = total ? Math.round((metrics.signups / total) * 100) : 0;

  return (
    <div className="my-auto flex items-center gap-2 sm:gap-3">
      <ul className="w-36 shrink-0 sm:w-44">
        {rows.map((r) => (
          <li key={r.id} className="flex items-center gap-2 text-[13px] sm:text-sm" style={{ height: ROW }}>
            <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-sm" style={{ background: r.color }} />
            <span className="min-w-0 flex-1 truncate">{r.name}</span>
            <b className="tabular-nums">{r.visits.toLocaleString("en")}</b>
          </li>
        ))}
      </ul>
      <svg className="flow w-0 min-w-0 flex-1" style={{ height }} viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" role="img" aria-label="Streams from each channel to your website">
        {streams.map((s) => (
          <path key={s.id} d={s.d} fill={s.color}><title>{`${s.name}: ${s.visits.toLocaleString("en")} of ${total.toLocaleString("en")} visits`}</title></path>
        ))}
      </svg>
      <div className="w-24 shrink-0 space-y-2 text-center sm:w-36">
        <div className="rounded-xl bg-ink p-3 text-white">
          <div className="text-2xl font-semibold">{total.toLocaleString("en")}</div>
          <div className="text-xs">visits to your website</div>
        </div>
        <div aria-hidden="true" className="muted">↓</div>
        <div className="rounded-xl bg-[#ffc84a] p-3 text-ink">
          <div className="text-2xl font-semibold">{metrics.signups}</div>
          <div className="text-xs">new sign-ups</div>
        </div>
        <p className="text-xs muted">About {per100} of every 100 visitors sign up</p>
      </div>
    </div>
  );
}
