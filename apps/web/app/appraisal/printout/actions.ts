"use server";
/**
 * Server side of the pre-appraisal printout. Neither action accepts a customer name:
 * the name stays in the browser for printing and is never sent here.
 */
import { revalidatePath } from "next/cache";
import { prepareSheet, saveCaseFromSheet, type SheetData } from "@bd/db";
import { db, getSettings } from "@/lib/db";

export interface BuildSheetRequest {
  vin: string;
  year: number | null;
  make?: string;
  model: string;
}

export async function buildSheet(req: BuildSheetRequest): Promise<SheetData> {
  return prepareSheet(db(), { vin: req.vin || null, year: req.year, make: req.make || null, model: req.model || null });
}

export interface SaveCaseRequest {
  vin: string | null;
  year: number;
  make: string;
  model: string;
  trim: string | null;
  miles: number | null;
  kbbLowCents: number | null;
  kbbHighCents: number | null;
}

export async function saveCase(req: SaveCaseRequest): Promise<{ id: string; label: string }> {
  const isPractice = !getSettings().value.general.storeAiApproved;
  const saved = saveCaseFromSheet(db(), {
    vin: req.vin, year: req.year, make: req.make, model: req.model, trim: req.trim, miles: req.miles,
    kbbLowCents: req.kbbLowCents, kbbHighCents: req.kbbHighCents,
    kbbSource: req.kbbLowCents != null || req.kbbHighCents != null ? "ICO" : null,
    isPractice,
  });
  revalidatePath("/appraisal");
  return saved;
}
