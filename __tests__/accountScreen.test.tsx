/** İlk açılış: "Var olan hesaba gir" → dosya → PIN → hesap yüklenir. */
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { randomBytes } from 'crypto';
import { encryptAccount } from '../src/backup/backup';
import { createRepos } from '../src/db/repos';
import { memoryDb } from './helpers/memoryDb';
import { baseProfile } from './helpers/profile';

const mockRepos = createRepos(memoryDb());
const mockFile = { text: '', embedded: null as string | null };
const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn() };
jest.mock('../src/db/client', () => ({ getRepos: () => mockRepos }));
jest.mock('expo-router', () => ({ get router() { return mockRouter; }, useLocalSearchParams: () => ({}) }));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: async () => ({ canceled: false, assets: [{ uri: 'x', name: 'hesap.ftb' }] }) }));
jest.mock('expo-file-system', () => ({ Directory: {}, File: class {
  uri: string;
  constructor(uri: string) { this.uri = uri; }
  text = async () => {
    if (!this.uri.startsWith('asset://')) return mockFile.text;
    if (mockFile.embedded === null) throw new Error('yok');
    return mockFile.embedded;
  };
} }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return { SafeAreaView: View };
});
import Account from '../app/account';
import Onboarding from '../app/onboarding/index';
import { taxStore } from '../src/state/useTaxInput';

test('karşılama ekranından giriş; yanlış PIN uyarır, doğrusu hesabı açar', async () => {
  mockFile.text = await encryptAccount({ profile: { ...baseProfile, birthYear: 2001 }, incomes: [], recurring: [], transactions: [], actuals: [], scenario: [] },
    '4321', (n) => new Uint8Array(randomBytes(n)));
  const v = await render(<Onboarding />);
  await fireEvent.press(screen.getByText('Var olan hesaba gir'));
  expect(mockRouter.push).toHaveBeenCalledWith('/account');
  await v.unmount();

  await render(<Account />);
  await fireEvent.press(screen.getByText('Hesap dosyasını seç'));
  await waitFor(() => screen.getByLabelText('PIN'));
  await fireEvent.changeText(screen.getByLabelText('PIN'), '0000');
  await fireEvent.press(screen.getByText('Giriş yap'));
  await waitFor(() => screen.getByText(/PIN yanlış/));
  expect(taxStore.getState().profile).toBeNull();
  await fireEvent.changeText(screen.getByLabelText('PIN'), '4321');
  await fireEvent.press(screen.getByText('Giriş yap'));
  await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith('/'));
  expect(taxStore.getState().profile?.birthYear).toBe(2001);
});

test('gömülü hesap varsa dosya sorulmaz, yalnız PIN istenir', async () => {
  mockRouter.replace.mockClear();
  mockFile.embedded = await encryptAccount({ profile: { ...baseProfile, birthYear: 1999 }, incomes: [], recurring: [], transactions: [], actuals: [], scenario: [] },
    '8765', (n) => new Uint8Array(randomBytes(n)));
  taxStore.setState({ profile: null });
  await render(<Account />);
  await waitFor(() => screen.getByLabelText('PIN'));
  expect(screen.queryByText('Hesap dosyasını seç')).toBeNull();
  await fireEvent.changeText(screen.getByLabelText('PIN'), '8765');
  await fireEvent.press(screen.getByText('Giriş yap'));
  await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith('/'));
  expect(taxStore.getState().profile?.birthYear).toBe(1999);
});
