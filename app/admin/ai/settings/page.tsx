import type { Metadata } from "next";
import { AiHubShell } from "@/components/admin/AiHubShell";
import { listAiProviders } from "@/lib/ai/provider";
import { listAiMarkets } from "@/lib/ai/markets";
import { getAiMonthlyBudgetUsd } from "@/lib/ai/usage";

export const metadata: Metadata = {
  title: "AI Settings & Integrations",
  robots: { index: false, follow: false },
};

export default async function AdminAiSettingsPage() {
  const providers = listAiProviders();
  const markets = await listAiMarkets();
  const configuredProvider = process.env.AI_PROVIDER?.trim() || "none";
  const cronConfigured = Boolean(process.env.AI_CRON_SECRET?.trim());

  return (
    <AiHubShell
      title="AI Settings & Integrations"
      description="Provider selection stays environment-driven. API keys are never shown in the browser."
      currentPath="/admin/ai/settings"
    >
      <div className="space-y-6">
        <section className="rounded-2xl border border-border bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-foreground">Providers</h2>
          <p className="mt-2 text-sm text-muted">
            Active env provider:{" "}
            <span className="font-medium text-foreground">
              {configuredProvider}
            </span>
          </p>
          <ul className="mt-4 space-y-2 text-sm text-muted">
            {providers.map((provider) => (
              <li key={provider.key}>
                <span className="font-medium text-foreground">
                  {provider.displayName}
                </span>{" "}
                ({provider.key})
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-muted">
            Do not put provider API keys in NEXT_PUBLIC_* variables. Use
            server-only env vars after a provider is approved.
          </p>
        </section>

        <section className="rounded-2xl border border-border bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-foreground">
            Geographic markets
          </h2>
          <p className="mt-2 text-sm text-muted">
            Hyderabad is the initial active market. Other cities stay inactive
            until an administrator enables them.
          </p>
          <ul className="mt-4 divide-y divide-border rounded-xl border border-border">
            {markets.map((market) => (
              <li
                key={market.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
              >
                <div>
                  <p className="font-medium text-foreground">
                    {market.city}, {market.state}
                  </p>
                  <p className="text-xs text-muted">{market.slug}</p>
                </div>
                <div className="flex flex-wrap gap-2 text-xs">
                  <span
                    className={`rounded-full px-2 py-0.5 ${
                      market.isActive
                        ? "bg-emerald-50 text-emerald-800"
                        : "bg-surface text-muted"
                    }`}
                  >
                    {market.isActive ? "Active" : "Inactive"}
                  </span>
                  <span className="rounded-full bg-surface px-2 py-0.5 text-muted">
                    Discovery {market.discoveryEnabled ? "on" : "off"}
                  </span>
                  <span className="rounded-full bg-surface px-2 py-0.5 text-muted">
                    Social {market.socialEnabled ? "on" : "off"}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-border bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-foreground">Operations</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li>
              Monthly budget (soft):{" "}
              <span className="font-medium text-foreground">
                ${getAiMonthlyBudgetUsd().toFixed(2)}
              </span>
            </li>
            <li>
              Cron secret configured:{" "}
              <span className="font-medium text-foreground">
                {cronConfigured ? "yes" : "no"}
              </span>
            </li>
            <li>
              Heartbeat path:{" "}
              <code className="text-foreground">/api/cron/ai/heartbeat</code>
            </li>
          </ul>
        </section>
      </div>
    </AiHubShell>
  );
}
