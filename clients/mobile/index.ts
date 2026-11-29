import { registerRootComponent } from 'expo';
// Defines the background task, also when Android starts the app only to run it.
import './src/refresh';
import App from './src/App';

registerRootComponent(App);
