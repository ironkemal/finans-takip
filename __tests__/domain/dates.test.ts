import { dateToIso, formatDateDe, isIsoDate } from '../../src/domain/dates';

test('ISO tarih doğrulama', () => {
  expect(isIsoDate('2026-02-28')).toBe(true);
  expect(isIsoDate('2026-02-30')).toBe(false);
  expect(isIsoDate('26-02-28')).toBe(false);
  expect(isIsoDate('')).toBe(false);
});

test('tarih biçimleri', () => {
  expect(formatDateDe('2026-12-16')).toBe('16.12.2026');
  expect(formatDateDe('x')).toBe('');
  expect(dateToIso(new Date(2026, 0, 5))).toBe('2026-01-05');
});
