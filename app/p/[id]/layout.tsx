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
    ...(project.showcase ? [{ href: `/p/${id}/how`, label: "How it works", icon: "map" as const }] : []),
    { href: `/p/${id}/documents`, label: "Documents", icon: "doc" as const },
    { href: `/p/${id}/agents`, label: "Agents", icon: "team" as const },
    { href: `/p/${id}/queue`, label: "Approval queue", icon: "check" as const, badge: pending },
    { href: `/p/${id}/audit`, label: "Website audit", icon: "pulse" as const },
    { href: `/p/${id}/strategy`, label: "Strategy", icon: "target" as const },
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
        <SideNav items={nav} />
        <div className="mt-6 hidden md:block">
          {isDemoMode() && !project.showcase && <p className="mb-3 text-xs muted">Demo mode: set ANTHROPIC_API_KEY for real AI output.</p>}
          {!project.showcase && <DeleteProjectButton id={id} />}
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 sm:p-8">
        {project.showcase && (
          <div className="mb-6 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
            <b>Demo data.</b> {fictional
              ? `${project.strategy.companyName} is a made-up company, and all its numbers and posts are samples.`
              : `This is a pre-generated analysis of ${project.strategy.companyName}, prepared in advance for this demo.`} Agents replay prepared drafts.
            Try anything, only you see your changes. <ResetDemoButton id={id} />
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
