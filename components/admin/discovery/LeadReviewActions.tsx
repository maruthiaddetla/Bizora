"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  convertLeadAction,
  updateLeadStatusAction,
  updateSellerPermissionAction,
} from "@/lib/ai/discovery/actions";
import type {
  DiscoveryLeadStatus,
  SellerPermissionStatus,
} from "@/lib/ai/discovery/types";

const STATUS_ACTIONS: { status: DiscoveryLeadStatus; label: string }[] = [
  { status: "approved_for_conversion", label: "Approve for conversion" },
  { status: "rejected", label: "Reject" },
  { status: "duplicate", label: "Mark duplicate" },
  { status: "permission_required", label: "Permission required" },
  { status: "archived", label: "Archive" },
  { status: "pending_review", label: "Back to review" },
];

const PERMISSIONS: { value: SellerPermissionStatus; label: string }[] = [
  { value: "unknown", label: "Unknown" },
  { value: "granted", label: "Granted" },
  { value: "denied", label: "Denied" },
  { value: "not_applicable", label: "Not applicable" },
];

export function LeadReviewActions({
  leadId,
  currentStatus,
  sellerPermission,
  convertedBusinessId,
}: {
  leadId: string;
  currentStatus: DiscoveryLeadStatus;
  sellerPermission: SellerPermissionStatus;
  convertedBusinessId: string | null;
}) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run(action: () => Promise<{ ok: boolean; message: string; businessId?: string }>) {
    setMessage(null);
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (result.ok) {
        setMessage(result.message);
        if (result.businessId) {
          router.push(`/dashboard/listings/${result.businessId}/edit`);
          return;
        }
        router.refresh();
      } else {
        setError(result.message);
      }
    });
  }

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-medium text-foreground">Lead status</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {STATUS_ACTIONS.map((action) => (
            <button
              key={action.status}
              type="button"
              disabled={pending || action.status === currentStatus}
              onClick={() =>
                run(() =>
                  updateLeadStatusAction({
                    leadId,
                    status: action.status,
                  }),
                )
              }
              className="rounded-lg bg-white px-3 py-1.5 text-xs font-medium text-foreground ring-1 ring-border hover:bg-surface disabled:opacity-50"
            >
              {action.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="text-sm font-medium text-foreground">Seller permission</p>
        <p className="mt-1 text-xs text-muted">
          Public source content does not grant republish rights.
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {PERMISSIONS.map((item) => (
            <button
              key={item.value}
              type="button"
              disabled={pending || item.value === sellerPermission}
              onClick={() =>
                run(() =>
                  updateSellerPermissionAction({
                    leadId,
                    sellerPermission: item.value,
                  }),
                )
              }
              className="rounded-lg bg-white px-3 py-1.5 text-xs font-medium text-foreground ring-1 ring-border hover:bg-surface disabled:opacity-50"
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <button
          type="button"
          disabled={pending || Boolean(convertedBusinessId)}
          onClick={() => run(() => convertLeadAction(leadId))}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-60"
        >
          {convertedBusinessId
            ? "Already converted"
            : pending
              ? "Converting…"
              : "Convert to draft listing"}
        </button>
        <p className="mt-1 text-xs text-muted">
          Creates a new draft only. Never publishes automatically.
        </p>
      </div>

      {message ? (
        <p className="text-sm text-emerald-700" role="status">
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
