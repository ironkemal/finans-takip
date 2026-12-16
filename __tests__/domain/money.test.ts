import {
  euro, cents, floorEuro, fmt, fmtRound, formatAmountInput, parseAmountInput, centsToInput,
} from '../../src/domain/money';
import { t } from '../../src/i18n';

test('cent dönüşümleri', () => {
  expect(cents(12.34)).toBe(1234);
  expect(euro(1234)).toBe(12.34);
  expect(floorEuro(123456)).toBe(1234);
});

test('t() yer tutucuyu doldurur', () => {
  expect(t('hello', { name: 'Kemal' })).toBe('Merhaba Kemal');
});

test('fmt: binlik nokta, ondalık virgül', () => {
  expect(fmt(123456)).toBe('1.234,56 €');
  expect(fmt(100000000)).toBe('1.000.000,00 €');
  expect(fmt(5)).toBe('0,05 €');
  expect(fmt(-250000)).toBe('-2.500,00 €');
  expect(fmt(123456, false)).toBe('1.234,56');
  expect(fmtRound(123456)).toBe('1.235 €');
});

test('anlık biçimlendirme', () => {
  expect(formatAmountInput('1')).toBe('1');
  expect(formatAmountInput('1000')).toBe('1.000');
  expect(formatAmountInput('1.0005')).toBe('10.005');
  expect(formatAmountInput('1.234,5')).toBe('1.234,5');
  expect(formatAmountInput('1234,567')).toBe('1.234,56');
  expect(formatAmountInput('1.234.')).toBe('1.234,'); // sonda yazılan nokta = ondalık
  expect(formatAmountInput('0012')).toBe('12');
  expect(formatAmountInput(',5')).toBe('0,5');
  expect(formatAmountInput('abc')).toBe('');
});

test('ayrıştırma ve geri yazma', () => {
  expect(parseAmountInput('1.234,56')).toBe(123456);
  expect(parseAmountInput('2.500')).toBe(250000);
  expect(parseAmountInput('')).toBeUndefined();
  expect(parseAmountInput('1.234,')).toBe(123400);
  expect(centsToInput(123456)).toBe('1.234,56');
  expect(centsToInput(250000)).toBe('2.500');
  expect(centsToInput(1250)).toBe('12,5');
  expect(centsToInput(undefined)).toBe('');
});
