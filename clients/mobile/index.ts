// Defines the background task, also when Android starts the app only to run it. It comes before
// the router, which loads the screens only when there is something to show.
// oxlint-disable-next-line import/no-unassigned-import -- registers the widget background task
import './src/features/widgets/background';
// oxlint-disable-next-line import/no-unassigned-import -- Expo Router owns the entry side effect
import 'expo-router/entry';
