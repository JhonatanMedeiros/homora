import { SafeAreaView } from 'react-native-safe-area-context';
import { ConnectScreen } from '../features/connection/ConnectScreen';

// Takes no parameters on purpose: a link must never fill in an address or a token.
export default function ConnectRoute() {
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ConnectScreen />
    </SafeAreaView>
  );
}
