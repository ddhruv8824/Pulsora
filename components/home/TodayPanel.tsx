"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Task } from "@/lib/today";

export type PlanDay = { day: string; task: string; done: boolean; today: boolean };
export type Activity = { id: string; name: string; message: string; ok: boolean };

const TABS = ["Today", "This week", "Agents"] as const;

function Progress({ done, total, note, label }: { done: number; total: number; note?: string; label: string }) {
  return (
    <div>
      <div className="flex justify-between text-xs"><b>{done} of {total} {label}</b><span className="muted">{note}</span></div>
      <div role="progressbar" aria-label={label} aria-valuenow={done} aria-valuemin={0} aria-valuemax={total} className="mt-1 h-2.5 overflow-hidden rounded-full bg-[#cdeee6]">
        <div className="h-full rounded-full bg-[#00b894] transition-[width] duration-300" style={{ width: `${(done / Math.max(total, 1)) * 100}%` }} />
      </div>
    </div>
  );
}

export function TodayPanel({ projectId, tasks, plan, activity, onReview }: {
  projectId: string;
  tasks: Task[];
  plan: PlanDay[];
  activity: Activity[];
  onReview: (status: "pending" | "approved") => void;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<(typeof TABS)[number]>("Today");
  const [changed, setChanged] = useState<Record<string, boolean>>({});
  const [error, setError] = useState("");
  const isDone = (t: Task) => changed[t.id] ?? t.done;
  const minutes = tasks.filter((t) => !isDone(t)).reduce((s, t) => s + t.minutes, 0);
  const next = tasks.find((t) => !isDone(t));

  async function toggle(t: Task) {
    const value = !isDone(t);
    setError("");
    setChanged((c) => ({ ...c, [t.id]: value }));
    const res = await fetch(`/api/projects/${projectId}/tasks`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ task: t.id, done: value }),
    }).catch(() => null);
    if (res?.ok) return router.refresh();
    setChanged((c) => ({ ...c, [t.id]: !value }));
    setError("Could not save that. Please try again.");
  }

  const action = (t: Task) => {
    const look = t === next ? "btn btn-primary !px-3 !py-1.5 !text-xs" : "shrink-0 text-xs font-semibold text-brand-600 underline";
    const status = t.id === "review" ? "pending" : t.id === "share" ? "approved" : null;
    return status
      ? <button className={look} onClick={() => onReview(status)}>{t === next ? "Start" : "Open"}</button>
      : <Link className={look} href={t.href}>{t === next ? "Start" : "Open"}</Link>;
  };

  return (
    <>
      <div role="tablist" aria-label="To-do views" className="grid grid-cols-3 rounded-xl bg-[var(--bg)] p-1 text-xs font-semibold">
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={t === tab} onClick={() => setTab(t)} className={`rounded-lg py-1.5 ${t === tab ? "bg-white shadow-sm" : "muted"}`}>{t}</button>
        ))}
      </div>

      {tab === "Today" && (
        <>
          <Progress done={tasks.filter(isDone).length} total={tasks.length} label="done" note={minutes ? `about ${minutes} min left` : "All done 🎉"} />
          <ul className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto short:gap-1">
            {tasks.map((t) => {
              const checked = isDone(t);
              const box = `grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 text-[10px] font-bold ${checked ? "border-[#00b894] bg-[#00b894] text-ink" : "border-[#9aa5ba] bg-white"}`;
              return (
                <li key={t.id} title={t.why} className={`flex flex-1 items-center gap-2.5 rounded-xl px-2.5 py-1.5 short:py-1 ${t === next ? "bg-[#ffe7a8]" : "bg-[var(--bg)]"}`}>
                  {t.manual
                    ? <button role="checkbox" aria-checked={checked} aria-label={t.title} onClick={() => toggle(t)} className={`${box} hover:border-[#00b894]`}>{checked && "✓"}</button>
                    : <span aria-hidden="true" className={`${box} ${checked ? "" : "border-dashed"}`}>{checked && "✓"}</span>}
                  <span className="min-w-0 flex-1">
                    {t === next && <span className="block text-[11px] font-semibold">Your next move</span>}
                    <span className={`line-clamp-2 text-[13px] leading-snug short:text-xs short:leading-tight ${checked ? "muted line-through" : "font-semibold"}`}>{t.title}</span>
                  </span>
                  {!checked && action(t)}
                </li>
              );
            })}
          </ul>
          {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
        </>
      )}

      {tab === "This week" && (
        <>
          <Progress done={plan.filter((d) => d.done).length} total={plan.length} label="days done" />
          <ol className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto">
            {plan.map((d) => (
              <li key={d.day} className={`flex flex-1 items-center gap-2.5 rounded-xl px-2.5 py-1 text-[13px] leading-snug ${d.today ? "bg-[#ffe7a8]" : ""}`}>
                <b className="w-12 shrink-0">{d.done ? "✓ " : ""}{d.today ? "Today" : d.day}</b>
                <span title={d.task} className={`line-clamp-2 ${d.done ? "muted" : ""}`}>{d.task}</span>
              </li>
            ))}
          </ol>
        </>
      )}

      {tab === "Agents" && (
        <ul className="min-h-0 flex-1 divide-y divide-[var(--border)] overflow-y-auto">
          {activity.length === 0 && <li className="py-2 text-sm muted">No activity yet.</li>}
          {activity.map((a) => (
            <li key={a.id} className="py-1.5 text-[13px] leading-snug"><b>{a.ok ? "" : "✕ "}{a.name}</b><span className="line-clamp-2 muted" title={a.message}>{a.message}</span></li>
          ))}
        </ul>
      )}
    </>
  );
}
