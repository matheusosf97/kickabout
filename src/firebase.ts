import { initializeApp, getApps, getApp } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { connectStorageEmulator, getStorage } from 'firebase/storage';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

// Config pública do Firebase Web (não é segredo: vai dentro do app; quem protege os dados são as regras).
// O .env (ou o eas.json) pode trocar, por exemplo para apontar para os emuladores.
const config = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || 'AIzaSyBg5HnwyYS6wrlt4v_RY3DVVXnIZd1vt3M',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || 'kickabout-88662.firebaseapp.com',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || 'kickabout-88662',
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || 'kickabout-88662.firebasestorage.app',
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '290293708301',
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || '1:290293708301:web:ff4a8044a9fd7c5edc4744',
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
