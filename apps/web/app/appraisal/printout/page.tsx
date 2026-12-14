import Link from "next/link";
import { catalogModels } from "@bd/db";
import { db, getSettings } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { PrintoutBuilder } from "./builder";

export const metadata = { title: "VIN decoder" };

export const dynamic = "force-dynamic";

export default function PrintoutPage() {
  const practice = !getSettings().value.general.storeAiApproved;
  return (
    <>
      <div className="no-print">
        <PageHeader title="VIN decoder and pre-appraisal sheet" lead="Type or paste a VIN for any make and press Build: it decodes the VIN and pulls NHTSA recalls, plus known issues for makes in the catalog (Nissan so far). Or type the year, make and model by hand. Print it and take it to the car.">
          <Link href="/appraisal" className="text-sm">Back to Appraisal</Link>
        </PageHeader>
      </div>
      <PrintoutBuilder models={catalogModels(db())} practice={practice} />
    </>
  );
}
