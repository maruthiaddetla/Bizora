import type { Metadata } from "next";
import Link from "next/link";
import { AiHubShell } from "@/components/admin/AiHubShell";
import { DiscoverySearchForm } from "@/components/admin/discovery/DiscoverySearchForm";
import { ManualUrlForm } from "@/components/admin/discovery/ManualUrlForm";
import { describeAllDiscoverySources } from "@/lib/ai/discovery/sources";
import {
  listDiscoveryLeads,
  listDiscoveryRuns,
} from "@/lib/ai/discovery/repository";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "AI Business Discovery",
  robots: { index: false, follow: false },
};

function formatStatus(value: string) {
  return value.replace(/_/g, " ");
}

export default async function AdminAiDiscoveryPage() {
  const supabase = await createSupabaseServerClient();
  const sources = describeAllDiscoverySources();
  const runs = supabase ? await listDiscoveryRuns(supabase, 15) : [];
  const leads = supabase
    ? await listDiscoveryLeads(supabase, { status: "all", limit: 40 })
    : [];

  return (
    <AiHubShell
      title="AI Business Discovery"
      description="Internal lead discovery for Hyderabad. Leads never publish automatically."
      currentPath="/admin/ai/discovery"
      badge="Phase 2"
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-foreground">Search Now</h2>
          <p className="mt-1 text-sm text-muted">
            Runs official adapters only. Instagram and Facebook Groups stay
            unavailable until authorized.
          </p>
          <div className="mt-4">
            <DiscoverySearchForm />
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-foreground">
            Manual URL submission
          </h2>
          <p className="mt-1 text-sm text-muted">
            Validate URLs with SSRF protection. Paste notes for extraction when
            platform fetch is not permitted.
          </p>
          <div className="mt-4">
            <ManualUrlForm />
          </div>
        </section>
      </div>

      <section className="mt-6 rounded-2xl border border-border bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-foreground">Source adapters</h2>
        <ul className="mt-3 divide-y divide-border">
          {sources.map((source) => (
            <li
              key={source.key}
              className="flex flex-col gap-1 py-3 sm:flex-row sm:items-start sm:justify-between"
            >
              <div>
                <p className="font-medium text-foreground">{source.displayName}</p>
                <p className="text-sm text-muted">{source.message}</p>
              </div>
              <span className="shrink-0 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-900 ring-1 ring-amber-200">
                {source.availability}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-6 rounded-2xl border border-border bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-foreground">
          Discovery run history
        </h2>
        {runs.length === 0 ? (
          <p className="mt-3 text-sm text-muted">No runs yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="text-xs uppercase text-muted">
                <tr>
                  <th className="py-2 pr-4">Started</th>
                  <th className="py-2 pr-4">Type</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Candidates</th>
                  <th className="py-2 pr-4">Leads</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((run) => (
                  <tr key={run.id} className="border-t border-border">
                    <td className="py-2 pr-4 text-muted">
                      {new Date(run.started_at).toLocaleString()}
                    </td>
                    <td className="py-2 pr-4">{formatStatus(run.trigger_type)}</td>
                    <td className="py-2 pr-4">{run.status}</td>
                    <td className="py-2 pr-4">{run.candidates_found}</td>
                    <td className="py-2 pr-4">{run.leads_created}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mt-6 rounded-2xl border border-border bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-foreground">Lead review queue</h2>
        {leads.length === 0 ? (
          <p className="mt-3 text-sm text-muted">
            No leads yet. Run Search Now or submit a manual URL.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-border">
            {leads.map((lead) => (
              <li key={lead.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <Link
                    href={`/admin/ai/discovery/leads/${lead.id}`}
                    className="font-medium text-primary hover:text-primary-hover"
                  >
                    {lead.title || lead.business_name || "Untitled lead"}
                  </Link>
                  <p className="text-xs text-muted">
                    {lead.source_platform} · {formatStatus(lead.status)} ·
                    permission {lead.seller_permission}
                    {lead.confidence != null
                      ? ` · confidence ${Math.round(lead.confidence * 100)}%`
                      : ""}
                  </p>
                </div>
                <Link
                  href={`/admin/ai/discovery/leads/${lead.id}`}
                  className="text-sm font-medium text-foreground underline-offset-2 hover:underline"
                >
                  Review
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </AiHubShell>
  );
}
