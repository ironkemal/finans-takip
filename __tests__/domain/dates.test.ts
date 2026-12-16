import { isIsoDate } from '../../src/domain/dates';

test('ISO tarih doğrulama', () => {
  expect(isIsoDate('2026-02-28')).toBe(true);
  expect(isIsoDate('2026-02-30')).toBe(false);
  expect(isIsoDate('26-02-28')).toBe(false);
  expect(isIsoDate('')).toBe(false);
});
