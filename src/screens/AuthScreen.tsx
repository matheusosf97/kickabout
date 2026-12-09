import React, { useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, ScrollView, Text, View, Image } from 'react-native';
import { createUserWithEmailAndPassword, sendPasswordResetEmail, signInWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { auth, PRIVACY_URL, TERMS_URL } from '../firebase';
import { saveUserName } from '../data';
import { TeamPicker } from './TeamPicker';
import type { FavTeam } from '../teams';
import type { Position } from '../types';
import { PlayerFields } from './PlayerFields';
import { useI18n, type Key } from '../i18n';
import { Btn, Card, Field, H1, P, useColors, useToast, brand } from '../ui';
import { LanguagePicker } from './LanguagePicker';

export function AuthScreen() {
  const { t } = useI18n();
  const c = useColors();
  const toast = useToast();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [busy, setBusy] = useState(false);
  const [team, setTeam] = useState<FavTeam | null>(null);
  const [fields, setFields] = useState<{ pos?: Position | null; selfLevel?: number | null }>({});

  // O teclado do iPhone pode trocar "-" por travessão e colar espaços: limpa antes de mandar.
  const cleanEmail = () => email.normalize('NFKC').replace(/[\u2010-\u2015\u2212]/g, '-').replace(/\s+/g, '').toLowerCase();

  const authMsg = (code: string, fallback: Key) => {
    const k: Record<string, Key> = {
      'auth/email-already-in-use': 'errEmailInUse',
      'auth/invalid-email': 'errInvalidEmail',
      'auth/weak-password': 'errWeakPassword',
      'auth/network-request-failed': 'errNetwork',
      'auth/too-many-requests': 'errTooMany',
      'auth/invalid-credential': 'authError',
      'auth/wrong-password': 'authError',
      'auth/user-not-found': 'authError',
    };
    return k[code] ? t(k[code]) : `${t(fallback)}${code ? ` (${code.replace('auth/', '')})` : ''}`;
  };

  const submit = async () => {
    setBusy(true);
    const mail = cleanEmail();
    try {
      if (mode === 'login') await signInWithEmailAndPassword(auth, mail, pass);
      else {
        const cred = await createUserWithEmailAndPassword(auth, mail, pass);
        // a conta já existe: se salvar o perfil falhar, não trava o cadastro (dá para ajustar em Minha conta)
        await updateProfile(cred.user, { displayName: name.trim() }).catch(() => {});
        await saveUserName(cred.user.uid, name.trim(), { team, ...fields }).catch(() => toast(t('saveError')));
      }
    } catch (e) {
      toast(authMsg(String((e as { code?: string })?.code ?? ''), mode === 'login' ? 'authError' : 'signupError'));
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    if (!email.trim()) return toast(t('email') + '?');
    try {
      await sendPasswordResetEmail(auth, cleanEmail());
      toast(t('resetSent'));
    } catch {
      toast(t('authError'));
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'center', paddingTop: 72, paddingBottom: 8, paddingHorizontal: 24 }}>
          <Image
            source={require('../../assets/logo.png')}
            style={{ width: 96, height: 96, borderRadius: 22, marginBottom: 14, boxShadow: '0 8px 22px rgba(16, 60, 32, 0.28)' }}
            accessibilityIgnoresInvertColors
          />
          <H1>{t('appName')}</H1>
          <P muted style={{ textAlign: 'center' }}>{t('tagline')}</P>
        </View>
        <View style={{ padding: 20, maxWidth: 480, width: '100%', alignSelf: 'center' }}>
          <Card>
            {mode === 'signup' && <Field label={t('yourName')} value={name} onChangeText={setName} autoCapitalize="words" maxLength={30} />}
            <Field label={t('email')} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
            <Field label={t('password')} value={pass} onChangeText={setPass} secureTextEntry autoComplete={mode === 'login' ? 'password' : 'new-password'} />
            {mode === 'signup' && (
              <View style={{ marginTop: 12 }}>
                <TeamPicker value={team} onChange={setTeam} />
                <PlayerFields pos={fields.pos} selfLevel={fields.selfLevel} onChange={(p) => setFields({ ...fields, ...p })} />
              </View>
            )}
            <Btn
              title={mode === 'login' ? t('login') : t('signup')}
              kind="accent"
              onPress={submit}
              loading={busy}
              disabled={!email || pass.length < 6 || (mode === 'signup' && !name.trim())}
              style={{ marginTop: 16 }}
            />
            <Btn title={mode === 'login' ? t('noAccount') : t('haveAccount')} kind="ghost" onPress={() => setMode(mode === 'login' ? 'signup' : 'login')} style={{ marginTop: 10, borderWidth: 0 }} />
            {mode === 'signup' && (
              <Text style={{ color: c.mut, fontSize: 13, marginTop: 10 }}>
                {t('agreeTerms')}{' '}
                <Text style={{ color: brand.green, fontWeight: '700' }} onPress={() => Linking.openURL(TERMS_URL)}>
                  {t('terms')}
                </Text>
              </Text>
            )}
            {mode === 'login' && <Btn title={t('forgot')} kind="ghost" small onPress={reset} style={{ borderWidth: 0 }} />}
          </Card>
          <LanguagePicker />
          <View style={{ flexDirection: 'row', marginTop: 12 }}>
            <Btn title={t('privacy')} kind="ghost" small onPress={() => Linking.openURL(PRIVACY_URL)} style={{ borderWidth: 0 }} />
            <Btn title={t('terms')} kind="ghost" small onPress={() => Linking.openURL(TERMS_URL)} style={{ borderWidth: 0 }} />
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
