import { euro, cents, floorEuro } from '../../src/domain/money';
import { t } from '../../src/i18n';

test('cent dönüşümleri', () => {
  expect(cents(12.34)).toBe(1234);
  expect(euro(1234)).toBe(12.34);
  expect(floorEuro(123456)).toBe(1234);
});

test('t() yer tutucuyu doldurur', () => {
  expect(t('hello', { name: 'Kemal' })).toBe('Merhaba Kemal');
});
