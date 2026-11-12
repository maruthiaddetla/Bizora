import type { Metadata } from "next";
import { AiHubShell } from "@/components/admin/AiHubShell";

export const metadata: Metadata = {
  title: "AI Business Discovery",
  robots: { index: false, follow: false },
};

export default function AdminAiDiscoveryPage() {
  return (
    <AiHubShell
      title="AI Business Discovery"
      description="Priority 1 module. Shared foundation is ready; discovery sources, runs, and lead conversion ship in the next phase."
      currentPath="/admin/ai/discovery"
      badge="Coming in Phase 2"
    >
      <div className="rounded-2xl border border-dashed border-border bg-white p-6 text-sm text-muted shadow-sm">
        <p className="font-medium text-foreground">Not implemented yet</p>
        <p className="mt-2">
          This shell is reserved for source management, discovery runs, lead
          review, seller permission tracking, and controlled conversion to{" "}
          <span className="font-medium text-foreground">draft</span> listings
          using the existing approval workflow.
        </p>
      </div>
    </AiHubShell>
  );
}
