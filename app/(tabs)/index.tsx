import { Text, View } from 'react-native';
import { t } from '../../src/i18n';

export default function Home() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <Text>{t('app.name')}</Text>
    </View>
  );
}
