"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function RunAgentButton({
  projectId,
  agent,
  label = "Run agent",
  endpoint,
  className = "btn btn-primary",
  steps,
}: {
  projectId: string;
  agent?: string;
  label?: string;
  endpoint?: string;
  className?: string;
  /** Demo only: what the agent does, shown one after the other while it runs. */
  steps?: string[];
}) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "running" | "done" | "error">("idle");
  const [msg, setMsg] = useState("");
  const [step, setStep] = useState(0);

  async function run() {
    setState("running");
    setMsg("");
    setStep(0);
    const timer = steps && setInterval(() => setStep((s) => Math.min(s + 1, steps.length - 1)), 1300);
    try {
      const res = await fetch(endpoint ?? `/api/projects/${projectId}/agents/${agent}`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Agent failed");
      setState("done");
      const done = typeof data.count === "number" ? `${data.count} new draft(s) in the queue` : "Done";
      setMsg(data.notice ? `${data.notice} ${done}` : done);
      router.refresh();
    } catch (err) {
      setState("error");
      setMsg(err instanceof Error ? err.message : String(err));
    } finally {
      clearInterval(timer);
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <button className={className} onClick={run} disabled={state === "running"}>
        {state === "running" ? (
          <>
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" /> Working…
          </>
        ) : (
          label
        )}
      </button>
      {state === "running" && steps && <span className="text-xs muted" aria-live="polite">{steps[step]}</span>}
      {msg && <span className={`text-xs ${state === "error" ? "text-red-500" : "text-emerald-600"}`}>{msg}</span>}
      {state === "done" && agent && <Link href={`/p/${projectId}/queue?agent=${agent}`} className="text-xs underline">Review in the queue →</Link>}
    </div>
  );
}
