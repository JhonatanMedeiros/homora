import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ConnectScreen } from '../features/connection/ConnectScreen';

// Takes no parameters, for the same reason as the first connection.
export default function AddServerRoute() {
  const router = useRouter();
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ConnectScreen onDone={() => router.back()} />
    </SafeAreaView>
  );
}
