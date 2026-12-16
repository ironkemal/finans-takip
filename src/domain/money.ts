export type Cents = number;
export const cents = (eur: number): Cents => Math.round(eur * 100);
export const euro = (c: Cents): number => c / 100;
export const floorEuro = (c: Cents): number => Math.floor(c / 100);
export const fmt = (c: Cents): string =>
  (c / 100).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
