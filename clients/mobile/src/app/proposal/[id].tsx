import { Redirect, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useServer } from '../../data/ServerProvider';
import { ReviewDetailScreen } from '../../features/reviews/ReviewDetailScreen';

export default function ProposalRoute() {
  const { id, pairing } = useLocalSearchParams();
  const { connection } = useServer();
  if (typeof id !== 'string' || !/^[a-f0-9]{32}$/.test(id) || typeof pairing !== 'string')
    return <Redirect href="/" />;
  if (!connection || pairing !== connection.id)
    return <Redirect href={{ pathname: '/', params: { notice: 'other-server' } }} />;
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ReviewDetailScreen id={id} />
    </SafeAreaView>
  );
}
