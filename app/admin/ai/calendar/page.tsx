import type { Metadata } from "next";
import { AiHubShell } from "@/components/admin/AiHubShell";

export const metadata: Metadata = {
  title: "Content Calendar",
  robots: { index: false, follow: false },
};

export default function AdminAiCalendarPage() {
  return (
    <AiHubShell
      title="Content Calendar"
      description="Shared calendar surface for future Social Media scheduling. No posts or schedules in Phase 1."
      currentPath="/admin/ai/calendar"
      badge="Coming later"
    >
      <div className="rounded-2xl border border-dashed border-border bg-white p-6 text-sm text-muted shadow-sm">
        <p className="font-medium text-foreground">Calendar empty</p>
        <p className="mt-2">
          Scheduled Discovery and Social jobs will appear here after those
          modules ship. The secured cron foundation is already available.
        </p>
      </div>
    </AiHubShell>
  );
}
