import fs from 'fs';
import path from 'path';
import { decodeCsvBytes, parseGermanAmount, parseGermanDate, parseSparkasseCsv } from '../../src/domain/csv/sparkasse';

const csv = fs.readFileSync(path.join(__dirname, '../fixtures/sparkasse-camt.csv'), 'utf8');

test('yalnız giderler: 4 satır, gelir atlanır', () => {
  const r = parseSparkasseCsv(csv);
  expect(r.unknownHeaders).toBe(false);
  expect(r.rows).toHaveLength(4);
});

test('Klarna ödemesi işaretlenir', () => {
  const rows = parseSparkasseCsv(csv).rows;
  const k = rows.filter((x) => x.isKlarnaSettlement);
  expect(k).toHaveLength(1);
  expect(k[0].amountCents).toBe(10000);
  expect(k[0].date).toBe('2026-12-03');
});

test('tutar ve kategori', () => {
  const rows = parseSparkasseCsv(csv).rows;
  const rent = rows.find((x) => x.label.includes('Müller'))!;
  expect(rent.amountCents).toBe(123456);
  expect(rent.category).toBe('rent');
  expect(rows.find((x) => x.label === 'REWE')!.category).toBe('groceries');
  expect(rows.find((x) => x.label.includes('Telekom'))!.category).toBe('phone_internet');
});

test('hash benzersiz', () => {
  const rows = parseSparkasseCsv(csv).rows;
  expect(new Set(rows.map((r) => r.importHash)).size).toBe(rows.length);
});

test('tanınmayan başlık', () => {
  expect(parseSparkasseCsv('a;b\n1;2').unknownHeaders).toBe(true);
});

test('yardımcılar', () => {
  expect(parseGermanAmount('-1.234,56')).toBe(-123456);
  expect(parseGermanDate('03.12.26')).toBe('2026-12-03');
  expect(parseGermanDate('3.12')).toBeNull();
});

test('Latin-1 baytları doğru çözülür', () => {
  expect(decodeCsvBytes(Uint8Array.from([0x4d, 0xfc, 0x6c, 0x6c, 0x65, 0x72]))).toBe('Müller');
  expect(decodeCsvBytes(new Uint8Array(Buffer.from('Müller', 'utf8')))).toBe('Müller');
});
