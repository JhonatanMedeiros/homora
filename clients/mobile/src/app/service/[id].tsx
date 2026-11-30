import { Redirect, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ServiceDetailScreen } from '../../features/services/ServiceDetailScreen';
import { serviceId } from '../../features/services/detail-view';

export default function ServiceRoute() {
  const id = serviceId(useLocalSearchParams().id);
  if (id === null) return <Redirect href="/" />;
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ServiceDetailScreen id={id} />
    </SafeAreaView>
  );
}
