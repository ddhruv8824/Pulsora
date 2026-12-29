"use client";

import { useRouter } from "next/navigation";

export function DeleteProjectButton({ id }: { id: string }) {
  const router = useRouter();
  return (
    <button
      className="text-xs muted underline"
      onClick={async () => {
        if (!confirm("Delete this project and all its drafts?")) return;
        const res = await fetch(`/api/projects/${id}`, { method: "DELETE" });
        if (!res.ok) {
          alert((await res.json().catch(() => ({}))).error || "Could not delete the project.");
          return;
        }
        router.push("/");
        router.refresh();
      }}
    >
      Delete project
    </button>
  );
}
