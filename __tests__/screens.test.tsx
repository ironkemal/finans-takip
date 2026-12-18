/**
 * Duman testi: ana ekranlar gerçek store + bellek içi DB ile hatasız render olur ve kilit metinleri gösterir.
 */
import { render, screen } from '@testing-library/react-native';
import { createRepos } from '../src/db/repos';
import { memoryDb } from './helpers/memoryDb';
import { baseProfile } from './helpers/profile';

const mockRepos = createRepos(memoryDb());
jest.mock('../src/db/client', () => ({ getRepos: () => mockRepos }));
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn() },
  useLocalSearchParams: () => ({}),
}));
jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return { SafeAreaView: View, SafeAreaProvider: View };
});

import { taxStore } from '../src/state/useTaxInput';
import Home from '../app/(tabs)/index';
import Months from '../app/(tabs)/months';
import Plan from '../app/(tabs)/plan';
import Items from '../app/(tabs)/items';
import Tax from '../app/(tabs)/tax';
import Onboarding from '../app/onboarding/index';
import IncomeFormScreen from '../app/income-form';
import ExpenseForm from '../app/expense-form';
import Settings from '../app/settings';

beforeAll(() => {
  const s = taxStore.getState();
  s.saveProfile({
    ...baseProfile, healthInsurance: 'student', zusatzbeitragPct: 2.69, student: { enrolled: true, kind: 'erststudium' },
    partner: { birthYear: 1997, churchMember: false, healthInsurance: 'gkv', zusatzbeitragPct: 2.9,
      student: { enrolled: false, kind: 'none' }, marriageDate: '2027-01-08', sharedBudget: true },
  });
  s.upsertIncome({ id: 'w', kind: 'werkstudent', label: 'Werkstudent', startDate: '2026-01-01', hourlyRateCents: 1600, weeklyHours: 20 });
  s.upsertIncome({ id: 'p', kind: 'employment', label: 'Eşin maaşı', owner: 'partner', startDate: '2026-04-01',
    entry: { basis: 'net', period: 'monthly', amountCents: 240000 } });
  s.upsertRecurring({ id: 'r', label: 'Kira', amountCents: 90000, interval: 'monthly', startDate: '2026-01-01',
    category: 'rent', assignment: 'private', businessSharePct: 0, paidVia: 'sparkasse' });
  s.upsertScenario({ id: 'sc', label: 'Araba', type: 'expense', monthlyCents: 25000, start: '2027-01', active: true });
});

test('Bu Ay: birikim ve satırlar (sabit giderler başlığa dokununca açılır)', async () => {
  const { fireEvent } = require('@testing-library/react-native');
  await render(<Home />);
  expect(screen.getByText('Werkstudent')).toBeTruthy();
  expect(screen.queryByText('Kira')).toBeNull();
  await fireEvent.press(screen.getByText('Sabit giderler'));
  expect(screen.getByText('Öğrenci sağlık sigortası')).toBeTruthy();
  expect(screen.getByText('Kira')).toBeTruthy();
});

test('Ayarlar: tutarları gizle → tutarlar •••• görünür', async () => {
  const { fireEvent } = require('@testing-library/react-native');
  await render(<Home />);
  await fireEvent.press(screen.getByLabelText('Tutarları gizle'));
  expect(taxStore.getState().prefs.hideAmounts).toBe(true);
  expect(screen.getAllByText(/••••/).length).toBeGreaterThan(0);
  taxStore.getState().setPrefs({ hideAmounts: false });
});

test('Ayarlar: hedef ve limit ana ekranda ilerleme gösterir', async () => {
  taxStore.getState().setPrefs({ savingsGoalCents: 10, spendingLimitCents: 100000 });
  await render(<Home />);
  expect(screen.getAllByText(/Hedef|Limit/).length).toBeGreaterThan(0);
  taxStore.getState().setPrefs({ savingsGoalCents: undefined, spendingLimitCents: undefined });
});
test('Aylar', async () => { await render(<Months />); expect(screen.getAllByText(/toplamı/).length).toBeGreaterThan(0); });
test('Planla', async () => { await render(<Plan />); expect(screen.getByText('Araba')).toBeTruthy(); });
test('Kalemler', async () => { await render(<Items />); expect(screen.getByText('Eşin maaşı')).toBeTruthy(); });
test('Vergi', async () => { await render(<Tax />); expect(screen.getByText(/Senin beyanın/)).toBeTruthy(); });
test('Kurulum (düzenleme değil)', async () => { await render(<Onboarding />); expect(screen.getByText('Başla')).toBeTruthy(); });
test('Gelir formu: kimin geliri + saatlik seçeneği', async () => {
  await render(<IncomeFormScreen />);
  expect(screen.getByText('Partnerim')).toBeTruthy();
  expect(screen.getByText('Saatlik')).toBeTruthy();
});
test('Gider formu ve Ayarlar', async () => {
  await render(<ExpenseForm />);
  expect(screen.getByText('Partnerim')).toBeTruthy();
  await render(<Settings />);
});
test('Kalemler > Sabit: önerilen şablonlar listelenir', async () => {
  const { fireEvent } = require('@testing-library/react-native');
  await render(<Items />);
  await fireEvent.press(screen.getByText('Sabit'));
  await fireEvent.press(screen.getByText('Önerilen sabit giderler'));
  expect(screen.getByText('Rundfunkbeitrag (GEZ)')).toBeTruthy();
});

test('Planla: eşin maaşına zam dene → senaryo kaydı, sonra gerçek yap', async () => {
  const { fireEvent } = require('@testing-library/react-native');
  const { Alert } = require('react-native');
  await render(<Plan />);
  await fireEvent.press(screen.getByText('Yeni senaryo'));
  await fireEvent.press(screen.getAllByText('Partnerim')[0]);
  await fireEvent.press(screen.getByText('Eşin maaşı'));
  expect(screen.getByText(/Şu an:/)).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Yeni aylık brüt'), '4000');
  expect(screen.getByText(/itibarıyla net ≈/)).toBeTruthy();
  await fireEvent.press(screen.getByText('Ekle'));
  const sc = taxStore.getState().scenario.find((x) => x.op === 'change')!;
  expect(sc).toMatchObject({ refId: 'p', owner: 'partner', type: 'income', incomeChange: { entry: { basis: 'gross', amountCents: 400000 } } });

  // Gerçek yap: gelirin değişiklik listesine yazılır, senaryo silinir.
  const spy = jest.spyOn(Alert, 'alert').mockImplementation((...args: unknown[]) => {
    const buttons = args[2] as { text: string; onPress?: () => void }[] | undefined;
    buttons?.find((b) => b.text === 'Gerçek yap')?.onPress?.();
  });
  const idx = taxStore.getState().scenario.findIndex((x) => x.id === sc.id);
  await fireEvent.press(screen.getAllByText('Gerçek yap')[idx]);
  spy.mockRestore();
  const inc = taxStore.getState().incomes.find((i) => i.id === 'p')!;
  expect(inc.changes?.[0]).toMatchObject({ entry: { amountCents: 400000 } });
  expect(inc.changes?.[0].grossMonthlyCents).toBe(400000);
  expect(taxStore.getState().scenario.some((x) => x.id === sc.id)).toBe(false);
});

test('Gelir formu (düzenleme): maaş ayı seçeneği ve zam bölümü', async () => {
  const { IncomeForm } = require('../src/ui/IncomeForm');
  const inc = taxStore.getState().incomes.find((i) => i.id === 'w')!;
  await render(<IncomeForm initial={inc} profile={taxStore.getState().profile} onSave={() => {}} />);
  expect(screen.getByText('Sonraki ay (ör. 1’inde)')).toBeTruthy();
  expect(screen.getByText('Zam / değişiklik')).toBeTruthy();
});
