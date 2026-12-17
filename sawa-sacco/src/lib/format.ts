export function kes(n: number): string {
  const rounded = Math.round(n);
  return "KSh " + rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

export function digitsOnly(value: string): number {
  const n = parseInt(value.replace(/[^\d]/g, ""), 10);
  return Number.isFinite(n) ? n : 0;
}

/** Monthly instalment for a reducing-balance loan. */
export function monthlyInstalment(principal: number, monthlyRate: number, months: number): number {
  if (principal <= 0 || months <= 0) return 0;
  if (monthlyRate === 0) return principal / months;
  return (principal * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -months));
}
