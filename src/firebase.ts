import { initializeApp, getApps, getApp } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { connectStorageEmulator, getStorage } from 'firebase/storage';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

// Preencha no arquivo .env (veja .env.example e o README).
const config = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

export const PRIVACY_URL =
  process.env.EXPO_PUBLIC_PRIVACY_URL || `https://${config.projectId}.web.app/privacy.html`;

export const TERMS_URL = process.env.EXPO_PUBLIC_TERMS_URL || `https://${config.projectId}.web.app/terms.html`;

export const firebaseConfigured = !!config.apiKey && !!config.projectId;

const app = getApps().length ? getApp() : initializeApp(config);

function makeAuth() {
  if (Platform.OS === 'web') return FirebaseAuth.getAuth(app);
  // getReactNativePersistence só existe no bundle React Native do Firebase.
  const rnPersistence = (FirebaseAuth as any).getReactNativePersistence;
  try {
    return FirebaseAuth.initializeAuth(app, rnPersistence ? { persistence: rnPersistence(AsyncStorage) } : {});
  } catch {
    return FirebaseAuth.getAuth(app);
  }
}

export const auth = makeAuth();
export const db = getFirestore(app);
export const storage = getStorage(app);

// Para testar localmente com os emuladores do Firebase: EXPO_PUBLIC_USE_EMULATORS=1
if (process.env.EXPO_PUBLIC_USE_EMULATORS === '1') {
  const host = process.env.EXPO_PUBLIC_EMULATOR_HOST || '127.0.0.1';
  FirebaseAuth.connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, host, 8080);
  connectStorageEmulator(storage, host, 9199);
}
