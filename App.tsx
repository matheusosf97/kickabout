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
import { ClubScreen } from './src/screens/ClubScreen';
import { ExploreClubs } from './src/screens/ExploreClubs';
import { onPushOpen, registerPush } from './src/push';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from './src/firebase';

function Root() {
  const { t, lang } = useI18n();
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [gid, setGid] = useState<string | null>(null);
  const [tab, setTab] = useState<string | undefined>(undefined);
  const [account, setAccount] = useState(false);
  const [explore, setExplore] = useState(false);
  const [club, setClub] = useState<string | null>(null);
  const [exploreClubs, setExploreClubs] = useState<{ from: string | null } | null>(null);
  const exit = useCallback(() => setGid(null), []);

  useEffect(() => onAuthStateChanged(auth, (u) => setUser(u)), []);
  useEffect(() => {
    if (!user) {
      setGid(null);
      setAccount(false);
      setExplore(false);
      setClub(null);
      setExploreClubs(null);
    } else registerPush(user.uid);
  }, [user]);
  // idioma salvo no perfil para as notificações chegarem no idioma certo
  useEffect(() => {
    if (user)
      setDoc(doc(db, 'users', user.uid), { lang, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' }, { merge: true }).catch(() => {});
  }, [user, lang]);
  useEffect(
    () =>
      onPushOpen(async ({ gid: g, tab: tb, clubs }) => {
        if (g) {
          setTab(tb);
          setGid(g);
          return;
        }
        // amistoso: abre o time da pessoa (o que ela conseguir ler)
        for (const cid of clubs ?? []) {
          const ok = await getDoc(doc(db, 'clubs', cid))
            .then((s) => s.exists())
            .catch(() => false);
          if (ok) {
            setGid(null);
            setClub(cid);
            return;
          }
        }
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
  if (exploreClubs) return <ExploreClubs user={user} fromCid={exploreClubs.from} onBack={() => setExploreClubs(null)} />;
  if (club) return <ClubScreen user={user} cid={club} onBack={() => setClub(null)} onChallenge={(cid) => setExploreClubs({ from: cid })} />;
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
  return (
    <GroupsScreen
      user={user}
      onOpen={setGid}
      onAccount={() => setAccount(true)}
      onExplore={() => setExplore(true)}
      onOpenClub={setClub}
      onExploreClubs={() => setExploreClubs({ from: null })}
    />
  );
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
