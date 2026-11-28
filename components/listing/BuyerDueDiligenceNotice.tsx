import Link from "next/link";
import { AlertTriangle } from "lucide-react";

type BuyerDueDiligenceNoticeProps = {
  variant: "business" | "commercial_space";
};

export function BuyerDueDiligenceNotice({
  variant,
}: BuyerDueDiligenceNoticeProps) {
  const isCommercial = variant === "commercial_space";

  return (
    <aside
      className="rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:p-5"
      role="note"
      aria-label={
        isCommercial
          ? "Property and lease verification notice"
          : "Buyer due diligence notice"
      }
    >
      <div className="flex gap-3">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-800">
          <AlertTriangle className="h-4 w-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-foreground sm:text-base">
            {isCommercial
              ? "Important: Property & Lease Verification"
              : "Important: Buyer Due Diligence Required"}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            {isCommercial
              ? "Buyers and prospective tenants should independently verify ownership or authority to lease, rental terms, security deposits, outstanding dues, lease duration, permitted use, transfer conditions and landlord consent before making any payment or commitment."
              : "Business information, financial figures, stock valuations and other details are provided by the owner or advertiser and may not have been independently verified by Bizora. Buyers should independently verify all information before making any payment or commitment."}
          </p>
          <p className="mt-3">
            <Link
              href="/disclaimer"
              className="text-sm font-medium text-primary hover:text-primary-hover"
            >
              Read Full Disclaimer
            </Link>
          </p>
        </div>
      </div>
    </aside>
  );
}
