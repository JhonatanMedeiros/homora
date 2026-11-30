import { SafeAreaView } from 'react-native-safe-area-context';
import { ServicesScreen } from '../../features/services/ServicesScreen';

export default function ServicesRoute() {
  return (
    // The tab bar already covers the bottom edge.
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1 }}>
      <ServicesScreen />
    </SafeAreaView>
  );
}
