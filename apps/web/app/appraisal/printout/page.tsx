import Link from "next/link";
import { catalogModels } from "@bd/db";
import { db, getSettings } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { PrintoutBuilder } from "./builder";

export const metadata = { title: "Pre-appraisal sheet" };

export const dynamic = "force-dynamic";

export default function PrintoutPage() {
  const practice = !getSettings().value.general.storeAiApproved;
  return (
    <>
      <div className="no-print">
        <PageHeader title="Pre-appraisal sheet" lead="Type or paste a VIN and press Build. Or type the year and model by hand. Print it and take it to the car.">
          <Link href="/appraisal" className="text-sm">Back to Appraisal</Link>
        </PageHeader>
      </div>
      <PrintoutBuilder models={catalogModels(db())} practice={practice} />
    </>
  );
}
