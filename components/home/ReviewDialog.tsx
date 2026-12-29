"use client";

import { useEffect, useRef, useState } from "react";
import { DraftCard } from "@/components/DraftCard";
import type { Draft } from "@/lib/types";

/** Goes through drafts one at a time on top of the home screen. The list shrinks as drafts are handled. */
export function ReviewDialog({ title, drafts, onClose }: { title: string; drafts: Draft[]; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  useEffect(() => ref.current?.showModal(), []);
  const at = drafts.length ? index % drafts.length : 0;

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current.close()}
      className="m-auto w-[min(44rem,calc(100vw-1.5rem))] rounded-3xl bg-[var(--bg)] p-0 text-[var(--text)] backdrop:bg-ink/60"
    >
      <div className="flex max-h-[85dvh] flex-col gap-3 p-4 sm:p-5">
        <header className="flex items-center gap-3">
          <h2 className="flex-1 text-lg font-bold">{title}</h2>
          {drafts.length > 1 && (
            <>
              <span className="text-sm muted">{at + 1} of {drafts.length}</span>
              <button className="btn btn-ghost" onClick={() => setIndex(at + 1)}>Next →</button>
            </>
          )}
          <button className="btn btn-ghost" onClick={() => ref.current?.close()}>Close</button>
        </header>
        <div className="min-h-0 overflow-y-auto">
          {drafts.length ? <DraftCard key={drafts[at].id} draft={drafts[at]} /> : <p className="panel p-10 text-center font-semibold">All done here 🎉</p>}
        </div>
      </div>
    </dialog>
  );
}
