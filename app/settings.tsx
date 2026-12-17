import { router } from 'expo-router';
import { Alert } from 'react-native';
import { t } from '../src/i18n';
import { useTaxInput } from '../src/state/useTaxInput';
import { Button, Card, Screen, Txt } from '../src/ui/kit';

export default function Settings() {
  const reset = useTaxInput((s) => s.resetAll);
  const confirmReset = () =>
    Alert.alert(t('set.delete'), t('set.deleteConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => { reset(); router.replace('/onboarding'); } },
    ]);

  return (
    <Screen>
      <Txt variant="title">{t('set.title')}</Txt>
      <Card onPress={() => router.push({ pathname: '/onboarding', params: { edit: '1' } })}>
        <Txt variant="h2">{t('set.profile')}</Txt>
        <Txt variant="muted">{t('set.profileBody')}</Txt>
      </Card>
      <Button variant="ghost" title={t('set.save')} onPress={() => router.push({ pathname: '/account', params: { mode: 'save' } })} />
      <Button variant="ghost" title={t('set.load')} onPress={() => router.push('/account')} />
      <Card>
        <Txt variant="muted">{t('set.privacy')}</Txt>
        <Txt variant="muted">{t('set.about')}</Txt>
      </Card>
      <Button variant="danger" title={t('set.delete')} onPress={confirmReset} />
      <Button variant="ghost" title={t('common.back')} onPress={() => router.back()} />
    </Screen>
  );
}
