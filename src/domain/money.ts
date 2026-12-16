export type Cents = number;
export const cents = (eur: number): Cents => Math.round(eur * 100);
export const euro = (c: Cents): number => c / 100;
export const floorEuro = (c: Cents): number => Math.floor(c / 100);

/** "1234567" → "1.234.567" */
export function groupThousands(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Cent → "1.234,56 €" (Intl'e bağlı değil; her cihazda aynı). */
export function fmt(c: Cents, withSymbol = true): string {
  const neg = c < 0;
  const abs = Math.abs(Math.round(c));
  const body = `${groupThousands(String(Math.floor(abs / 100)))},${String(abs % 100).padStart(2, '0')}`;
  return `${neg ? '-' : ''}${body}${withSymbol ? ' €' : ''}`;
}

/** Tam euro gösterimi: "1.235 €" */
export const fmtRound = (c: Cents): string => `${c < 0 ? '-' : ''}${groupThousands(String(Math.round(Math.abs(c) / 100)))} €`;

/**
 * Kullanıcının yazdığı metni anlık biçimlendirir: binlik nokta, ondalık virgül (en çok 2 hane).
 * Sonda yazılan "." ondalık ayırıcı sayılır (bazı klavyelerde virgül yok).
 */
export function formatAmountInput(raw: string, maxDecimals = 2): string {
  let s = raw.replace(/[^\d.,]/g, '');
  if (s.endsWith('.') && !s.includes(',')) s = `${s.slice(0, -1)},`;
  s = s.replace(/\./g, '');
  const [intPart, ...rest] = s.split(',');
  const ip = groupThousands(intPart.replace(/^0+(?=\d)/, ''));
  if (rest.length === 0) return ip;
  return `${ip || '0'},${rest.join('').slice(0, maxDecimals)}`;
}

/** Biçimlendirilmiş metin → cent; boş/geçersiz → undefined. */
export function parseAmountInput(s: string): Cents | undefined {
  const t = s.trim().replace(/\./g, '').replace(',', '.');
  if (t === '' || t === '.') return undefined;
  const n = Number(t);
  return Number.isFinite(n) ? Math.round(n * 100) : undefined;
}

/** Cent → alana yazılacak metin ("1.234" ya da "1.234,5"). */
export function centsToInput(c: Cents | undefined): string {
  if (c === undefined) return '';
  const whole = Math.floor(Math.abs(c) / 100);
  const frac = Math.abs(c) % 100;
  const base = groupThousands(String(whole));
  const f = frac === 0 ? '' : `,${String(frac).padStart(2, '0').replace(/0$/, '')}`;
  return `${c < 0 ? '-' : ''}${base}${f}`;
}
