import { soli, churchTax } from '../../src/domain/surcharges';
import { P2026 } from '../../src/domain/params/2026';

test('Soli Freigrenze altında 0', () => expect(soli(20000, P2026, false)).toBe(0));
test('Soli Milderungszone', () => expect(soli(30000, P2026, false)).toBe(1148));
test('Soli tam oran', () => expect(soli(60000, P2026, false)).toBe(3300));
test('Splitting Freigrenze ×2', () => expect(soli(30000, P2026, true)).toBe(0));
test('KiSt BY %8, NW %9', () => {
  expect(churchTax(1000, 'BY', P2026)).toBe(80);
  expect(churchTax(1000, 'NW', P2026)).toBe(90);
});
