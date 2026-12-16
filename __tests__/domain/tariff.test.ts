import { incomeTax, marginalRate } from '../../src/domain/tariff';
import { P2026 } from '../../src/domain/params/2026';

test.each([
  [12348, 0], [15000, 435], [17799, 1034], [20000, 1570],
  [50000, 10548], [69878, 18213], [100000, 30864], [300000, 115529],
])('2026 tarife zvE %i → %i', (zvE, est) => {
  expect(incomeTax(zvE, P2026, false)).toBe(est);
});

test('Splitting 80.000 → 14.418', () => expect(incomeTax(80000, P2026, true)).toBe(14418));
test('negatif zvE → 0', () => expect(incomeTax(-5, P2026, false)).toBe(0));
test('marjinal oran 50.000 € civarında ~%42 değil, tarife içi', () => {
  const m = marginalRate(50000, P2026, false);
  expect(m).toBeGreaterThan(0.3);
  expect(m).toBeLessThan(0.42);
});
