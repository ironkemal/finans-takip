import { createRepos } from '../src/db/repos';
import { createTaxStore } from '../src/state/useTaxInput';
import { memoryDb } from './helpers/memoryDb';
import type { Profile } from '../src/domain/types';

const profile: Profile = {
  taxYear: 2026, state: 'NW', maritalStatus: 'single', birthYear: 1996, churchMember: false,
  children: [], healthInsurance: 'gkv', zusatzbeitragPct: 2.9,
  student: { enrolled: false, kind: 'none' }, homeofficeDays: 0, commuteKm: 0, commuteDays: 0,
};

test('profil yokken sonuç null; kayıt sonrası vergi yeniden hesaplanır', () => {
  const repos = createRepos(memoryDb());
  const s = createTaxStore(() => repos);
  s.getState().load();
  expect(s.getState().result).toBeNull();
  s.getState().saveProfile(profile);
  s.getState().upsertIncome({ id: 'j', kind: 'employment', label: 'Maaş', grossYearlyCents: 5000000, startDate: '2026-01-01' });
  expect(s.getState().result!.zvE).toBe(38684);
  s.getState().upsertRecurring({ id: 'ai', label: 'AI', amountCents: 4000, interval: 'monthly', startDate: '2026-01-01',
    category: 'software_ai', assignment: 'business', businessSharePct: 100, paidVia: 'klarna' });
  expect(s.getState().result!.verlustausgleich).toBe(480);
});

test('veri kapatıp açınca kalır (yeni store aynı depodan okur)', () => {
  const repos = createRepos(memoryDb());
  createTaxStore(() => repos).getState().saveProfile(profile);
  const again = createTaxStore(() => repos);
  again.getState().load();
  expect(again.getState().profile!.state).toBe('NW');
});
