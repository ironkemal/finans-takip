/** Döküm aktarımı uçtan uca: ekran → gerçek store + bellek içi DB → aylık bütçe. */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { createRepos } from '../src/db/repos';
import { sampleRows } from './helpers/bankCsv';
import { memoryDb } from './helpers/memoryDb';
import { baseProfile } from './helpers/profile';

const mockRepos = createRepos(memoryDb());
jest.mock('../src/db/client', () => ({ getRepos: () => mockRepos }));
jest.mock('expo-router', () => ({ router: { back: jest.fn() }, useLocalSearchParams: () => ({}) }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return { SafeAreaView: View };
});

import { ImportReview } from '../app/import-csv';
import { monthBudget } from '../src/domain/budget';
import { taxStore } from '../src/state/useTaxInput';

const budget = (m: string) => {
  const s = taxStore.getState();
  return monthBudget({ profile: s.profile!, incomes: s.incomes, recurring: s.recurring, transactions: s.transactions, actuals: s.actuals }, m);
};
const run = async () => {
  const done = jest.fn();
  const v = await render(<ImportReview rows={sampleRows()} onDone={done} />);
  await fireEvent.press(screen.getByText('Seçilenleri uygulamaya al'));
  await v.unmount();
  return done.mock.calls[0][0] as string;
};

test('aktarım: gelir, sabit gider, sigorta; ikinci aktarım hiçbir şeyi iki kez eklemez', async () => {
  taxStore.getState().saveProfile({ ...baseProfile, student: { enrolled: true, kind: 'erststudium' } });
  expect(await run()).toMatch(/^2 gelir, 4 sabit gider/);
  expect(taxStore.getState().profile).toMatchObject({ healthInsurance: 'student', insuranceMonthlyCents: 16000, insuranceSince: '2026-08' });

  const jul = budget('2026-07'), oct = budget('2026-10');
  expect(jul.income).toBe(64000);
  expect(jul.fixed).toBe(78000 + 12000 + 640 + 420);
  expect(oct.income).toBe(125000);
  expect(oct.fixed).toBe(78000 + 12000 + 640 + 420 + 16000);
  expect(budget('2026-12').variable).toBe(30400); // yalnız Klarna; BARMER çekimleri sigorta satırında

  expect(await run()).toMatch(/^0 gelir, 0 sabit gider, 0 harcama/);
  expect(taxStore.getState().incomes).toHaveLength(2);
  expect(budget('2026-10')).toEqual(oct);
});

test('elle düzeltilen harcama yeniden aktarımda korunur; eski bağsız satır bağlanır', async () => {
  const s = taxStore.getState();
  const cash = s.transactions.find((x) => x.category === 'cash')!;
  s.updateTransaction({ ...cash, category: 'groceries', edited: true });
  const rent = s.transactions.find((x) => x.label === 'Erika Beispiel')!;
  s.updateTransaction({ ...rent, matchedRecurringId: undefined });
  await run();
  const after = taxStore.getState().transactions;
  expect(after.find((x) => x.id === cash.id)!.category).toBe('groceries');
  expect(after.find((x) => x.id === rent.id)!.matchedRecurringId).toBeTruthy();
});
