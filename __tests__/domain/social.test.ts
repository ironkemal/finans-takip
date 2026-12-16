import { employeeSocial } from '../../src/domain/social';
import { P2026 } from '../../src/domain/params/2026';
import type { Profile } from '../../src/domain/types';

const profile: Profile = {
  taxYear: 2026, state: 'NW', maritalStatus: 'single', birthYear: 1996, churchMember: false,
  children: [], healthInsurance: 'gkv', zusatzbeitragPct: 2.9,
  student: { enrolled: false, kind: 'none' }, homeofficeDays: 0, commuteKm: 0, commuteDays: 0,
};

test('50.000 € brüt çalışan', () => {
  const r = employeeSocial(50000, 'employment', profile, P2026);
  expect(r).toEqual({ kv: 4375, pv: 1200, rv: 4650, av: 650, total: 10875 });
});
test('Werkstudent yalnız RV', () => {
  const r = employeeSocial(15000, 'werkstudent', profile, P2026);
  expect(r.total).toBe(1395);
  expect(r.kv + r.pv + r.av).toBe(0);
});
test('Minijob 0', () => expect(employeeSocial(6000, 'minijob', profile, P2026).total).toBe(0));
test('BBG üstünde KV tabanı sınırlanır', () => {
  expect(employeeSocial(100000, 'employment', profile, P2026).kv).toBeCloseTo(6103.13, 1);
});
test('PKV: KV/PV hesaplanmaz', () => {
  const r = employeeSocial(50000, 'employment', { ...profile, healthInsurance: 'pkv' }, P2026);
  expect(r.kv + r.pv).toBe(0);
});
