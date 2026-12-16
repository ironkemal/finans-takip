import { employeeSocial, employeeSocialMonthly, midijobEmployeeBase } from '../../src/domain/social';
import { P2026 } from '../../src/domain/params/2026';
import { personOf } from '../../src/domain/person';
import { baseProfile as profile } from '../helpers/profile';

const me = personOf(profile);
const o = { year: 2026 };

test('50.000 € brüt çalışan (çocuksuz, 30 yaş)', () => {
  const r = employeeSocial(50000, 'employment', me, P2026, o);
  const exp = { kv: 4375, pv: 1200, rv: 4650, av: 650, total: 10875 };
  for (const k of Object.keys(exp) as (keyof typeof exp)[]) expect(Math.abs(r[k] - exp[k])).toBeLessThan(0.1);
});

test('Übergangsbereich tabanı (DRV 2026): 750 € → 210,45 €; çalışan RV 19,57 €', () => {
  expect(midijobEmployeeBase(750, P2026)).toBeCloseTo(210.45, 2);
  const r = employeeSocialMonthly(750, 'werkstudent', me, P2026, o);
  expect(r.rv).toBeCloseTo(19.57, 2);
  expect(r.kv + r.pv + r.av).toBe(0);
});

test('Werkstudent 2.000 € üstü: tam %9,3', () => {
  expect(employeeSocialMonthly(2500, 'werkstudent', me, P2026, o).rv).toBeCloseTo(232.5, 2);
});

test('Werkstudent 2.000 € tam sınırda indirgenmiş taban = brüt', () => {
  expect(midijobEmployeeBase(2000, P2026)).toBeCloseTo(2000, 6);
});

test('Minijob: RV %3,6; muafiyette 0', () => {
  expect(employeeSocialMonthly(500, 'minijob', me, P2026, o).total).toBe(18);
  expect(employeeSocialMonthly(500, 'minijob', me, P2026, { ...o, minijobRvExempt: true }).total).toBe(0);
});

test('BBG üstünde KV tabanı sınırlanır', () => {
  expect(employeeSocial(100000, 'employment', me, P2026, o).kv).toBeCloseTo(6103.1, 0);
});

test('PKV: KV/PV maaştan kesilmez', () => {
  const r = employeeSocial(50000, 'employment', personOf({ ...profile, healthInsurance: 'pkv' }), P2026, o);
  expect(r.kv + r.pv).toBe(0);
});

test('23 yaş altı çocuksuz: PV ek ücreti yok', () => {
  const young = personOf({ ...profile, birthYear: 2005 });
  expect(employeeSocialMonthly(3000, 'employment', young, P2026, o).pv).toBeCloseTo(54, 2);
});
