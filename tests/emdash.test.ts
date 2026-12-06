import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { EM_DASH, lintCopy } from "../packages/core/src/copylint";

const root = path.resolve(__dirname, "..");
const SCAN = ["apps/web/app", "apps/web/components", "packages/db/seed", "packages/feeds/src", "packages/core/src"];
const EXT = /\.(tsx?|csv|md|css)$/;

function walk(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : EXT.test(e.name) ? [p] : [];
  });
}

describe("No em dashes in UI copy, templates or seed data", () => {
  it("finds none", () => {
    const hits = SCAN.flatMap((d) => walk(path.join(root, d)))
      .filter((f) => !f.endsWith("copylint.ts"))
      .filter((f) => fs.readFileSync(f, "utf8").includes(EM_DASH))
      .map((f) => path.relative(root, f));
    expect(hits).toEqual([]);
  });

  it("lint rejects an em dash and a pressure word", () => {
    expect(lintCopy(`Great car ${EM_DASH} call me`).map((h) => h.rule)).toContain("no_em_dash");
    expect(lintCopy("Offer good today only", { pressureWords: ["today only"] }).map((h) => h.rule)).toContain("pressure_word");
  });
});
