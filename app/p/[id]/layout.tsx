import { notFound } from "next/navigation";
import { DeleteProjectButton } from "@/components/DeleteProjectButton";
import { ResetDemoButton } from "@/components/ResetDemoButton";
import { SideNav } from "@/components/SideNav";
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
    { href: `/p/${id}`, label: "Home", icon: "home" as const },
    ...(project.showcase ? [{ href: `/p/${id}/how`, label: "Guide", icon: "map" as const }] : []),
    { href: `/p/${id}/documents`, label: "Docs", icon: "doc" as const },
    { href: `/p/${id}/agents`, label: "Agents", icon: "team" as const },
    { href: `/p/${id}/queue`, label: "Queue", icon: "check" as const, badge: pending },
    { href: `/p/${id}/audit`, label: "Audit", icon: "pulse" as const },
    { href: `/p/${id}/strategy`, label: "Strategy", icon: "target" as const },
  ];

  return (
    <div className="min-h-screen md:flex">
      <aside className="border-app flex items-center gap-2 border-b bg-white px-2 py-1.5 md:sticky md:top-0 md:h-dvh md:w-[76px] md:shrink-0 md:flex-col md:border-b-0 md:border-r md:py-3">
        <Logo compact />
        <SideNav items={nav} />
      </aside>
      <main className="min-w-0 flex-1 p-4 sm:p-8">
        {project.showcase ? (
          <div className="page-note mb-6 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-900">
            <b>Demo data.</b> {fictional
              ? `${project.strategy.companyName} is a made-up company, and all its numbers and posts are samples.`
              : `This is a pre-generated analysis of ${project.strategy.companyName}, prepared in advance for this demo.`} Agents replay prepared drafts.
            Try anything, only you see your changes. <ResetDemoButton id={id} />
          </div>
        ) : (
          <div className="page-note mb-6 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs muted">
            <b>{project.strategy.companyName}</b>
            <a href={project.url} target="_blank" rel="noreferrer" className="truncate underline">{project.url}</a>
            {isDemoMode() && <span>Demo mode: set ANTHROPIC_API_KEY for real AI output.</span>}
            <span className="ml-auto"><DeleteProjectButton id={id} /></span>
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
