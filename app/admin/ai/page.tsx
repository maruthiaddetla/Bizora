import type { Metadata } from "next";
import Link from "next/link";
import { AiHubShell } from "@/components/admin/AiHubShell";
import { getAiProvider } from "@/lib/ai/provider";
import { listActiveAiMarkets } from "@/lib/ai/markets";
import { getAiMonthlyBudgetUsd } from "@/lib/ai/usage";

export const metadata: Metadata = {
  title: "AI Hub",
  description: "Bizora AI Hub overview.",
  robots: { index: false, follow: false },
};

export default async function AdminAiOverviewPage() {
  const provider = getAiProvider();
  const markets = await listActiveAiMarkets();
  const budget = getAiMonthlyBudgetUsd();

  return (
    <AiHubShell
      title="Overview"
      description="Shared foundation for AI Business Discovery and AI Social Media. Module workflows ship in later phases."
      currentPath="/admin/ai"
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-2xl border border-border bg-white p-5 shadow-sm">
          <p className="text-sm text-muted">Active provider</p>
          <p className="mt-2 text-lg font-semibold text-foreground">
            {provider.displayName}
          </p>
          <p className="mt-1 text-xs text-muted">key: {provider.key}</p>
        </div>
        <div className="rounded-2xl border border-border bg-white p-5 shadow-sm">
          <p className="text-sm text-muted">Active markets</p>
          <p className="mt-2 text-lg font-semibold text-foreground">
            {markets.length}
          </p>
          <p className="mt-1 text-xs text-muted">
            {markets.map((m) => m.city).join(", ") || "None"}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-white p-5 shadow-sm">
          <p className="text-sm text-muted">Monthly AI budget (soft)</p>
          <p className="mt-2 text-lg font-semibold text-foreground">
            ${budget.toFixed(2)}
          </p>
          <p className="mt-1 text-xs text-muted">Configured via AI_MONTHLY_BUDGET_USD</p>
        </div>
      </div>

      <section className="mt-8 rounded-2xl border border-border bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-foreground">Modules</h2>
        <ul className="mt-4 space-y-3 text-sm text-muted">
          <li>
            <Link
              href="/admin/ai/discovery"
              className="font-medium text-primary hover:text-primary-hover"
            >
              AI Business Discovery
            </Link>
            {" — "}
            Priority 1. Sources, runs, and lead review arrive in Phase 2+.
          </li>
          <li>
            <Link
              href="/admin/ai/social"
              className="font-medium text-primary hover:text-primary-hover"
            >
              AI Social Media
            </Link>
            {" — "}
            Priority 2. Instagram connection and publishing arrive later.
          </li>
          <li>
            <Link
              href="/admin/ai/activity"
              className="font-medium text-primary hover:text-primary-hover"
            >
              Activity & audit logs
            </Link>
            {" — "}
            Central logging for shared jobs and future module actions.
          </li>
        </ul>
      </section>
    </AiHubShell>
  );
}
