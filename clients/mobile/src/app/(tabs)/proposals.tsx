import { SafeAreaView } from 'react-native-safe-area-context';
import { ReviewInboxScreen } from '../../features/reviews/ReviewInboxScreen';

export default function ProposalsRoute() {
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1 }}>
      <ReviewInboxScreen />
    </SafeAreaView>
  );
}
