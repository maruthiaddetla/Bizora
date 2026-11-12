import type { Metadata } from "next";
import { AiHubShell } from "@/components/admin/AiHubShell";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "AI Activity & Audit Logs",
  robots: { index: false, follow: false },
};

export default async function AdminAiActivityPage() {
  const supabase = await createSupabaseServerClient();
  const { data: rows } = supabase
    ? await supabase
        .from("ai_activity_logs")
        .select(
          "id, module, action, status, message, entity_type, entity_id, created_at",
        )
        .order("created_at", { ascending: false })
        .limit(50)
    : { data: null };

  return (
    <AiHubShell
      title="AI Activity & Audit Logs"
      description="Central activity log for shared AI infrastructure, cron jobs, and future module actions."
      currentPath="/admin/ai/activity"
    >
      {!rows || rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-white p-6 text-sm text-muted shadow-sm">
          No AI activity recorded yet. Cron heartbeats and module actions will
          appear here after the migration is applied and jobs run.
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-border bg-surface/60 text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">When</th>
                <th className="px-4 py-3 font-medium">Module</th>
                <th className="px-4 py-3 font-medium">Action</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Message</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3 text-muted">
                    {new Date(row.created_at).toLocaleString()}
                  </td>
                  <td className="px-4 py-3">{row.module}</td>
                  <td className="px-4 py-3 font-medium text-foreground">
                    {row.action}
                  </td>
                  <td className="px-4 py-3">{row.status}</td>
                  <td className="px-4 py-3 text-muted">
                    {row.message ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AiHubShell>
  );
}
