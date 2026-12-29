"use client";

import { useState } from "react";

export function ResetDemoButton({ id }: { id: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      className="font-medium underline"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        const res = await fetch("/api/demo/reset", { method: "POST" }).catch(() => null);
        // Full load, so cards that were edited on screen start fresh as well.
        if (res?.ok) location.assign(`/p/${id}`);
        else setBusy(false);
      }}
    >
      {busy ? "Resetting…" : "Start over"}
    </button>
  );
}
