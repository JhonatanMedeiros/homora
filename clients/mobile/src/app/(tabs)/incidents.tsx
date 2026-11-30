import { SafeAreaView } from 'react-native-safe-area-context';
import { IncidentsScreen } from '../../features/incidents/IncidentsScreen';

export default function IncidentsRoute() {
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1 }}>
      <IncidentsScreen />
    </SafeAreaView>
  );
}
