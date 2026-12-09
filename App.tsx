import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth, firebaseConfigured } from './src/firebase';
import { I18nProvider, useI18n } from './src/i18n';
import { brand, Card, P, ToastProvider } from './src/ui';
import { AuthScreen } from './src/screens/AuthScreen';
import { GroupsScreen } from './src/screens/GroupsScreen';
import { GroupScreen } from './src/screens/GroupScreen';
import { AccountScreen } from './src/screens/AccountScreen';
import { ExploreScreen } from './src/screens/ExploreScreen';
import { onPushOpen, registerPush } from './src/push';
import { doc, setDoc } from 'firebase/firestore';
import { db } from './src/firebase';

function Root() {
  const { t, lang } = useI18n();
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [gid, setGid] = useState<string | null>(null);
  const [tab, setTab] = useState<string | undefined>(undefined);
  const [account, setAccount] = useState(false);
  const [explore, setExplore] = useState(false);
  const exit = useCallback(() => setGid(null), []);

  useEffect(() => onAuthStateChanged(auth, (u) => setUser(u)), []);
  useEffect(() => {
    if (!user) {
      setGid(null);
      setAccount(false);
      setExplore(false);
    }
    else registerPush(user.uid);
  }, [user]);
  // idioma salvo no perfil para as notificações chegarem no idioma certo
  useEffect(() => {
    if (user) setDoc(doc(db, 'users', user.uid), { lang, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' }, { merge: true }).catch(() => {});
  }, [user, lang]);
  useEffect(
    () =>
      onPushOpen(({ gid: g, tab: tb }) => {
        setTab(tb);
        setGid(g);
      }),
    [],
  );

  if (!firebaseConfigured)
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 24 }}>
        <Card>
          <P>{t('firebaseMissing')}</P>
        </Card>
      </View>
    );
  if (user === undefined)
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: brand.green }}>
        <ActivityIndicator color="#fff" size="large" />
      </View>
    );
  if (!user) return <AuthScreen />;
  if (gid) return <GroupScreen key={gid + (tab ?? '')} gid={gid} user={user} onExit={exit} initialTab={tab} />;
  if (account) return <AccountScreen user={user} onBack={() => setAccount(false)} />;
  if (explore)
    return (
      <ExploreScreen
        user={user}
        onBack={() => setExplore(false)}
        onOpen={(id) => {
          setExplore(false);
          setGid(id);
        }}
      />
    );
  return <GroupsScreen user={user} onOpen={setGid} onAccount={() => setAccount(true)} onExplore={() => setExplore(true)} />;
}

export default function App() {
  return (
    <SafeAreaProvider>
      <I18nProvider>
        <ToastProvider>
          <StatusBar style="light" />
          <Root />
        </ToastProvider>
      </I18nProvider>
    </SafeAreaProvider>
  );
}
