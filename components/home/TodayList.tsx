"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Task } from "@/lib/today";

export function TodayList({ projectId, tasks }: { projectId: string; tasks: Task[] }) {
  const router = useRouter();
  const [changed, setChanged] = useState<Record<string, boolean>>({});
  const [error, setError] = useState("");
  const isDone = (t: Task) => changed[t.id] ?? t.done;
  const done = tasks.filter(isDone).length;
  const minutes = tasks.filter((t) => !isDone(t)).reduce((s, t) => s + t.minutes, 0);

  async function toggle(t: Task) {
    const next = !isDone(t);
    setError("");
    setChanged((c) => ({ ...c, [t.id]: next }));
    const res = await fetch(`/api/projects/${projectId}/tasks`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ task: t.id, done: next }),
    }).catch(() => null);
    if (res?.ok) return router.refresh();
    setChanged((c) => ({ ...c, [t.id]: !next }));
    setError("Could not save that. Please try again.");
  }

  return (
    <>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium">{done} of {tasks.length} done</span>
        <span className="muted">{minutes ? `about ${minutes} min left` : "All done for today 🎉"}</span>
      </div>
      <div role="progressbar" aria-label="Today's tasks done" aria-valuenow={done} aria-valuemin={0} aria-valuemax={tasks.length} className="mt-2 h-3 overflow-hidden rounded-full bg-[#cdeee6]">
        <div className="h-full rounded-full bg-[#00b894] transition-[width] duration-300" style={{ width: `${(done / Math.max(tasks.length, 1)) * 100}%` }} />
      </div>
      <ul className="mt-4 space-y-2">
        {tasks.map((t) => {
          const checked = isDone(t);
          const box = `grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 text-xs font-bold ${checked ? "border-[#00b894] bg-[#00b894] text-ink" : "border-[#b9c2d3] bg-white"}`;
          return (
            <li key={t.id} className={`flex items-start gap-3 rounded-xl border border-app p-3 ${checked ? "bg-[var(--bg)]" : ""}`}>
              {t.manual ? (
                <button role="checkbox" aria-checked={checked} aria-label={t.title} onClick={() => toggle(t)} className={`${box} hover:border-[#00b894]`}>{checked && "✓"}</button>
              ) : (
                <span className={`${box} ${checked ? "" : "border-dashed"}`} title="Ticks itself off when it is done" aria-hidden="true">{checked && "✓"}</span>
              )}
              <div className="min-w-0 flex-1">
                <div className={`text-sm font-medium ${checked ? "muted line-through" : ""}`}>{t.title}</div>
                {!checked && <div className="text-xs muted">{t.why}</div>}
              </div>
              {!checked && <Link href={t.href} className="shrink-0 text-sm font-medium text-brand-600 underline">{t.manual ? "Details" : "Do it"}</Link>}
            </li>
          );
        })}
      </ul>
      {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
    </>
  );
}
