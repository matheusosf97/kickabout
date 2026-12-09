import React, { useState } from 'react';
import { Platform, Text, View } from 'react-native';
import * as Location from 'expo-location';
import { geoFields, reviewJoinRequest, updateGroup, useJoinRequests } from '../data';
import { useI18n } from '../i18n';
import { Avatar, Btn, Card, Field, H2, P, Row, Segmented, useColors, useToast } from '../ui';
import { posLabel } from './PlayerFields';
import { teamLabel } from '../teams';
import { useG } from './GroupScreen';

/** Organizador: deixar o grupo aberto (aparece em "perto de mim"), escolher como as pessoas entram e onde jogam. */
export function OpenGroupSettings() {
  const g = useG();
  const { t } = useI18n();
  const c = useColors();
  const toast = useToast();
  const pub = g.group.visibility === 'public';
  const [about, setAbout] = useState(g.group.about ?? '');
  const [busy, setBusy] = useState<'here' | 'find' | null>(null);

  const save = (data: Parameters<typeof updateGroup>[1]) =>
    updateGroup(g.gid, data)
      .then(() => toast(t('saved')))
      .catch(() => toast(t('saveError')));

  const here = async () => {
    setBusy('here');
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') throw new Error('denied');
      const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      await save(geoFields(p.coords.latitude, p.coords.longitude));
    } catch {
      toast(t('locDenied'));
    } finally {
      setBusy(null);
    }
  };
  const find = async () => {
    setBusy('find');
    try {
      const [r] = await Location.geocodeAsync(g.group.location);
      if (!r) throw new Error('none');
      await save(geoFields(r.latitude, r.longitude));
    } catch {
      toast(t('addressNotFound'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card>
      <H2>{t('visibilityLabel')}</H2>
      <Segmented
        value={pub ? 'public' : 'private'}
        options={[
          { v: 'private', label: t('visPrivate') },
          { v: 'public', label: t('visPublic') },
        ]}
        onChange={(v) => save(v === 'public' ? { visibility: 'public', joinMode: g.group.joinMode ?? 'request' } : { visibility: 'private' })}
      />
      {pub && (
        <View style={{ gap: 12, marginTop: 14 }}>
          <P muted>{t('publicHint')}</P>
          <View>
            <Text style={{ color: c.ink, fontWeight: '600', marginBottom: 6 }}>{t('joinModeLabel')}</Text>
            <Segmented
              value={g.group.joinMode ?? 'request'}
              options={[
                { v: 'request', label: t('joinModeRequest') },
                { v: 'open', label: t('joinModeOpen') },
              ]}
              onChange={(v) => save({ joinMode: v })}
            />
          </View>
          <View>
            <Text style={{ color: c.ink, fontWeight: '600', marginBottom: 6 }}>{t('placeLabel')}</Text>
            <P muted style={{ color: g.group.geo ? c.ok : c.warn }}>{g.group.geo ? t('placeSet') : t('placeMissing')}</P>
            <Row style={{ marginTop: 8 }}>
              <Btn small kind="ghost" title={t('placeHere')} loading={busy === 'here'} onPress={here} />
              {Platform.OS !== 'web' && !!g.group.location && <Btn small kind="ghost" title={t('placeFind')} loading={busy === 'find'} onPress={find} />}
            </Row>
          </View>
          <View>
            <Field label={t('aboutLabel')} placeholder={t('aboutPh')} value={about} onChangeText={setAbout} maxLength={300} multiline style={{ minHeight: 60, paddingTop: 10 }} />
            <Btn small title={t('save')} onPress={() => save({ about: about.trim() })} style={{ marginTop: 8, alignSelf: 'flex-start' }} />
          </View>
        </View>
      )}
    </Card>
  );
}

/** Organizador: pedidos de quem quer entrar no grupo. */
export function JoinRequests() {
  const g = useG();
  const { t, lang } = useI18n();
  const c = useColors();
  const toast = useToast();
  const list = useJoinRequests(g.gid, g.isAdmin);
  const [busy, setBusy] = useState<string | null>(null);
  if (!list.length) return null;

  const answer = async (uid: string, status: 'approved' | 'rejected') => {
    setBusy(uid);
    await reviewJoinRequest(g.gid, uid, status).catch(() => toast(t('saveError')));
    setBusy(null);
  };

  return (
    <Card style={{ borderColor: c.orange, borderWidth: 2 }}>
      <H2>
        {t('joinRequestsTitle')} ({list.length})
      </H2>
      {list.map((r) => (
        <View key={r.uid} style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: c.line, gap: 8 }}>
          <Row style={{ flexWrap: 'nowrap' }}>
            <Avatar name={r.name} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.ink, fontWeight: '700', fontSize: 16 }}>{r.name}</Text>
              {!!(r.pos || r.team) && <Text style={{ color: c.mut, fontSize: 13 }}>{[posLabel(r.pos, t), teamLabel(r.team, lang)].filter(Boolean).join(' · ')}</Text>}
            </View>
          </Row>
          {!!r.note && <P style={{ fontStyle: 'italic' }}>“{r.note}”</P>}
          <Row>
            <Btn small kind="accent" title={t('reqAccept')} loading={busy === r.uid} onPress={() => answer(r.uid, 'approved')} />
            <Btn small kind="ghost" title={t('reqDecline')} disabled={busy === r.uid} onPress={() => answer(r.uid, 'rejected')} />
          </Row>
        </View>
      ))}
    </Card>
  );
}
