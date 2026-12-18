import { describe, it, expect } from "vitest";
import { checkVin, formatCents, defaultSettings, settingsSchema } from "../packages/core/src";

describe("VIN check digit", () => {
  it("accepts a valid VIN", () => expect(checkVin("1M8GDM9AXKP042788").ok).toBe(true));
  it("rejects a wrong check digit", () => expect(checkVin("1M8GDM9A1KP042788").ok).toBe(false));
  it("rejects I, O, Q", () => expect(checkVin("1M8GDM9AXKP04278O").ok).toBe(false));
  it("rejects wrong length", () => expect(checkVin("1M8GDM9AX").ok).toBe(false));
});

describe("money and settings", () => {
  it("formats cents", () => expect(formatCents(405_000)).toBe("$4,050"));
  it("default settings parse and use real records (store approved AI use)", () => {
    const s = defaultSettings();
    expect(settingsSchema.parse(s)).toEqual(s);
    expect(s.general.practiceMode).toBe(false);
    expect(s.general.storeAiApproved).toBe(true);
    expect(s.pay.frontMinCents.value).toBe(30_000);
  });
});

import { displayMake } from "../packages/core/src/vin";
describe("displayMake", () => {
  it("writes vPIC capitals the normal way", () => {
    expect(displayMake("TOYOTA")).toBe("Toyota");
    expect(displayMake("MERCEDES-BENZ")).toBe("Mercedes-Benz");
    expect(displayMake("LAND ROVER")).toBe("Land Rover");
    expect(displayMake("BMW")).toBe("BMW");
    expect(displayMake("gmc")).toBe("GMC");
  });
});
