import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AiHubShell } from "@/components/admin/AiHubShell";
import { LeadEditForm } from "@/components/admin/discovery/LeadEditForm";
import { LeadReviewActions } from "@/components/admin/discovery/LeadReviewActions";
import {
  getDiscoveryLead,
  getDiscoveryLeadContact,
  listDuplicateMatches,
} from "@/lib/ai/discovery/repository";
import { formatListingContactPhone } from "@/lib/listing-contacts/phone";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type PageProps = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  return {
    title: `Discovery lead ${id.slice(0, 8)}`,
    robots: { index: false, follow: false },
  };
}

function ProvenanceBadge({ value }: { value: unknown }) {
  const label = typeof value === "string" ? value : "unknown";
  return (
    <span className="rounded bg-surface px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-muted ring-1 ring-border">
      {label}
    </span>
  );
}

export default async function DiscoveryLeadDetailPage({ params }: PageProps) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  if (!supabase) notFound();

  const lead = await getDiscoveryLead(supabase, id);
  if (!lead) notFound();

  const contact = await getDiscoveryLeadContact(supabase, id);
  const duplicates = await listDuplicateMatches(supabase, id);
  const provenance =
    lead.field_provenance &&
    typeof lead.field_provenance === "object" &&
    !Array.isArray(lead.field_provenance)
      ? (lead.field_provenance as Record<string, unknown>)
      : {};

  return (
    <AiHubShell
      title={lead.title || lead.business_name || "Discovery lead"}
      description="Internal lead detail. Contacts stay private. Conversion creates drafts only."
      currentPath="/admin/ai/discovery"
      badge="Phase 2"
    >
      <p className="mb-4 text-sm">
        <Link
          href="/admin/ai/discovery"
          className="font-medium text-primary hover:text-primary-hover"
        >
          ← Back to discovery
        </Link>
      </p>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-foreground">Overview</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Status</dt>
              <dd className="font-medium">{lead.status.replace(/_/g, " ")}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Seller permission</dt>
              <dd className="font-medium">{lead.seller_permission}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Confidence</dt>
              <dd className="font-medium">
                {lead.confidence == null
                  ? "—"
                  : `${Math.round(lead.confidence * 100)}%`}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Source</dt>
              <dd className="max-w-[60%] truncate text-right font-medium">
                {lead.source_platform} / {lead.source_key}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Source URL</dt>
              <dd className="mt-1 break-all">
                <a
                  href={lead.source_url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary hover:text-primary-hover"
                >
                  {lead.source_url}
                </a>
              </dd>
            </div>
            {lead.converted_business_id ? (
              <div>
                <dt className="text-muted">Converted draft</dt>
                <dd className="mt-1">
                  <Link
                    href={`/dashboard/listings/${lead.converted_business_id}/edit`}
                    className="font-medium text-primary hover:text-primary-hover"
                  >
                    Open draft listing
                  </Link>
                </dd>
              </div>
            ) : null}
          </dl>
        </section>

        <section className="rounded-2xl border border-border bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-foreground">Actions</h2>
          <div className="mt-4">
            <LeadReviewActions
              leadId={lead.id}
              currentStatus={lead.status}
              sellerPermission={lead.seller_permission}
              convertedBusinessId={lead.converted_business_id}
            />
          </div>
        </section>
      </div>

      <section className="mt-6 rounded-2xl border border-border bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-foreground">
          Extracted information
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {(
            [
              ["title", lead.title],
              ["businessName", lead.business_name],
              ["localityName", lead.locality_name],
              ["city", lead.city],
              ["state", lead.state],
              ["categoryGuess", lead.category_guess],
              ["askingPrice", lead.asking_price],
              ["annualRevenue", lead.annual_revenue],
              ["annualProfit", lead.annual_profit],
            ] as const
          ).map(([key, value]) => (
            <div key={key} className="rounded-lg bg-surface p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs uppercase tracking-wide text-muted">{key}</p>
                <ProvenanceBadge value={provenance[key]} />
              </div>
              <p className="mt-1 text-sm font-medium text-foreground">
                {value == null || value === "" ? "null / unknown" : String(value)}
              </p>
            </div>
          ))}
        </div>
        <div className="mt-3 rounded-lg bg-surface p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs uppercase tracking-wide text-muted">description</p>
            <ProvenanceBadge value={provenance.description} />
          </div>
          <p className="mt-1 whitespace-pre-wrap text-sm text-foreground">
            {lead.description || "null / unknown"}
          </p>
        </div>
      </section>

      <section className="mt-6 rounded-2xl border border-border bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-foreground">Source evidence</h2>
        <pre className="mt-3 overflow-x-auto rounded-lg bg-surface p-3 text-xs text-muted">
          {JSON.stringify(lead.evidence ?? {}, null, 2)}
        </pre>
      </section>

      <section className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-foreground">
          Duplicate warnings
        </h2>
        <p className="mt-1 text-sm text-muted">
          Suggestions only — never auto-merged.
        </p>
        {duplicates.length === 0 ? (
          <p className="mt-3 text-sm text-muted">No likely duplicates detected.</p>
        ) : (
          <ul className="mt-3 space-y-2 text-sm">
            {duplicates.map((dup) => (
              <li
                key={dup.id}
                className="rounded-lg bg-white p-3 ring-1 ring-amber-200"
              >
                <p className="font-medium">
                  {dup.match_kind} · score {dup.score}
                </p>
                <p className="text-muted">
                  {Array.isArray(dup.reasons)
                    ? dup.reasons.join("; ")
                    : String(dup.reasons)}
                </p>
                {dup.matched_lead_id ? (
                  <Link
                    href={`/admin/ai/discovery/leads/${dup.matched_lead_id}`}
                    className="text-primary hover:text-primary-hover"
                  >
                    Open matched lead
                  </Link>
                ) : null}
                {dup.matched_business_id ? (
                  <Link
                    href={`/admin/listings/${dup.matched_business_id}`}
                    className="ml-3 text-primary hover:text-primary-hover"
                  >
                    Open listing
                  </Link>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-6 rounded-2xl border border-border bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-foreground">
          Edit / corrections
        </h2>
        <p className="mt-1 text-sm text-muted">
          Private contacts are admin-only and are not shown on public pages.
          Current private phone:{" "}
          {formatListingContactPhone(contact?.mobile_e164 ?? null) || "—"}
        </p>
        <div className="mt-4">
          <LeadEditForm
            leadId={lead.id}
            initial={{
              title: lead.title ?? "",
              businessName: lead.business_name ?? "",
              description: lead.description ?? "",
              localityName: lead.locality_name ?? "",
              city: lead.city ?? "",
              state: lead.state ?? "",
              adminNotes: lead.admin_notes ?? "",
              contactName: contact?.contact_name ?? "",
              contactPhone: formatListingContactPhone(contact?.mobile_e164 ?? null),
              contactEmail: contact?.email ?? "",
            }}
          />
        </div>
      </section>
    </AiHubShell>
  );
}
