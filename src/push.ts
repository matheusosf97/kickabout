import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { AndroidImportance } from 'expo-notifications';
import Constants from 'expo-constants';
import { arrayRemove, arrayUnion, doc, setDoc } from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { auth, db } from './firebase';

let currentToken: string | null = null;

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

// Pede permissão e salva o token deste celular no perfil do usuário.
export async function registerPush(uid: string) {
  if (Platform.OS === 'web' || !Device.isDevice) return;
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', { name: 'Kickabout', importance: AndroidImportance.DEFAULT });
    }
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return;
    const projectId = (Constants.expoConfig?.extra as any)?.eas?.projectId ?? (Constants as any).easConfig?.projectId;
    if (!projectId) return; // rode `eas init` para gerar o projectId (veja STORE.md)
    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    currentToken = token;
    await setDoc(doc(db, 'users', uid), { pushTokens: arrayUnion(token) }, { merge: true });
  } catch {
    // sem notificações: o app continua funcionando normalmente
  }
}

// Sai da conta e para de receber notificações neste celular.
export async function logout() {
  const u = auth.currentUser;
  if (u && currentToken) await setDoc(doc(db, 'users', u.uid), { pushTokens: arrayRemove(currentToken) }, { merge: true }).catch(() => {});
  currentToken = null;
  await signOut(auth);
}

export type PushTarget = { gid?: string; tab?: string; clubs?: string[]; dm?: string; people?: boolean };

// Quando a pessoa toca numa notificação, abre o grupo e a aba certa.
export function onPushOpen(cb: (t: PushTarget) => void) {
  if (Platform.OS === 'web') return () => {};
  const handle = (r: Notifications.NotificationResponse | null) => {
    const d = r?.notification.request.content.data as any;
    if (d?.dm) cb({ dm: String(d.dm) });
    else if (d?.people) cb({ people: true });
    else if (d?.gid) cb({ gid: String(d.gid), tab: d.tab ? String(d.tab) : undefined });
    else if (d?.clubs) cb({ clubs: String(d.clubs).split(',') });
  };
  Notifications.getLastNotificationResponseAsync().then(handle).catch(() => {});
  const sub = Notifications.addNotificationResponseReceivedListener(handle);
  return () => sub.remove();
}
