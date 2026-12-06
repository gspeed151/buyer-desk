/**
 * Practice-mode fake data. Every row is flagged is_practice = true and uses labels like "Lead 0142".
 * Nothing here is a real person, car, price or reading. Deterministic so screenshots stay stable.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pacificToday } from "@bd/core";
import type { DB } from "../src/client";
import * as s from "../src/schema";

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

const MODELS: [string, string[]][] = [
  ["Rogue", ["S", "SV", "SL"]], ["Altima", ["S", "SV", "SR"]], ["Sentra", ["S", "SV", "SR"]],
  ["Frontier", ["S", "SV", "PRO-4X"]], ["Pathfinder", ["S", "SV", "SL"]], ["Murano", ["S", "SV", "SL"]],
  ["Kicks", ["S", "SV", "SR"]], ["Versa", ["S", "SV"]],
];

const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const mondayOf = (iso: string) => {
  const d = new Date(`${iso}T12:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7;
  return addDays(iso, -dow);
};

export function loadFake(db: DB, today = pacificToday()) {
  const r = rng(42);
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const int = (lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
  const P = { isPractice: true };

  db.transaction((tx) => {
    // Buys over the last 6 weeks
    const sources = ["kbb_ico", "kbb_ico", "kbb_ico", "street", "service_drive", "store_campaign", "trade_attempt"] as const;
    for (let i = 0; i < 22; i++) {
      const [model, trims] = pick(MODELS);
      const year = int(2015, 2023);
      const offer = int(60, 260) * 10_000;
      const paid = offer - int(0, 8) * 10_000;
      const disposition = pick(["retail_lot", "retail_lot", "wholesale", "pending"] as const);
      const buyDate = addDays(today, -int(0, 41));
      const sold = disposition === "retail_lot" && r() > 0.4;
      const days = sold ? int(9, 55) : null;
      const retail = sold ? paid + int(25, 60) * 10_000 : null;
      tx.insert(s.buys).values({
        ...P, leadLabel: `Lead ${String(100 + i * 7).padStart(4, "0")}`, buyDate, source: pick([...sources]),
        year, model, trim: pick(trims), miles: int(18, 140) * 1000, conditionGrade: int(25, 48) / 10,
        offerCents: offer, offerExpiresOn: addDays(buyDate, 7), paidCents: paid, reconEstimateCents: int(4, 30) * 10_000,
        disposition, retailSoldDate: sold && days ? addDays(buyDate, days) : null, retailPriceCents: retail,
        frontGrossCents: retail ? retail - paid - 207_500 : null, daysToSale: days,
        buyCredited: r() > 0.2, payPosted: r() > 0.5, notes: "Practice data",
      }).run();
    }

    // Daily counts, last 14 days
    for (let d = 0; d < 14; d++) {
      tx.insert(s.dailyCounts).values({ ...P, day: addDays(today, -d), buys: int(0, 2), leadsAnswered: int(3, 12), flipped: r() > 0.75 ? 1 : 0 }).run();
    }

    // Funnel, last 6 weeks
    const thisMonday = mondayOf(today);
    const reasons = ["Price gap", "No show", "Sold elsewhere", "Kept the car", "Approval too slow"];
    for (let w = 0; w < 6; w++) {
      const weekStart = addDays(thisMonday, -7 * w);
      const leads = int(38, 55);
      const contacted = leads - int(4, 10), booked = Math.round(contacted * 0.35), shown = Math.round(booked * 0.7);
      const appraised = shown - int(0, 2), approved = Math.max(0, appraised - int(0, 3)), purchased = Math.max(0, approved - int(0, 2));
      tx.insert(s.funnelWeeks).values({
        ...P, weekStart, uniqueAssigned: leads, duplicates: int(1, 6), unusable: int(1, 4), contacted, booked, shown,
        appraised, approved, purchased, paidCredits: purchased, replacementDeliveries: int(0, 2), trades: int(0, 3),
        approvalDelayHours: int(5, 40) / 10, minutesPerPurchase: int(70, 140),
        tryNextWeek: w === 1 ? "Text within 5 minutes of every new lead." : null,
      }).run();
      for (let k = 0; k < 3; k++) tx.insert(s.lostReasons).values({ ...P, weekStart, reason: pick(reasons), count: int(1, 4) }).run();
    }

    // Wins
    [
      [1, "Walked on a Rogue with CVT shudder. Desk agreed it was the right call."],
      [3, "Clean Frontier buy from the service drive, went straight to the front line."],
      [6, "Answered every new lead inside 10 minutes all day."],
    ].forEach(([d, text]) => tx.insert(s.wins).values({ ...P, happenedOn: addDays(today, -(d as number)), text: text as string }).run());

    // Comps typed in by hand (practice)
    for (let i = 0; i < 12; i++) {
      const [model, trims] = pick(MODELS);
      tx.insert(s.comps).values({
        ...P, dateSeen: addDays(today, -int(0, 40)), sourceType: pick(["Dealer site", "Auction", "Marketplace (typed in)"]),
        year: int(2016, 2023), model, trim: pick(trims), miles: int(20, 120) * 1000,
        askingCents: int(110, 320) * 10_000, locationZip: "98033", notes: "Practice comp",
      }).run();
    }

    // Wholesale index and CPI (practice values, clearly not real readings)
    for (let m = 0; m < 12; m++) {
      const d = new Date(`${today}T12:00:00Z`);
      d.setUTCMonth(d.getUTCMonth() - m);
      tx.insert(s.indexReadings).values({ ...P, series: "manheim_uvvi_full", period: d.toISOString().slice(0, 7), value: 200 + int(-10, 10), mom: int(-20, 20) / 1000, yoy: int(-50, 50) / 1000 }).run();
    }
    let cpi = 180;
    for (let m = 35; m >= 0; m--) {
      const d = new Date(`${today}T12:00:00Z`);
      d.setUTCMonth(d.getUTCMonth() - m);
      cpi += (r() - 0.5) * 2;
      tx.insert(s.cpiPoints).values({ ...P, seriesId: "CUSR0000SETA02", period: d.toISOString().slice(0, 7), value: Math.round(cpi * 10) / 10 }).run();
    }

    // One practice appraisal case
    const c = tx.insert(s.cases).values({ ...P, label: "Case 0007", year: 2019, model: "Rogue", trim: "SV", miles: 78_000, status: "open", offerCents: 1_450_000, offerExpiresOn: addDays(today, 5) }).returning().get();
    const sections = [
      [1, "VIN on dash, door jamb and title match", "pass"], [1, "Title status", "pass"],
      [2, "History report: accidents", "flag"], [3, "Paint meter readings", "todo"], [3, "Tires: tread and DOT age", "pass"],
      [4, "Cold start: noises, smoke, warning lights", "pass"], [5, "CVT fluid color and smell", "flag"],
      [6, "Scan tool: codes and readiness monitors", "todo"], [7, "Test drive: CVT shudder, slip, whine", "todo"],
      [8, "VIN checked on NHTSA recall lookup", "todo"],
    ] as const;
    sections.forEach(([section, item, result]) => tx.insert(s.caseItems).values({ caseId: c.id, section, item, result, note: result === "flag" ? "Practice note" : null }).run());

    // Practice LotRadar rows
    for (let i = 0; i < 30; i++) {
      const [model, trims] = pick(MODELS);
      const listDate = addDays(today, -int(20, 100));
      const days = int(6, 75);
      const list = int(120, 340) * 10_000;
      const sold = list - int(0, 15) * 10_000;
      tx.insert(s.vehiclesSold).values({ ...P, stockNo: `P${1000 + i}`, year: int(2015, 2023), make: "Nissan", model, trim: pick(trims), miles: int(15, 120) * 1000, listPriceCents: list, soldPriceCents: sold, costCents: sold - int(5, 40) * 10_000, listDate, soldDate: addDays(listDate, days), frontGrossCents: int(5, 40) * 10_000 }).run();
    }
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const { openDb } = await import("../src/client");
  const { db, sqlite } = openDb();
  loadFake(db);
  sqlite.close();
  console.log("Practice data loaded.");
}
