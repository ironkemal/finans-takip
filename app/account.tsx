import { getRandomBytes } from 'expo-crypto';
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File } from 'expo-file-system';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { BackupError, decryptAccount, encryptAccount, MIN_PIN, type AccountData } from '../src/backup/backup';
import { todayIso } from '../src/domain/dates';
import { t } from '../src/i18n';
import { taxStore, useTaxInput } from '../src/state/useTaxInput';
import { Banner, Button, Field, Screen, Txt } from '../src/ui/kit';
import { space } from '../src/ui/theme';

/** Kişisel APK'ya sonradan eklenen hesap dosyası; herkese açık sürümde yoktur. */
const EMBEDDED = 'asset:///hesap.ftb';

/** Var olan hesaba gir (hesap dosyası + PIN) ya da mode=save ile hesabı şifreli dosyaya kaydet. */
export default function Account() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const saving = mode === 'save';
  const hasProfile = useTaxInput((s) => s.profile !== null);
  const [pin, setPin] = useState('');
  const [file, setFile] = useState<{ name: string; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const pinOk = pin.length >= MIN_PIN;

  useEffect(() => {
    if (saving) return;
    (async () => {
      try {
        const text = await new File(EMBEDDED).text();
        setFile((f) => f ?? { name: t('acc.embedded'), text });
      } catch { /* gömülü hesap yok: kullanıcı dosyasını seçer */ }
    })();
  }, [saving]);
  const embedded = file?.name === t('acc.embedded');

  const pick = async () => {
    setMessage(null);
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
      if (res.canceled) return;
      setFile({ name: res.assets[0].name, text: await new File(res.assets[0].uri).text() });
    } catch { setMessage(t('imp.error')); }
  };

  const apply = (d: AccountData) => { taxStore.getState().replaceAll(d); router.replace('/'); };

  const login = async () => {
    if (!file) return;
    setBusy(true);
    setMessage(null);
    try {
      const d = await decryptAccount(file.text, pin);
      if (!hasProfile) apply(d);
      else Alert.alert(t('acc.replaceTitle'), t('acc.replaceBody'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('acc.replace'), style: 'destructive', onPress: () => apply(d) },
      ]);
    } catch (e) {
      const pinWrong = e instanceof BackupError && e.reason === 'pin';
      setMessage(t(pinWrong ? 'acc.badPin' : 'acc.badFile'));
      if (pinWrong) setPin('');
    } finally { setBusy(false); }
  };

  const save = async () => {
    const s = taxStore.getState();
    if (!s.profile) return;
    setBusy(true);
    setMessage(null);
    try {
      const { profile, incomes, recurring, transactions, actuals, scenario, prefs } = s;
      const text = await encryptAccount({ profile, incomes, recurring, transactions, actuals, scenario, prefs }, pin, getRandomBytes);
      const dir = await Directory.pickDirectoryAsync();
      dir.createFile(`finans-hesap-${todayIso()}.ftb`, 'application/octet-stream').write(text);
      setMessage(t('acc.saved'));
    } catch { setMessage(t('acc.saveError')); } finally { setBusy(false); }
  };

  return (
    <Screen>
      <Txt variant="title">{t(saving ? 'acc.saveTitle' : 'acc.title')}</Txt>
      <Txt variant="muted">{t(saving ? 'acc.saveBody' : embedded ? 'acc.bodyEmbedded' : 'acc.body')}</Txt>
      <View style={{ gap: space.md }}>
        {saving || embedded ? null : <Button variant="ghost" title={file ? `✓ ${file.name}` : t('acc.pick')} onPress={pick} />}
        {saving || file ? (
          <Field label="PIN" value={pin} onChangeText={(x) => setPin(x.replace(/\D/g, '').slice(0, 12))} keyboardType="number-pad" autoFocus />
        ) : null}
        {message ? <Banner text={message} tone={message === t('acc.saved') ? 'info' : 'warn'} /> : null}
        <Button title={t(busy ? 'acc.busy' : saving ? 'acc.save' : 'acc.login')} onPress={saving ? save : login}
          disabled={busy || !pinOk || (!saving && !file)} />
        {embedded ? <Button variant="ghost" title={t('acc.pickOther')} onPress={pick} /> : null}
        <Button variant="ghost" title={t('common.back')} onPress={() => router.back()} />
      </View>
    </Screen>
  );
}
