import { SafeAreaView } from 'react-native-safe-area-context';
import { HostsScreen } from '../../features/hosts/HostsScreen';

export default function HostsRoute() {
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1 }}>
      <HostsScreen />
    </SafeAreaView>
  );
}
