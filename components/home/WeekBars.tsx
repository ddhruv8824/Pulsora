"use client";

import { useState } from "react";

const label = (i: number, n: number) => (i === n - 1 ? "This week" : i === n - 2 ? "Last week" : `${n - 1 - i} weeks ago`);

/** Views per week. Point at a bar, or focus the chart and use the arrow keys, to read a week. */
export function WeekBars({ values, color, name }: { values: number[]; color: string; name: string }) {
  const n = values.length;
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(...values, 1);
  const shown = active ?? n - 1;

  return (
    <div className="flex max-h-52 flex-1 flex-col">
      <div className="flex justify-between text-xs">
        <span className="muted">{label(shown, n)}</span>
        <span><b>{values[shown].toLocaleString("en")}</b> <span className="muted">views</span></span>
      </div>
      <div
        role="img"
        tabIndex={0}
        aria-label={`${name}: views per week, oldest first: ${values.join(", ")}`}
        className="mt-1 flex min-h-14 flex-1 items-stretch gap-0.5 border-b border-[#c2c9d6]"
        onPointerLeave={() => setActive(null)}
        onBlur={() => setActive(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") setActive(Math.max(shown - 1, 0));
          if (e.key === "ArrowRight") setActive(Math.min(shown + 1, n - 1));
        }}
      >
        {values.map((v, i) => (
          <div key={i} className="flex flex-1 items-end justify-center" onPointerEnter={() => setActive(i)}>
            <div className="w-full max-w-6 rounded-t transition-opacity" style={{ height: `${v ? Math.max((v / max) * 100, 4) : 0}%`, background: color, opacity: i === shown ? 1 : 0.35 }} />
          </div>
        ))}
      </div>
    </div>
  );
}
