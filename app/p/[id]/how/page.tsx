import Link from "next/link";
import { ChannelIcon } from "@/components/ChannelIcon";
import { AGENT_META } from "@/lib/agents";
import { getProject, listDrafts } from "@/lib/db";
import { DOC_KEYS, DOC_META } from "@/lib/types";

const excerpt = (text: string, max = 260) => {
  const plain = text.replace(/[#*`]/g, "").replace(/\s+/g, " ").trim();
  return plain.length > max ? `${plain.slice(0, max).replace(/\s\S*$/, "")}…` : plain;
};

function Step({ n, title, ai, link, children }: { n: number; title: string; ai: string; link: { href: string; label: string }; children: React.ReactNode }) {
  return (
    <section className="panel p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="label">Step {n}</div>
          <h2 className="mt-1 font-semibold">{title}</h2>
          <p className="mt-1 text-sm muted">{ai}</p>
        </div>
        <Link href={link.href} className="text-sm underline">{link.label} →</Link>
      </div>
      <div className="mt-4 text-sm">{children}</div>
    </section>
  );
}

/** Walks through the whole pipeline using this project's own data. */
export default async function HowItWorks({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [project, drafts] = await Promise.all([getProject(id), listDrafts(id)]);
  const { site, strategy: s, audit } = project!;
  const persona = s.personas[0];

  return (
    <div className="space-y-4">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">How it works</h1>
        <p className="muted">The whole journey, from one website address to finished marketing drafts, shown with {s.companyName}’s sample data.</p>
      </header>

      <Step n={1} title="It reads the website" ai="You enter one address. Pulsora opens the homepage and the most useful pages." link={{ href: "/?start=1", label: "Replay it" }}>
        <ul className="divide-y divide-[var(--border)]">
          {site.pages.map((p) => (
            <li key={p.url} className="py-2">
              <div className="font-medium">{p.title || p.url}</div>
              <div className="truncate text-xs muted">{p.url}</div>
            </li>
          ))}
        </ul>
      </Step>

      <Step n={2} title="It works out who you are and who buys from you" ai="The AI turns those pages into a marketing strategy: audience, competitors, keywords and channels." link={{ href: `/p/${id}/strategy`, label: "Full strategy" }}>
        <p>{s.oneLiner}</p>
        <dl className="mt-3 grid gap-3 sm:grid-cols-3">
          {persona && (
            <div className="rounded-lg border border-app p-3">
              <dt className="label">A typical buyer</dt>
              <dd className="mt-1"><span className="font-medium">{persona.name}</span><span className="block muted">{persona.painPoints[0]}</span></dd>
            </div>
          )}
          <div className="rounded-lg border border-app p-3">
            <dt className="label">What they search for</dt>
            <dd className="mt-1">{s.keywords.slice(0, 3).join(", ")}</dd>
          </div>
          <div className="rounded-lg border border-app p-3">
            <dt className="label">Best channels first</dt>
            <dd className="mt-1">{s.channelPlan.filter((c) => c.priority === "high").map((c) => c.channel).join(", ")}</dd>
          </div>
        </dl>
      </Step>

      <Step n={3} title="It writes five strategy documents" ai="Every agent reads these before writing, so all channels say the same thing in the same voice." link={{ href: `/p/${id}/documents`, label: "Read them" }}>
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {DOC_KEYS.map((k) => (
            <li key={k}>
              <Link href={`/p/${id}/documents?doc=${k}`} className="block h-full rounded-lg border border-app p-3 hover:border-black">
                <div className="font-medium">{DOC_META[k].title}</div>
                <div className="mt-1 text-xs muted">{DOC_META[k].blurb}</div>
              </Link>
            </li>
          ))}
        </ul>
      </Step>

      {audit && (
        <Step n={4} title="It checks the website" ai={`${audit.checks.length} checks for Google and AI assistants. The AI then writes a fix for what did not pass.`} link={{ href: `/p/${id}/audit`, label: "Full audit" }}>
          <p>
            <span className="font-medium">Score {audit.score}/100.</span> {audit.checks.filter((c) => c.status === "pass").length} checks passed.
          </p>
          {audit.fixes[0] && (
            <div className="mt-3 rounded-lg border border-app p-3">
              <div className="label">Example fix</div>
              <div className="mt-1 font-medium">{audit.fixes[0].issue}</div>
              <p className="mt-1 muted">{audit.fixes[0].fix}</p>
            </div>
          )}
        </Step>
      )}

      <Step n={audit ? 5 : 4} title="Six agents write the marketing" ai="Each one has its own channel. Here is a sample from every agent." link={{ href: `/p/${id}/agents`, label: "Run an agent" }}>
        <ul className="grid gap-3 md:grid-cols-2">
          {Object.values(AGENT_META).map((a) => {
            const draft = drafts.find((d) => d.agent === a.id);
            return (
              <li key={a.id} className="rounded-lg border border-app p-3">
                <div className="flex items-center gap-3">
                  <ChannelIcon agent={a.id} />
                  <div>
                    <div className="font-medium">{a.name}</div>
                    <div className="text-xs muted">{a.tagline}</div>
                  </div>
                </div>
                {draft && (
                  <>
                    <div className="mt-3 font-medium">{draft.title}</div>
                    <p className="mt-1 break-words muted">{excerpt(draft.body)}</p>
                    <Link href={`/p/${id}/queue?status=${draft.status}&agent=${a.id}`} className="mt-2 inline-block text-xs underline">Read it in the queue →</Link>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      </Step>

      <Step n={audit ? 6 : 5} title="You decide what goes out" ai="Every draft waits for a person. Pulsora never publishes anything by itself." link={{ href: `/p/${id}/queue`, label: "Open the queue" }}>
        <div className="flex flex-wrap gap-2">
          {(["pending", "approved", "posted", "rejected"] as const).map((st) => (
            <Link key={st} href={`/p/${id}/queue?status=${st}`} className="btn btn-ghost capitalize">
              {st} <span className="muted">{drafts.filter((d) => d.status === st).length}</span>
            </Link>
          ))}
        </div>
      </Step>
    </div>
  );
}
