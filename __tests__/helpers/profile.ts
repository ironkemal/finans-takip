import type { Profile } from '../../src/domain/types';

export const baseProfile: Profile = {
  taxYear: 2026, state: 'NW', maritalStatus: 'single', birthYear: 1996, churchMember: false,
  children: [], healthInsurance: 'gkv', zusatzbeitragPct: 2.9,
  student: { enrolled: false, kind: 'none' }, homeofficeDays: 0, commuteKm: 0, commuteDays: 0,
};
