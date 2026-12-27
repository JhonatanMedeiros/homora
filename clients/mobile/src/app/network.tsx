import { Redirect, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useServer } from '../data/ServerProvider';
import { NetworkScreen } from '../features/network/NetworkScreen';
import { sameLinkPairing } from '../features/services/detail-view';

export default function NetworkRoute() {
  const { pairing } = useLocalSearchParams();
  const { connection } = useServer();
  // A widget drawn for another server must not open this one as if it were that.
  if (!sameLinkPairing(pairing, connection?.id)) return <Redirect href="/?notice=other-server" />;
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <NetworkScreen />
    </SafeAreaView>
  );
}
