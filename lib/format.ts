export const kes = (amount: number) => `KSh ${amount.toLocaleString("en-KE")}`;

/** Accepts 0712..., 0112..., 254..., +254..., or a full international number. Returns +E.164 or null. */
export function normalisePhone(input: string): string | null {
  const s = input.replace(/[\s()-]/g, "");
  const kenyan = s.match(/^(?:\+?254|0)([17]\d{8})$/);
  if (kenyan) return `+254${kenyan[1]}`;
  if (/^\+254/.test(s)) return null;
  return /^\+[1-9]\d{7,14}$/.test(s) ? s : null;
}
