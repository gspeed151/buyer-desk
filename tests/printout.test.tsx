/**
 * Pre-appraisal printout acceptance checks (ADDENDUM_VIN_PRINTOUT.md Section 7,
 * WEBMASTER_HANDOFF.md Section 5). vPIC and NHTSA are stubbed here; the live probe
 * (`pnpm probe`) checks the real services from Brian's Mac.
 */
import { describe, it, expect, beforeAll, vi } from "vitest";
import os from "node:os";
import path from "node:path";
import fs from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { resetDb } from "../packages/db/src/reset";
import { openDb, type DB } from "../packages/db/src/client";
import { prepareSheet, saveCaseFromSheet, type SheetData } from "../packages/db/src/printout";
import { importAppraisalDb } from "../packages/db/seed/appraisal-db";
import { checkVin, yearFromVin, powertrainMismatch } from "../packages/core/src";
import { PreAppraisalSheet } from "../apps/web/components/pre-appraisal-sheet";
import * as s from "../packages/db/src/schema";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bd-print-"));
const file = path.join(dir, "test.db");
let db: DB;
let sqlite: ReturnType<typeof openDb>["sqlite"];
beforeAll(() => {
  resetDb(file);
  ({ db, sqlite } = openDb(file));
});

/** Makes a made-up VIN with a correct check digit. */
function withCheckDigit(v: string) {
  for (const c of "0123456789X") {
    const vin = v.slice(0, 8) + c + v.slice(9);
    if (checkVin(vin).ok) return vin;
  }
  throw new Error("no check digit");
}
const FRONTIER_VIN = withCheckDigit("1N6AD07W05C412345"); // fictional 2005 Frontier
const FRONTIER_PARTIAL = "1N6AD07W*5C******";

const vpicRow = (over: Record<string, string>) => ({
  Count: 1, Message: "Results returned successfully",
  Results: [{ ModelYear: "2005", Make: "NISSAN", Model: "Frontier", Trim: "SE", Series: "", BodyClass: "Pickup", BodyCabType: "Crew/Double", DriveType: "4WD/4-Wheel Drive/4x4", DisplacementL: "4.0", EngineCylinders: "6", EngineModel: "VQ40DE", TransmissionStyle: "Automatic", PlantCity: "SMYRNA", ErrorCode: "0", ErrorText: "0 - VIN decoded clean.", ...over }],
});

function stubFetch(handlers: { vpic?: () => unknown; recalls?: () => unknown }) {
  const calls: string[] = [];
  const f = (async (url: string | URL) => {
    const u = String(url);
    calls.push(u);
    const h = u.includes("vpic.nhtsa") ? handlers.vpic : u.includes("recallsByVehicle") ? handlers.recalls : undefined;
    if (!h) throw new Error("offline");
    return new Response(JSON.stringify(h()), { status: 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  return { f, calls };
}
const offline = (async () => { throw new Error("network down"); }) as unknown as typeof fetch;
const codes = (d: SheetData) => d.issues.map((i) => i.code);
const html = (d: SheetData, name = "") => renderToStaticMarkup(
  <PreAppraisalSheet data={d} header={{ customerName: name, miles: "", appointment: "", trim: "", engine: "", kbbLow: "", kbbHigh: "" }} practice />,
);

describe("1. VIN decode fills year and model (full and partial VIN)", () => {
  it("full VIN", async () => {
    const { f } = stubFetch({ vpic: () => vpicRow({}) });
    const d = await prepareSheet(db, { vin: FRONTIER_VIN }, { fetch: f });
    expect(d.year).toBe(2005);
    expect(d.model).toBe("Frontier");
    expect(d.make).toBe("Nissan");
    expect(d.generation?.generation).toBe("D40");
  });

  it("partial VIN with * sends the typed model year", async () => {
    const { f, calls } = stubFetch({ vpic: () => vpicRow({ ErrorCode: "6", ErrorText: "6 - Incomplete VIN." }) });
    const d = await prepareSheet(db, { vin: FRONTIER_PARTIAL, year: 2005 }, { fetch: f });
    expect(calls[0]).toContain("modelyear=2005");
    expect(calls[0]).toContain(encodeURIComponent(FRONTIER_PARTIAL));
    expect(d.year).toBe(2005);
    expect(d.model).toBe("Frontier");
    expect(d.notes.join(" ")).toContain("Incomplete VIN");
  });

  it("caches a full VIN forever (second build makes no vPIC call)", async () => {
    const { f, calls } = stubFetch({});
    const d = await prepareSheet(db, { vin: FRONTIER_VIN }, { fetch: f });
    expect(d.model).toBe("Frontier");
    expect(calls.filter((c) => c.includes("vpic"))).toEqual([]);
  });

  it("VIN position 10 gives the year", () => {
    expect(yearFromVin(FRONTIER_VIN)).toBe(2005);
    expect(yearFromVin("JN8AT2MV*KW******")).toBe(2019);
  });
});

describe("2. A 2005 Frontier", () => {
  it("prints NIS-001 (RED), NIS-022 (RED), NIS-002 (AMBER), then the four 2005 recall rows, in severity order", async () => {
    const d = await prepareSheet(db, { year: 2005, model: "Frontier" }, { offline: true });
    expect(codes(d)).toEqual(["NIS-001", "NIS-022", "NIS-002", "NIS-003", "NIS-004", "NIS-006", "NIS-005"]);
    expect(d.issues.slice(0, 3).map((i) => i.severity)).toEqual(["RED", "RED", "AMBER"]);
    const recalls = d.issues.slice(3);
    expect(recalls).toHaveLength(4);
    for (const r of recalls) { expect(r.refType).toMatch(/^Recall/); expect([r.yearFrom, r.yearTo]).toEqual([2005, 2005]); }
    const out = html(d);
    const pos = codes(d).map((c) => out.indexOf(`data-code="${c}"`));
    expect(pos.every((p, i) => p > 0 && (i === 0 || p > pos[i - 1]))).toBe(true);
  });

  it("shows the market snapshot labeled not KBB, and the footer data version", async () => {
    const d = await prepareSheet(db, { year: 2005, model: "Frontier" }, { offline: true });
    expect(d.market?.listings).toBe(31);
    const out = html(d);
    expect(out).toContain("Public market snapshot (not KBB)");
    expect(out).toContain("v1.0-2026-12-06");
    expect(out).toContain("S13");
  });

  it("greys out an automatic-only issue when vPIC says manual", async () => {
    const vin = withCheckDigit("1N6AD07U05C499999");
    const { f } = stubFetch({ vpic: () => vpicRow({ TransmissionStyle: "Manual/Standard", DisplacementL: "4.0" }) });
    const d = await prepareSheet(db, { vin }, { fetch: f });
    const nis001 = d.issues.find((i) => i.code === "NIS-001")!;
    expect(nis001.mayNotApply).toBe("decoded transmission is manual");
    expect(d.issues.find((i) => i.code === "NIS-002")!.mayNotApply).toBeNull(); // 4.0L matches
    expect(html(d)).toContain("May not apply: decoded transmission is manual");
  });

  it("powertrain rule leaves unclear rows alone", () => {
    expect(powertrainMismatch("All with automatic emergency braking", { transmission: "manual" })).toBeNull();
    expect(powertrainMismatch("CVT", { transmission: "cvt" })).toBeNull();
    expect(powertrainMismatch("QR25DE 2.5L I4", { displacementL: 3.5 })).toBe("decoded engine is 3.5L");
  });
});

describe("3. Altima rows", () => {
  it("2019 Altima prints NIS-016 and no CVT settlement row", async () => {
    const d = await prepareSheet(db, { year: 2019, model: "Altima" }, { offline: true });
    expect(codes(d)).toContain("NIS-016");
    expect(d.issues.filter((i) => /settlement/i.test(i.refType ?? ""))).toEqual([]);
  });
  it("2017 Altima prints NIS-013a and NIS-018", async () => {
    const d = await prepareSheet(db, { year: 2017, model: "altima" }, { offline: true });
    expect(codes(d)).toEqual(expect.arrayContaining(["NIS-013a", "NIS-018"]));
  });
});

describe("4. A model with no rows", () => {
  it("prints the general checklist and the no-data line", async () => {
    for (const q of [{ year: 2020, model: "Kicks" }, { year: 2018, model: "Civic", make: "Honda" }]) {
      const d = await prepareSheet(db, q, { offline: true });
      expect(d.issues).toEqual([]);
      expect(d.checklist.length).toBeGreaterThan(3);
      const out = html(d);
      expect(out).toContain("No data for this make or model yet.");
      expect(out).toContain("General checklist");
      expect(out).toContain("Walk-away rules");
    }
  });
});

describe("5. Customer name never reaches the database, logs or exports", () => {
  const NAME = "Zebulon Quackenbush-Fictional";

  it("prints the name, saves the case, and the name is nowhere on disk or in logs", async () => {
    const logged: string[] = [];
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((m) => vi.spyOn(console, m).mockImplementation((...a: unknown[]) => { logged.push(a.map(String).join(" ")); }));

    const d = await prepareSheet(db, { year: 2005, model: "Frontier" }, { offline: true });
    const out = html(d, NAME);
    expect(out).toContain(NAME); // it does print

    // Even if a caller tries to pass the name along, the save copies only known fields.
    const saved = saveCaseFromSheet(db, { year: 2005, make: "Nissan", model: "Frontier", miles: 182000, isPractice: true, customerName: NAME, name: NAME } as never);
    const row = db.select().from(s.cases).all().find((c) => c.id === saved.id)!;
    expect(row.label).toMatch(/^Case \d{4}$/);
    expect(JSON.stringify(row)).not.toContain("Zebulon");

    sqlite.pragma("wal_checkpoint(TRUNCATE)");
    for (const f of fs.readdirSync(dir)) {
      expect(fs.readFileSync(path.join(dir, f)).includes(Buffer.from("Zebulon")), f).toBe(false);
    }
    expect(logged.join("\n")).not.toContain("Zebulon");
    spies.forEach((sp) => sp.mockRestore());
  });

  it("the print view never sends the name to the server", () => {
    const root = path.resolve(__dirname, "..");
    const actions = fs.readFileSync(path.join(root, "apps/web/app/appraisal/printout/actions.ts"), "utf8");
    expect(actions.replace(/\/\*[\s\S]*?\*\//g, "")).not.toMatch(/customer|\bname\b/i);
    const builder = fs.readFileSync(path.join(root, "apps/web/app/appraisal/printout/builder.tsx"), "utf8");
    const calls = [...builder.matchAll(/(buildSheet|saveCase)\(\{[\s\S]*?\}\)/g)].map((m) => m[0]);
    expect(calls).toHaveLength(2);
    for (const c of calls) expect(c).not.toContain("customerName");
  });
});

describe("6. A second make loads from its JSON file with no code change", () => {
  it("adds the make and prints its rows", async () => {
    const second = {
      schema_version: "1.0", make: "Testmake", built: "2026-12-12", notes: "Fictional make for tests.",
      sources: { T1: { title: "Fictional source", url: "https://example.com/testmake", retrieved: "2026-12-12" } },
      generations: [{ make: "Testmake", model: "Roadster", body: "car", generation: "R1", year_from: 2010, year_to: 2018, engines: [{ code: "T20", desc: "2.0L I4" }], transmissions: ["6MT"], trims: ["Base"], status: "unverified" }],
      issues: [{ id: "TES-001", models: ["Roadster"], year_from: 2012, year_to: 2016, powertrain: "All", component: "Soft top", issue: "Fictional leak.", symptoms: "Wet carpet.", check: "Look under the mats.", cost: "UNVERIFIED", severity: "AMBER", ref_type: "Known pattern", ref_id: "", sources: ["T1"], status: "unverified", notes: "" }],
      general_checklist: [{ section: "Test section", items: ["Test item"] }],
      walkaway_rules: ["Test walk-away"],
      market_snapshots: [],
    };
    const f2 = path.join(dir, "testmake_appraisal_db.json");
    fs.writeFileSync(f2, JSON.stringify(second));
    const rep = importAppraisalDb(db, f2);
    expect(rep.issues.loaded).toBe(1);
    const d = await prepareSheet(db, { make: "Testmake", model: "Roadster", year: 2014 }, { offline: true });
    expect(codes(d)).toEqual(["TES-001"]);
    expect(d.checklist[0].section).toBe("Test section");
    expect(d.walkaway).toEqual(["Test walk-away"]);
    // Nissan is untouched
    expect(codes(await prepareSheet(db, { year: 2005, model: "Frontier" }, { offline: true }))).toHaveLength(7);
  });
});

describe("7. vPIC offline", () => {
  it("still builds from the typed year and model", async () => {
    const vin = withCheckDigit("1N6AD07W05C477777");
    const d = await prepareSheet(db, { vin, year: 2005, model: "Frontier" }, { fetch: offline });
    expect(d.decode).toBeNull();
    expect(codes(d)[0]).toBe("NIS-001");
    expect(d.notes.join(" ")).toContain("did not answer");
    expect(d.recalls.from).toBe("none");
  });

  it("with only a VIN, falls back to position 10 for the year", async () => {
    const vin = withCheckDigit("1N6AD07W05C488888");
    const d = await prepareSheet(db, { vin, model: "Frontier" }, { fetch: offline });
    expect(d.year).toBe(2005);
    expect(d.issues.length).toBe(7);
  });
});

describe("NHTSA recalls by year, make and model", () => {
  it("loads live once, then serves from the 24 hour cache", async () => {
    const body = { Count: 1, Message: "Results returned successfully ", results: [{ Manufacturer: "Nissan North America, Inc.", NHTSACampaignNumber: "05V999000", parkIt: false, parkOutSide: false, overTheAirUpdate: false, ReportReceivedDate: "01/02/2005", Component: "FICTIONAL COMPONENT", Summary: "Fictional summary for a test.", Consequence: "Test.", Remedy: "Test.", ModelYear: "2006", Make: "NISSAN", Model: "PATHFINDER" }] };
    const { f, calls } = stubFetch({ recalls: () => body });
    const now = new Date("2026-12-12T20:00:00Z");
    const a = await prepareSheet(db, { year: 2006, model: "Pathfinder" }, { fetch: f, now });
    expect(a.recalls.from).toBe("live");
    expect(a.recalls.rows.map((r) => r.campaignNumber)).toEqual(["05V999000"]);
    const b = await prepareSheet(db, { year: 2006, model: "Pathfinder" }, { fetch: f, now: new Date("2026-12-13T08:00:00Z") });
    expect(b.recalls.from).toBe("cache");
    expect(calls.filter((c) => c.includes("recallsByVehicle"))).toHaveLength(1);
    expect(html(b)).toContain("05V999000");
  });
});

describe("Any make decodes (not just Nissan)", () => {
  const toyotaVpic = () => ({
    Count: 1, Message: "Results returned successfully",
    Results: [{ ModelYear: "2016", Make: "TOYOTA", Model: "Camry", Trim: "SE", Series: "", BodyClass: "Sedan/Saloon", DriveType: "FWD/Front-Wheel Drive", DisplacementL: "2.5", EngineCylinders: "4", EngineModel: "2AR-FE", TransmissionStyle: "Automatic", PlantCity: "GEORGETOWN", ErrorCode: "0", ErrorText: "0 - VIN decoded clean." }],
  });
  const CAMRY_VIN = withCheckDigit("4T1BF1FK0GU123456");

  it("decodes a Toyota, pulls its recalls and says the catalog is Nissan only", async () => {
    const recallCalls: string[] = [];
    const { f } = stubFetch({ vpic: toyotaVpic, recalls: () => { recallCalls.push("x"); return { Count: 0, results: [] }; } });
    const d = await prepareSheet(db, { vin: CAMRY_VIN }, { fetch: f });
    expect(d.make).toBe("Toyota");
    expect(d.model).toBe("Camry");
    expect(d.year).toBe(2016);
    expect(d.inCatalog).toBe(false);
    expect(d.issues).toEqual([]);
    expect(recallCalls).toHaveLength(1);
    expect(d.notes.join(" ")).toMatch(/Toyota is not in the issue catalog/);
    const out = html(d);
    expect(out).toContain("2016 Toyota Camry");
    expect(out).toContain("not in catalog yet");
    expect(out).toContain("General checklist");
  });

  it("uses a typed make when there is no VIN", async () => {
    const d = await prepareSheet(db, { year: 2019, make: "ford", model: "F-150" }, { offline: true });
    expect(d.make).toBe("Ford");
    expect(d.inCatalog).toBe(false);
  });

  it("still decodes when only the check digit is off, with a warning", async () => {
    const bad = CAMRY_VIN.slice(0, 8) + (CAMRY_VIN[8] === "1" ? "2" : "1") + CAMRY_VIN.slice(9);
    const { f } = stubFetch({ vpic: toyotaVpic, recalls: () => ({ Count: 0, results: [] }) });
    const d = await prepareSheet(db, { vin: bad }, { fetch: f });
    expect(d.vin).toBe(bad);
    expect(d.model).toBe("Camry");
    expect(d.notes.join(" ")).toMatch(/Decoded anyway/);
  });

  it("still refuses a VIN with I, O or Q", async () => {
    const d = await prepareSheet(db, { vin: "4T1BF1FK0GU12345O" }, { offline: true });
    expect(d.vin).toBeNull();
    expect(d.notes.join(" ")).toMatch(/VIN not used/);
  });
});
