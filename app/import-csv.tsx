import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { decodeCsvBytes, parseSparkasseCsv } from '../src/domain/csv/sparkasse';
import { matchRecurring } from '../src/domain/matching';
import type { Transaction } from '../src/domain/types';
import { t } from '../src/i18n';
import { useTaxInput } from '../src/state/useTaxInput';
import { Banner, Button, Screen, Txt } from '../src/ui/kit';
import { space } from '../src/ui/theme';

export default function ImportCsv() {
  const recurring = useTaxInput((s) => s.recurring);
  const add = useTaxInput((s) => s.addTransactions);
  const [rows, setRows] = useState<Transaction[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const pick = async () => {
    setMessage(null);
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
      if (res.canceled) return;
      const buf = await new File(res.assets[0].uri).arrayBuffer();
      const parsed = parseSparkasseCsv(decodeCsvBytes(new Uint8Array(buf)));
      if (parsed.unknownHeaders) { setRows(null); setMessage(t('imp.unknown')); return; }
      setRows(parsed.rows.map((r) => ({ ...r, matchedRecurringId: matchRecurring(r, recurring) })));
    } catch {
      setRows(null);
      setMessage(t('imp.error'));
    }
  };

  const confirm = () => {
    if (!rows) return;
    const r = add(rows);
    setRows(null);
    setMessage(t('imp.done', r));
  };

  return (
    <Screen>
      <Txt variant="title">{t('imp.title')}</Txt>
      <Txt variant="muted">{t('imp.help')}</Txt>
      <View style={{ gap: space.md }}>
        <Button title={t('imp.pick')} onPress={pick} />
        {message ? <Banner tone="info" text={message} /> : null}
        {rows ? (
          <>
            <Txt>{t('imp.preview', { count: rows.length, klarna: rows.filter((r) => r.isKlarnaSettlement).length })}</Txt>
            <Button title={t('imp.confirm')} onPress={confirm} />
          </>
        ) : null}
        <Button variant="ghost" title={t('common.back')} onPress={() => router.back()} />
      </View>
    </Screen>
  );
}
