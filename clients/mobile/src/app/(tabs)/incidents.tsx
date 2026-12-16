import { Redirect, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useServer } from '../../data/ServerProvider';
import { IncidentsScreen } from '../../features/incidents/IncidentsScreen';
import { sameLinkPairing } from '../../features/services/detail-view';

export default function IncidentsRoute() {
  const { pairing } = useLocalSearchParams();
  const { connection } = useServer();
  if (!sameLinkPairing(pairing, connection?.id)) return <Redirect href="/?notice=other-server" />;
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1 }}>
      <IncidentsScreen />
    </SafeAreaView>
  );
}
