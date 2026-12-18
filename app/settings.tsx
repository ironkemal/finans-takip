import { router } from 'expo-router';
import { Alert, Switch, View } from 'react-native';
import { t } from '../src/i18n';
import { useTaxInput } from '../src/state/useTaxInput';
import { Button, Card, Divided, Header, IconButton, MoneyField, Screen, Segmented, SettingRow, Txt } from '../src/ui/kit';
import { space, useTheme } from '../src/ui/theme';
import type { Prefs } from '../src/domain/types';

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      <Txt variant="label">{title}</Txt>
      <Card style={{ paddingVertical: space.sm }}>{children}</Card>
    </View>
  );
}

export default function Settings() {
  const c = useTheme();
  const reset = useTaxInput((s) => s.resetAll);
  const prefs = useTaxInput((s) => s.prefs);
  const setPrefs = useTaxInput((s) => s.setPrefs);
  const toggle = (key: 'hideAmounts' | 'showTaxOnHome' | 'showTips', label: string) => (
    <Switch value={prefs[key]} onValueChange={(v) => setPrefs({ [key]: v })} trackColor={{ true: c.accent, false: c.line }} accessibilityLabel={label} />
  );
  const confirmReset = () =>
    Alert.alert(t('set.delete'), t('set.deleteConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => { reset(); router.replace('/onboarding'); } },
    ]);

  return (
    <Screen>
      <Header title={t('set.title')} right={<IconButton name="close" label={t('common.back')} onPress={() => router.back()} />} />

      <Group title={t('set.g.look')}>
        <View style={{ gap: space.sm, paddingVertical: space.xs }}>
          <Txt style={{ fontWeight: '600' }}>{t('set.theme')}</Txt>
          <Segmented<Prefs['theme']> value={prefs.theme} onChange={(v) => setPrefs({ theme: v })} options={[
            { value: 'system', label: t('set.theme.system') }, { value: 'light', label: t('set.theme.light') }, { value: 'dark', label: t('set.theme.dark') },
          ]} />
        </View>
      </Group>

      <Group title={t('set.g.privacy')}>
        <SettingRow icon="eye-off-outline" title={t('ui.hide')} body={t('set.hideBody')} right={toggle('hideAmounts', t('ui.hide'))} />
      </Group>

      <Group title={t('set.g.goals')}>
        <View style={{ gap: space.md, paddingVertical: space.sm }}>
          <MoneyField label={t('set.goal')} hint={t('set.goalHint')} cents={prefs.savingsGoalCents}
            onChange={(v) => setPrefs({ savingsGoalCents: v && v > 0 ? v : undefined })} placeholder={t('set.off')} />
          <MoneyField label={t('set.limit')} hint={t('set.limitHint')} cents={prefs.spendingLimitCents}
            onChange={(v) => setPrefs({ spendingLimitCents: v && v > 0 ? v : undefined })} placeholder={t('set.off')} />
        </View>
      </Group>

      <Group title={t('set.g.home')}>
        <Divided>
          <SettingRow icon="receipt-outline" title={t('set.showTax')} right={toggle('showTaxOnHome', t('set.showTax'))} />
          <SettingRow icon="bulb-outline" title={t('set.showTips')} right={toggle('showTips', t('set.showTips'))} />
        </Divided>
      </Group>

      <Group title={t('set.g.account')}>
        <Divided>
          <SettingRow icon="person-outline" title={t('set.profile')} body={t('set.profileBody')}
            onPress={() => router.push({ pathname: '/onboarding', params: { edit: '1' } })} />
          <SettingRow icon="cloud-upload-outline" title={t('set.save')} onPress={() => router.push({ pathname: '/account', params: { mode: 'save' } })} />
          <SettingRow icon="cloud-download-outline" title={t('set.load')} onPress={() => router.push('/account')} />
        </Divided>
      </Group>

      <View style={{ gap: space.xs }}>
        <Txt variant="muted">{t('set.privacy')}</Txt>
        <Txt variant="muted">{t('set.about')}</Txt>
      </View>
      <Button variant="danger" icon="trash-outline" title={t('set.delete')} onPress={confirmReset} />
    </Screen>
  );
}
