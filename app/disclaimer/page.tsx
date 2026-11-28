import type { Metadata } from "next";
import Link from "next/link";
import { Footer } from "@/components/home/Footer";
import { Navbar } from "@/components/home/Navbar";
import { getCanonicalUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Important Buyer Disclaimer",
  description:
    "Bizora buyer disclaimer: conduct your own due diligence before any purchase or payment. Listing information is provided by owners or advertisers.",
  alternates: {
    canonical: getCanonicalUrl("/disclaimer"),
  },
  openGraph: {
    title: "Important Buyer Disclaimer — Bizora",
    description:
      "Conduct your own due diligence before any purchase or payment on Bizora.",
  },
};

export default function DisclaimerPage() {
  return (
    <>
      <Navbar />
      <main className="bg-surface">
        <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            Important Buyer Disclaimer
          </h1>
          <p className="mt-2 text-sm text-muted">
            Please conduct your own due diligence before making any purchase or
            payment.
          </p>

          <div className="mt-8 space-y-8 text-base leading-relaxed text-muted">
            <section>
              <p>
                All business information, financial figures, revenue, profits,
                stock quantities, stock valuations, equipment details and
                property information displayed on Bizora are provided by the
                respective owners or advertisers and have not necessarily been
                independently verified by Bizora.
              </p>
              <p className="mt-4">
                Bizora does not guarantee the accuracy, completeness or
                authenticity of any listing, financial information, business
                valuation, ownership claim or seller representation.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-foreground">
                Before proceeding with a transaction
              </h2>
              <p className="mt-2">
                Buyers are strongly advised to independently:
              </p>
              <ol className="mt-3 list-decimal space-y-2 pl-5">
                <li>
                  Physically inspect the business, premises, stock, equipment
                  and assets.
                </li>
                <li>
                  Verify purchase invoices, stock valuation and ownership of
                  assets.
                </li>
                <li>
                  Examine sales records, bank statements, revenue, expenses,
                  debts and profitability.
                </li>
                <li>
                  Verify business registration, licences, permits, tax
                  obligations and applicable legal requirements.
                </li>
                <li>
                  Review rental or lease agreements, security deposits,
                  outstanding payments and transfer conditions.
                </li>
                <li>
                  Obtain written landlord consent and confirm that the premises
                  can legally be transferred or leased to the buyer, where
                  applicable.
                </li>
                <li>
                  Verify the seller&apos;s identity, ownership and legal
                  authority to sell the business.
                </li>
              </ol>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-foreground">
                Bizora&apos;s role
              </h2>
              <p className="mt-2">
                Bizora acts as a business and commercial property discovery
                platform. Unless expressly stated otherwise, Bizora does not act
                as the seller, buyer, broker, valuer, auditor or legal adviser
                and is not a party to transactions between buyers and sellers.
              </p>
              <p className="mt-4">
                Buyers should seek independent legal, financial and professional
                advice before entering into an agreement or transferring any
                money.
              </p>
              <p className="mt-4">
                By proceeding with an enquiry or transaction, buyers acknowledge
                that they are responsible for conducting their own due
                diligence.
              </p>
            </section>

            <section className="rounded-2xl border border-border bg-white p-5">
              <p className="text-sm text-muted">
                This page is general information about using Bizora. It is not
                legal advice and does not waive any statutory rights that may
                apply to you.
              </p>
              <p className="mt-3 text-sm">
                <Link
                  href="/terms"
                  className="font-medium text-primary hover:text-primary-hover"
                >
                  Terms &amp; Conditions
                </Link>
                {" · "}
                <Link
                  href="/privacy"
                  className="font-medium text-primary hover:text-primary-hover"
                >
                  Privacy Policy
                </Link>
                {" · "}
                <Link
                  href="/contact"
                  className="font-medium text-primary hover:text-primary-hover"
                >
                  Contact
                </Link>
              </p>
            </section>
          </div>
        </article>
      </main>
      <Footer />
    </>
  );
}
