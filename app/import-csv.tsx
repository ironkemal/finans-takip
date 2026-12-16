import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { newId } from '../src/db/id';
import { candidateToExpense, defaultSelected, detectRecurring, type RecurringCandidate } from '../src/domain/csv/recurring';
import { decodeCsvBytes, parseSparkasseRows, rowToTransaction, type BankRow } from '../src/domain/csv/sparkasse';
import { matchRecurring } from '../src/domain/matching';
import { fmt } from '../src/domain/money';
import { t } from '../src/i18n';
import type { TrKey } from '../src/i18n/tr';
import { useTaxInput } from '../src/state/useTaxInput';
import { Banner, Button, Card, Screen, ToggleRow, Txt } from '../src/ui/kit';
import { space, useTheme } from '../src/ui/theme';

/**
 * Sparkasse CSV: düzenli ödemeleri (kira, internet, sigorta…) sabit gider olarak önerir,
 * kalan gider satırlarını harcama olarak alır. Sabit gidere bağlanan satırlar harcamada sayılmaz.
 */
export default function ImportCsv() {
  const c = useTheme();
  const recurring = useTaxInput((s) => s.recurring);
  const addTx = useTaxInput((s) => s.addTransactions);
  const upsertRecurring = useTaxInput((s) => s.upsertRecurring);
  const [rows, setRows] = useState<BankRow[] | null>(null);
  const [cands, setCands] = useState<RecurringCandidate[]>([]);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [alsoTx, setAlsoTx] = useState(true);
  const [message, setMessage] = useState<string | null>(null);

  const pick = async () => {
    setMessage(null);
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
      if (res.canceled) return;
      const buf = await new File(res.assets[0].uri).arrayBuffer();
      const parsed = parseSparkasseRows(decodeCsvBytes(new Uint8Array(buf)));
      if (parsed.unknownHeaders) { setRows(null); setMessage(t('imp.unknown')); return; }
      const found = detectRecurring(parsed.rows, recurring);
      setRows(parsed.rows);
      setCands(found);
      setSel(new Set(found.filter(defaultSelected).map((x) => x.key)));
    } catch {
      setRows(null);
      setMessage(t('imp.error'));
    }
  };

  const toggle = (k: string, on: boolean) => {
    const n = new Set(sel);
    if (on) n.add(k); else n.delete(k);
    setSel(n);
  };

  const confirm = () => {
    if (!rows) return;
    const byHash = new Map<string, string>();
    let added = 0;
    for (const cand of cands) {
      let id = cand.existingId;
      if (sel.has(cand.key)) {
        id = newId();
        upsertRecurring(candidateToExpense(cand, id));
        added++;
      }
      if (id) for (const h of cand.rowHashes) byHash.set(h, id);
    }
    let r = { inserted: 0, skipped: 0 };
    if (alsoTx) {
      const txs = rows.filter((x) => x.amountCents < 0).map(rowToTransaction)
        .map((tx) => ({ ...tx, matchedRecurringId: byHash.get(tx.importHash ?? '') ?? matchRecurring(tx, recurring) }));
      r = addTx(txs);
    }
    setRows(null);
    setCands([]);
    setMessage(t('imp.doneRec', { rec: added, ...r }));
  };

  const flags = (x: RecurringCandidate) => [
    x.existingId ? t('imp.rec.exists') : null, x.ended ? t('imp.rec.ended') : null,
    x.lowConfidence ? t('imp.rec.low') : null, x.variable ? t('imp.rec.variable') : null,
  ].filter(Boolean).join(' · ');

  return (
    <Screen>
      <Txt variant="title">{t('imp.title')}</Txt>
      <Txt variant="muted">{t('imp.help')}</Txt>
      <Banner tone="info" text={t('imp.pdfNote')} />
      <View style={{ gap: space.md }}>
        <Button title={t('imp.pick')} onPress={pick} />
        {message ? <Banner tone="info" text={message} /> : null}
        {rows ? (
          <>
            <Txt variant="label">{t('imp.recTitle')}</Txt>
            <Txt variant="muted">{cands.length ? t('imp.recBody') : t('imp.recNone')}</Txt>
            {cands.map((x) => (
              <Card key={x.key}>
                <ToggleRow label={x.label} value={sel.has(x.key)} onChange={(v) => toggle(x.key, v)} />
                <Txt variant="muted">{t('imp.recLine', { amount: fmt(x.amountCents), interval: t(`exp.interval.${x.interval}` as TrKey), count: x.count })}</Txt>
                {flags(x) ? <Txt variant="muted" color={x.existingId || x.ended ? undefined : c.warn}>{flags(x)}</Txt> : null}
              </Card>
            ))}
            <ToggleRow label={t('imp.alsoTx')} value={alsoTx} onChange={setAlsoTx} />
            <Txt variant="muted">{t('imp.preview', { count: rows.filter((x) => x.amountCents < 0).length,
              klarna: rows.filter((x) => x.amountCents < 0 && /klarna/i.test(`${x.counterparty} ${x.purpose}`)).length })}</Txt>
            <Button title={t('imp.confirmRec', { n: sel.size })} onPress={confirm} disabled={sel.size === 0 && !alsoTx} />
          </>
        ) : null}
        <Button variant="ghost" title={t('common.back')} onPress={() => router.back()} />
      </View>
    </Screen>
  );
}
