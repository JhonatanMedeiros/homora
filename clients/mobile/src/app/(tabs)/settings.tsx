import { SafeAreaView } from 'react-native-safe-area-context';
import { SettingsScreen } from '../../features/settings/SettingsScreen';

export default function SettingsRoute() {
  return (
    // The tab bar already covers the bottom edge.
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1 }}>
      <SettingsScreen />
    </SafeAreaView>
  );
}
