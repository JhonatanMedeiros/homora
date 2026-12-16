import { Redirect, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useServer } from '../../data/ServerProvider';
import { ServiceDetailScreen } from '../../features/services/ServiceDetailScreen';
import { sameLinkPairing, serviceId } from '../../features/services/detail-view';

export default function ServiceRoute() {
  const params = useLocalSearchParams();
  const { connection } = useServer();
  const id = serviceId(params.id);
  if (id === null) return <Redirect href="/" />;
  if (!sameLinkPairing(params.pairing, connection?.id))
    return <Redirect href={{ pathname: '/', params: { notice: 'other-server' } }} />;
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ServiceDetailScreen id={id} />
    </SafeAreaView>
  );
}
