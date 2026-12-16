/** "YYYY-MM" yardımcıları. */
export const ym = (year: number, month: number) => `${year}-${String(month).padStart(2, '0')}`;
export const ymYear = (s: string) => Number(s.slice(0, 4));
export const ymMonth = (s: string) => Number(s.slice(5, 7));
export function addMonths(s: string, n: number): string {
  const idx = ymYear(s) * 12 + (ymMonth(s) - 1) + n;
  return ym(Math.floor(idx / 12), (idx % 12) + 1);
}
/** Kaynak/gider bu ayda aktif mi? (başlangıç/bitiş tarihleri ay hassasiyetinde, dahil) */
export function activeInMonth(start: string | undefined, end: string | undefined, month: string): boolean {
  if (start && start.slice(0, 7) > month) return false;
  if (end && end.slice(0, 7) < month) return false;
  return true;
}
export const monthsOfYear = (year: number) => Array.from({ length: 12 }, (_, i) => ym(year, i + 1));
