import * as DocumentPicker from 'expo-document-picker';
import { Directory, File } from 'expo-file-system';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { packAccount, unpackAccount, type AccountData } from '../src/backup/backup';
import { todayIso } from '../src/domain/dates';
import { t } from '../src/i18n';
import { taxStore, useTaxInput } from '../src/state/useTaxInput';
import { Banner, Button, Screen, Txt } from '../src/ui/kit';
import { space } from '../src/ui/theme';

/** Var olan hesaba gir (hesap dosyasını seç, hemen açılır) ya da mode=save ile hesabı dosyaya kaydet. */
export default function Account() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const saving = mode === 'save';
  const hasProfile = useTaxInput((s) => s.profile !== null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const apply = (d: AccountData) => {
    try { taxStore.getState().replaceAll(d); router.replace('/'); } catch { setMessage(t('acc.badFile')); }
  };

  const login = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
      if (res.canceled) return;
      const d = unpackAccount(await new File(res.assets[0].uri).text());
      if (!hasProfile) apply(d);
      else Alert.alert(t('acc.replaceTitle'), t('acc.replaceBody'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('acc.replace'), style: 'destructive', onPress: () => apply(d) },
      ]);
    } catch { setMessage(t('acc.badFile')); } finally { setBusy(false); }
  };

  const save = async () => {
    const s = taxStore.getState();
    if (!s.profile) return;
    setBusy(true);
    setMessage(null);
    try {
      const { profile, incomes, recurring, transactions, actuals, scenario } = s;
      const dir = await Directory.pickDirectoryAsync();
      dir.createFile(`finans-hesap-${todayIso()}.ftb`, 'application/octet-stream')
        .write(packAccount({ profile, incomes, recurring, transactions, actuals, scenario }));
      setMessage(t('acc.saved'));
    } catch { setMessage(t('acc.saveError')); } finally { setBusy(false); }
  };

  return (
    <Screen>
      <Txt variant="title">{t(saving ? 'acc.saveTitle' : 'acc.title')}</Txt>
      <Txt variant="muted">{t(saving ? 'acc.saveBody' : 'acc.body')}</Txt>
      <View style={{ gap: space.md }}>
        {message ? <Banner text={message} tone={message === t('acc.saved') ? 'info' : 'warn'} /> : null}
        <Button title={t(busy ? 'acc.busy' : saving ? 'acc.save' : 'acc.pick')} onPress={saving ? save : login} disabled={busy} />
        <Button variant="ghost" title={t('common.back')} onPress={() => router.back()} />
      </View>
    </Screen>
  );
}
