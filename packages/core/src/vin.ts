/** VIN check digit (position 9), North American 17-character VINs. Pure, offline. */
const TRANSLIT: Record<string, number> = {
  A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8,
  J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9,
  S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9,
};
const WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];

export type VinCheck = { ok: true } | { ok: false; reason: string; checkDigitOnly?: boolean };

export function checkVin(raw: string): VinCheck {
  const vin = raw.trim().toUpperCase();
  if (vin.length !== 17) return { ok: false, reason: `VIN has ${vin.length} characters, needs 17.` };
  if (/[IOQ]/.test(vin)) return { ok: false, reason: "VINs never use the letters I, O or Q. Check for a 1 or 0." };
  if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) return { ok: false, reason: "VIN has a character that is not a letter or number." };
  let sum = 0;
  for (let i = 0; i < 17; i++) {
    const c = vin[i];
    const v = /\d/.test(c) ? Number(c) : TRANSLIT[c];
    sum += v * WEIGHTS[i];
  }
  const rem = sum % 11;
  const expected = rem === 10 ? "X" : String(rem);
  if (vin[8] !== expected) return { ok: false, reason: `Check digit is ${vin[8]} but should be ${expected}. One character is probably mistyped.`, checkDigitOnly: true };
  return { ok: true };
}

const MAKE_ACRONYMS = new Set(["BMW", "GMC", "MINI", "RAM", "AMC", "SRT", "VW"]);
/** vPIC answers makes in capitals ("TOYOTA", "MERCEDES-BENZ"). Shows them the normal way. */
export function displayMake(make: string): string {
  return make.trim().split(/(\s+|-)/)
    .map((w) => (/^[\s-]*$/.test(w) ? w : MAKE_ACRONYMS.has(w.toUpperCase()) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))
    .join("");
}
