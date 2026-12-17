import { ctxFor, estimateNetMonthly, grossForNet } from '../../src/domain/netGross';
import { P2026 } from '../../src/domain/params/2026';
import { baseProfile } from '../helpers/profile';

const student = { ...baseProfile, birthYear: 2003, healthInsurance: 'student' as const, student: { enrolled: true, kind: 'erststudium' as const } };
const c = ctxFor(student, P2026, '2026-09', { kind: 'werkstudent' });

// Elle: RV = 2000/1397 × (1400−603) × 9,3 % = 106,11; zvE = 16.800 − 1.266 − 16.800 × 9,3 % → 13.971; ESt 251 → 20,91/ay
test('Werkstudent bordrosu: RV indirgenmiş tabandan, Vorsorgepauschale tam brütten', () => {
  expect(estimateNetMonthly(1400, 'werkstudent', c)).toMatchObject({ rv: 106.11, tax: 20.91, net: 1272.98, kv: 0, av: 0 });
  expect(grossForNet(1272.98, 'werkstudent', c)).toBeCloseTo(1400, 1);
});
test('Grundfreibetrag altında Lohnsteuer yok', () => expect(estimateNetMonthly(1000, 'werkstudent', c).tax).toBe(0));

// Elle: RV 9,3 % = 279; KV (14,6+2,9)/2 % = 262,50; PV (1,8+0,6) % = 72; AV 1,3 % = 39 → 652,50.
// zvE = 36.000 − 1.266 − 36.000 × (9,3 + 8,45 + 2,4) % = 27.480; ESt 3.517 → 293,08/ay
test('Tam zamanlı bordro (I, çocuksuz 23+): indirimli KV oranıyla Lohnsteuer', () => {
  const e = estimateNetMonthly(3000, 'employment', ctxFor(baseProfile, P2026, '2026-09', { kind: 'employment' }));
  expect(e).toMatchObject({ rv: 279, kv: 262.5, pv: 72, av: 39 });
  expect(e.tax).toBe(293.08);
});
