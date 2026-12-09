import React, { useState } from 'react';
import { Linking, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { updateProfile, User } from 'firebase/auth';
import { logout } from '../push';
import { auth, PRIVACY_URL, TERMS_URL } from '../firebase';
import { proActive, useProEnforced, deleteAccount, setBlocked, setMyProfile, setNotifyChat, setTranslateChat, useMyGroups, useMyPrefs, type PlayerProfile } from '../data';
import { useI18n } from '../i18n';
import { useOpenPro } from '../pro';
import { Btn, Card, Field, H1, H2, P, Row, useColors, useToast, brand } from '../ui';
import { LanguagePicker } from './LanguagePicker';
import { PlayerFields } from './PlayerFields';
import { TeamPicker } from './TeamPicker';
import { Partners } from './Partners';
import { PeopleSettings } from './People';
import { setNotifyDm } from '../people';

/** Tudo o que é da pessoa (vale para todos os grupos): perfil, idioma, avisos, bloqueios e a conta. */
export function AccountScreen({ user, onBack, onStats }: { user: User; onBack: () => void; onStats: () => void }) {
  const { t } = useI18n();
  const c = useColors();
  const toast = useToast();
  const ins = useSafeAreaInsets();
  const prefs = useMyPrefs(user.uid);
  const openPro = useOpenPro();
  const isPro = proActive(prefs.pro);
  const enforced = useProEnforced();
  const groups = useMyGroups(user.uid);
  const [name, setName] = useState<string | null>(null);
  const [edit, setEdit] = useState<PlayerProfile>({});
  const [sureDel, setSureDel] = useState(false);
  const shown = name ?? prefs.name ?? user.displayName ?? '';
  const val = <K extends keyof PlayerProfile>(k: K) => (k in edit ? edit[k] : prefs[k]);

  const save = (patch: PlayerProfile) => {
    setEdit({ ...edit, ...patch });
    setMyProfile(user.uid, patch)
      .then(() => toast(t('saved')))
      .catch(() => toast(t('saveError')));
  };
  const saveName = async () => {
    const n = shown.trim();
    if (!n) return;
    try {
      await setMyProfile(user.uid, { name: n });
      if (auth.currentUser) await updateProfile(auth.currentUser, { displayName: n });
      toast(t('saved'));
    } catch {
      toast(t('saveError'));
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
      <View style={{ backgroundColor: c.bg, paddingTop: ins.top + 14, paddingBottom: 4, paddingHorizontal: 20 }}>
        <Pressable accessibilityRole="button" onPress={onBack} style={{ paddingVertical: 6 }}>
          <Text style={{ color: brand.green, fontWeight: '700' }}>‹ {t('myGroups')}</Text>
        </Pressable>
        <H1>{t('myAccount')}</H1>
        <P muted>{user.email}</P>
      </View>
      <View style={{ padding: 16, maxWidth: 640, width: '100%', alignSelf: 'center' }}>
        <Card>
          <H2>{t('profile')}</H2>
          <Field label={t('yourName')} value={shown} onChangeText={setName} maxLength={30} />
          <Btn title={t('save')} onPress={saveName} style={{ marginTop: 12, alignSelf: 'flex-start' }} />
          <View style={{ marginTop: 18 }}>
            <TeamPicker value={val('team')} onChange={(team) => save({ team })} />
          </View>
          <PlayerFields pos={val('pos')} selfLevel={val('selfLevel')} onChange={save} />
        </Card>

        {enforced && (
        <Card style={{ borderColor: isPro ? c.ok : brand.orange, borderWidth: 1.5 }}>
          <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
            <H2>{t('proCard')}</H2>
            {isPro && <Text style={{ color: c.ok, fontWeight: '800' }}>✓</Text>}
          </Row>
          <P muted>{t(isPro ? 'proCardOn' : 'proCardOff')}</P>
          <Btn small kind={isPro ? 'ghost' : 'accent'} title={t('proSee')} onPress={() => openPro('general')} style={{ alignSelf: 'flex-start', marginTop: 10 }} />
        </Card>
        )}

        {prefs.appAdmin && <Btn title={t('statsOpen')} kind="ghost" onPress={onStats} style={{ alignSelf: 'flex-start', marginBottom: 12 }} />}

        {!!groups && <Partners uid={user.uid} groupIds={groups.map((x) => x.id)} />}

        <Card>
          <LanguagePicker />
          <Row style={{ justifyContent: 'space-between', marginTop: 16, flexWrap: 'nowrap' }}>
            <P>{t('notifChat')}</P>
            <Switch value={prefs.notifyChat !== false} onValueChange={(v) => setNotifyChat(user.uid, v).catch(() => toast(t('saveError')))} trackColor={{ true: brand.green }} />
          </Row>
          <Row style={{ justifyContent: 'space-between', marginTop: 16, flexWrap: 'nowrap' }}>
            <P>{t('notifyDm')}</P>
            <Switch
              accessibilityLabel={t('notifyDm')}
              value={(prefs as { notifyDm?: boolean }).notifyDm !== false}
              onValueChange={(v) => setNotifyDm(user.uid, v).catch(() => toast(t('saveError')))}
              trackColor={{ true: brand.green }}
            />
          </Row>
          <PeopleSettings uid={user.uid} />
          <Row style={{ justifyContent: 'space-between', marginTop: 16, flexWrap: 'nowrap' }}>
            <View style={{ flex: 1 }}>
              <P>{t('translateChat')}</P>
              <P muted>{t('translateChatHint')}</P>
              {enforced && <P muted style={{ marginTop: 4 }}>⭐ {t('translateProHint')}</P>}
            </View>
            <Switch
              accessibilityLabel={t('translateChat')}
              value={!!prefs.translateChat}
              onValueChange={(v) => setTranslateChat(user.uid, v).catch(() => toast(t('saveError')))}
              trackColor={{ true: brand.green }}
            />
          </Row>
        </Card>

        {!!prefs.blocked?.length && (
          <Card>
            <H2>{t('blockedTitle')}</H2>
            {prefs.blocked.map((u) => (
              <Row key={u} style={{ justifyContent: 'space-between', paddingVertical: 4 }}>
                <P>{prefs.blockedNames?.[u] || '—'}</P>
                <Btn small kind="ghost" title={t('unblock')} onPress={() => setBlocked(user.uid, u, false).catch(() => toast(t('saveError')))} />
              </Row>
            ))}
          </Card>
        )}

        <Card>
          <Row>
            <Btn title={t('logout')} kind="ghost" onPress={logout} />
            <Btn
              title={sureDel ? t('deleteAccountConfirm') : t('deleteAccount')}
              kind="danger"
              onPress={async () => {
                if (!sureDel) return setSureDel(true);
                try {
                  await deleteAccount(user, groups ?? []);
                } catch (e: any) {
                  toast(e?.code === 'auth/requires-recent-login' ? t('reloginNeeded') : t('saveError'));
                  setSureDel(false);
                }
              }}
            />
          </Row>
          <Row style={{ marginTop: 8 }}>
            <Btn kind="ghost" small title={t('privacy')} onPress={() => Linking.openURL(PRIVACY_URL)} style={{ borderWidth: 0 }} />
            <Btn kind="ghost" small title={t('terms')} onPress={() => Linking.openURL(TERMS_URL)} style={{ borderWidth: 0 }} />
          </Row>
        </Card>
      </View>
    </ScrollView>
  );
}
