import { AiHubNav } from "@/components/admin/AiHubNav";

type AiHubShellProps = {
  title: string;
  description: string;
  currentPath: string;
  children?: React.ReactNode;
  badge?: string;
};

export function AiHubShell({
  title,
  description,
  currentPath,
  children,
  badge = "Phase 1 foundation",
}: AiHubShellProps) {
  return (
    <main className="flex-1 bg-surface">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="mb-6">
          <p className="text-sm font-medium text-primary">AI Hub</p>
          <div className="mt-1 flex flex-wrap items-end gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {title}
            </h1>
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-900 ring-1 ring-amber-200">
              {badge}
            </span>
          </div>
          <p className="mt-2 max-w-2xl text-muted">{description}</p>
        </div>

        <AiHubNav currentPath={currentPath} />

        <div className="mt-8">{children}</div>
      </div>
    </main>
  );
}
