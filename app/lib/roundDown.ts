/** 1234 -> "1,200+", 87 -> "80+", 7 -> "7". Rounds DOWN so the claim is always true. */
export function roundDown(n: number): string {
  if (n < 10) return String(n);
  const step = n >= 10000 ? 1000 : n >= 1000 ? 100 : 10;
  return `${(Math.floor(n / step) * step).toLocaleString("en-US")}+`;
}
