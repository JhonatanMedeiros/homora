// First, so that every request, including one from a background start, names the app.
// oxlint-disable-next-line import/no-unassigned-import -- sets the User-Agent
import './src/data/identify';
// Defines the background task, also when Android starts the app only to run it. It comes before
// the router, which loads the screens only when there is something to show.
// oxlint-disable-next-line import/no-unassigned-import -- registers the widget background task
import './src/features/widgets/background';
// oxlint-disable-next-line import/no-unassigned-import -- Expo Router owns the entry side effect
import 'expo-router/entry';
