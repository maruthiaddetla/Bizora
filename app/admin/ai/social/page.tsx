import type { Metadata } from "next";
import { AiHubShell } from "@/components/admin/AiHubShell";

export const metadata: Metadata = {
  title: "AI Social Media",
  robots: { index: false, follow: false },
};

export default function AdminAiSocialPage() {
  return (
    <AiHubShell
      title="AI Social Media"
      description="Priority 2 module. Instagram connection, generation, approval, and publishing are not implemented in Phase 1."
      currentPath="/admin/ai/social"
      badge="Coming later"
    >
      <div className="rounded-2xl border border-dashed border-border bg-white p-6 text-sm text-muted shadow-sm">
        <p className="font-medium text-foreground">Not implemented yet</p>
        <p className="mt-2">
          This shell is reserved for account connection, post generation,
          approval workflow, scheduling, and publishing logs.
        </p>
      </div>
    </AiHubShell>
  );
}
