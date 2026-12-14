"use server";
/** Saves a comp Brian found. There is no field for a seller's name or phone on purpose. */
import { revalidatePath } from "next/cache";
import { saveComp } from "@bd/db";
import { db, getSettings } from "@/lib/db";
import { today } from "@/lib/dates";

export interface SaveCompResult { ok: boolean; message: string }

const digits = (v: FormDataEntryValue | null) => String(v ?? "").replace(/[^\d]/g, "");

export async function saveCompAction(_prev: SaveCompResult | null, form: FormData): Promise<SaveCompResult> {
  const year = Number(digits(form.get("year")));
  const make = String(form.get("make") ?? "").trim();
  const model = String(form.get("model") ?? "").trim();
  if (!year || !make || !model) return { ok: false, message: "Year, make and model are needed." };
  const price = digits(form.get("price"));
  const miles = digits(form.get("miles"));
  saveComp(db(), {
    sourceType: String(form.get("source") ?? "Other").trim() || "Other",
    url: String(form.get("url") ?? "").trim() || null,
    year, make, model,
    trim: String(form.get("trim") ?? "").trim() || null,
    miles: miles ? Number(miles) : null,
    askingCents: price ? Number(price) * 100 : null,
    locationZip: digits(form.get("zip")).slice(0, 5) || null,
    notes: String(form.get("notes") ?? "").trim() || null,
    dateSeen: today(),
    isPractice: !getSettings().value.general.storeAiApproved,
  });
  revalidatePath("/comps");
  revalidatePath("/market");
  return { ok: true, message: "Comp saved. It also shows on Market Pulse." };
}

/** One click "keep this listing" from the live comps table. Price arrives in cents. */
export async function keepListingAction(form: FormData): Promise<void> {
  const year = Number(digits(form.get("year")));
  const make = String(form.get("make") ?? "").trim();
  const model = String(form.get("model") ?? "").trim();
  if (!year || !make || !model) return;
  const cents = digits(form.get("priceCents"));
  const miles = digits(form.get("miles"));
  saveComp(db(), {
    sourceType: "MarketCheck", url: String(form.get("url") ?? "") || null, year, make, model,
    trim: String(form.get("trim") ?? "") || null, miles: miles ? Number(miles) : null,
    askingCents: cents ? Number(cents) : null, locationZip: null,
    notes: String(form.get("where") ?? "") || null, dateSeen: today(),
    isPractice: !getSettings().value.general.storeAiApproved,
  });
  revalidatePath("/comps");
  revalidatePath("/market");
}
