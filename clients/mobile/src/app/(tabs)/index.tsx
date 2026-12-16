import { useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useServer } from '../../data/ServerProvider';
import { sameLinkPairing } from '../../features/services/detail-view';
import { ServicesScreen } from '../../features/services/ServicesScreen';

export default function ServicesRoute() {
  const { notice, filter, pairing } = useLocalSearchParams();
  const { connection } = useServer();
  // A shortcut of another server shows this one as it is, and says so.
  const ours = sameLinkPairing(pairing, connection?.id);
  const favorites = ours && filter === 'favorites';
  return (
    // The tab bar already covers the bottom edge.
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1 }}>
      <ServicesScreen
        key={favorites ? 'favorites' : 'all'}
        initialFilter={favorites ? 'favorites' : 'all'}
        otherServer={!ours || notice === 'other-server'}
      />
    </SafeAreaView>
  );
}
