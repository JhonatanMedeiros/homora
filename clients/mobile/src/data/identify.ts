import Constants from 'expo-constants';
import { identifyAs } from './api';

identifyAs(`HomoraPhone/${Constants.expoConfig?.version ?? '0.0.0'} (Android)`);
