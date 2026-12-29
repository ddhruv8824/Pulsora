import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteProjectButton } from "@/components/DeleteProjectButton";
import { ResetDemoButton } from "@/components/ResetDemoButton";
import { Logo } from "@/components/Logo";
import { getProject, listDrafts } from "@/lib/db";
import { isDemoMode } from "@/lib/llm";
import { isFictional } from "@/lib/showcase";

export const dynamic = "force-dynamic";

export default async function ProjectLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const project = await getProject(id);
  if (!project) notFound();
  const pending = (await listDrafts(id)).filter((d) => d.status === "pending").length;

  const fictional = isFictional(project.url);

  const nav = [
    { href: `/p/${id}`, label: "Overview" },
    ...(project.showcase ? [{ href: `/p/${id}/how`, label: "How it works" }] : []),
    { href: `/p/${id}/documents`, label: "Documents" },
    { href: `/p/${id}/agents`, label: "Agents" },
    { href: `/p/${id}/queue`, label: "Approval queue", badge: pending },
    { href: `/p/${id}/audit`, label: "Website audit" },
    { href: `/p/${id}/strategy`, label: "Strategy" },
  ];

  return (
    <div className="min-h-screen md:flex">
      <aside className="border-app border-b p-4 md:sticky md:top-0 md:h-screen md:w-60 md:shrink-0 md:border-b-0 md:border-r bg-white">
        <Logo />
        <div className="mt-6 hidden md:block">
          <div className="label">Company</div>
          <div className="mt-1 font-semibold">{project.strategy.companyName}</div>
          {fictional ? (
            <div className="truncate text-xs muted">Made-up sample company</div>
          ) : (
            <a href={project.url} target="_blank" rel="noreferrer" className="block truncate text-xs muted underline">{project.url}</a>
          )}
        </div>
        <nav className="mt-4 flex gap-1 overflow-x-auto md:mt-6 md:flex-col">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className="flex items-center justify-between whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium hover:bg-[var(--bg)]">
              {n.label}
              {!!n.badge && <span className="ml-2 rounded-full bg-brand-600 px-2 text-xs text-white">{n.badge}</span>}
            </Link>
          ))}
        </nav>
        <div className="mt-6 hidden md:block">
          {isDemoMode() && !project.showcase && <p className="mb-3 text-xs muted">Demo mode: set ANTHROPIC_API_KEY for real AI output.</p>}
          {!project.showcase && <DeleteProjectButton id={id} />}
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 sm:p-8">
        {project.showcase && (
          <div className="mb-6 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
            <b>Demo data.</b> {fictional
              ? `${project.strategy.companyName} is a made-up company. Its analysis and drafts were prepared in advance to show what Pulsora does.`
              : `This is a pre-generated analysis of ${project.strategy.companyName}, prepared in advance for this demo.`} Agent runs replay prepared drafts.
            Try anything: your changes are visible only to you. <ResetDemoButton id={id} />
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
