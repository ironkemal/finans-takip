import { randomBytes } from 'crypto';
import { decryptAccount, encryptAccount, type AccountData } from '../src/backup/backup';
import { createRepos } from '../src/db/repos';
import { createTaxStore } from '../src/state/useTaxInput';
import { memoryDb } from './helpers/memoryDb';
import { baseProfile } from './helpers/profile';

jest.mock('../src/db/client', () => ({ getRepos: () => { throw new Error('kullanılmaz'); } }));
const random = (n: number) => new Uint8Array(randomBytes(n));
const tx = (id: string, date: string) => ({ id, date, amountCents: 500, label: 'Çay ğüşı', category: 'groceries' as const, source: 'manual' as const,
  assignment: 'private' as const, businessSharePct: 0, isKlarnaSettlement: false });
const data: AccountData = {
  profile: { ...baseProfile, accountHolder: 'Max Mustermann' },
  incomes: [{ id: 'i', kind: 'other', label: 'Destek', startDate: '2026-01-01', entry: { basis: 'net', period: 'monthly', amountCents: 10000 } }],
  recurring: [], scenario: [], transactions: [tx('b', '2026-02-01'), tx('a', '2026-01-01')], actuals: [{ incomeId: 'i', month: '2026-01', netCents: 9000 }],
};

test('şifrele → doğru PIN ile aynısı; yanlış PIN ve yabancı dosya reddedilir; düz metin sızmaz', async () => {
  const text = await encryptAccount(data, '1234', random);
  expect(text).not.toMatch(/Mustermann|1234"/);
  expect(await decryptAccount(text, '1234')).toEqual(data);
  await expect(decryptAccount(text, '1235')).rejects.toMatchObject({ reason: 'pin' });
  await expect(decryptAccount('{"a":1}', '1234')).rejects.toMatchObject({ reason: 'format' });
  await expect(decryptAccount('merhaba', '1234')).rejects.toMatchObject({ reason: 'format' });
});

test('hesabı yükleme eski kayıtların yerine geçer; hatalı veri eskisini bozmaz', () => {
  const repos = createRepos(memoryDb());
  const s = createTaxStore(() => repos);
  s.getState().saveProfile(baseProfile);
  s.getState().addTransactions([tx('eski', '2025-01-01')]);
  s.getState().replaceAll(data);
  expect(s.getState().transactions).toEqual(data.transactions);
  expect(s.getState()).toMatchObject({ profile: data.profile, incomes: data.incomes, actuals: data.actuals });
  expect(() => s.getState().replaceAll({ ...data, transactions: [tx('x', '2026-01-01'), tx('x', '2026-01-02')] })).toThrow();
  expect(repos.listAllTransactions()).toHaveLength(2);
});
