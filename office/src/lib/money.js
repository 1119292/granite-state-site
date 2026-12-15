export const DEPOSIT_CENTS = 15000;
export const BALANCE_CENTS = 15000;
export const GOAL_CENTS = 200000;
export const GOAL_LABEL = "Dec 28, 2026";

export function dollars(cents) {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}$${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

export function parseDollars(input) {
  const text = String(input ?? "").trim().replace(/[$,\s]/g, "");
  if (!/^-?\d+(\.\d{1,2})?$/.test(text)) return null;
  const negative = text.startsWith("-");
  const [whole, frac = ""] = text.replace("-", "").split(".");
  const cents = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  if (!Number.isSafeInteger(cents) || cents === 0 || cents > 100000000) return null;
  return negative ? -cents : cents;
}

export function intId(value) {
  if (!/^\d+$/.test(String(value ?? ""))) return null;
  const n = Number(value);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export function checked(form, name) {
  return form.getAll(name).includes("1");
}

export function flag(value) {
  return value === true || value === "t" || value === "true" || value === 1;
}
