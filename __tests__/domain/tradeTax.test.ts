import { tradeTax } from '../../src/domain/tradeTax';
import { P2026 } from '../../src/domain/params/2026';

test('kâr 60.000, Hebesatz 400', () => {
  // base 35.500 → Messbetrag 1.242,5 → 1.242 (aşağı) → GewSt 4.968, §35 tam mahsup
  expect(tradeTax(60000, 400, P2026)).toEqual({ gewSt: 4968, messbetrag: 1242, anrechnung: 4968 });
});
test('Freibetrag altında 0', () => {
  expect(tradeTax(20000, 400, P2026)).toEqual({ gewSt: 0, messbetrag: 0, anrechnung: 0 });
});
