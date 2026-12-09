import React, { useState } from 'react';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { deleteGroup, leaveGroup, removeMember, setAdmin, clearRating, setRating, updateGroup } from '../data';
import { posLabel } from './PlayerFields';
import type { Key } from '../i18n';
import { teamLabel } from '../teams';
import { useI18n } from '../i18n';
import { Avatar, Btn, Card, Field, H2, P, Row, Stepper, useColors, useToast, brand } from '../ui';
import { useG } from './GroupScreen';
import { usePeopleNav } from '../peopleNav';
import { FormatPicker } from './common';
import { JoinRequests, OpenGroupSettings } from './OpenGroupSettings';

const SRC: Record<'organiser' | 'self' | 'default', Key> = { organiser: 'levelSrcOrg', self: 'levelSrcSelf', default: 'levelSrcDefault' };

export function GroupTab() {
  const g = useG();
  const { t, lang } = useI18n();
  const c = useColors();
  const nav = usePeopleNav();
  const toast = useToast();
  const memberInfo = (u: string) => [posLabel(g.members[u]?.pos, t), teamLabel(g.members[u]?.team, lang)].filter(Boolean).join(' · ');
  const [f, setF] = useState({
    name: g.group.name,
    location: g.group.location,
    payInfo: g.group.payInfo,
    currency: g.group.currency,
    price: String(g.group.price ?? ''),
    spots: String(g.group.spots ?? 14),
    format: g.group.format ?? 7,
  });
  const [sure, setSure] = useState<string | null>(null);


  const run = async (fn: () => Promise<unknown>, ok = t('saved')) => {
    try {
      await fn();
      toast(ok);
    } catch {
      toast(t('saveError'));
    }
  };

  const saveGroup = () =>
    run(() =>
      updateGroup(g.gid, {
        name: f.name.trim() || g.group.name,
        location: f.location.trim(),
        payInfo: f.payInfo.trim(),
        currency: f.currency.trim().toUpperCase() || 'AUD',
        price: Number(f.price.replace(',', '.')) || 0,
        spots: Number(f.spots) || 14,
        format: f.format,
      }),
    );

  const ids = Object.keys(g.members).sort((a, b) => g.nameOf(a).localeCompare(g.nameOf(b)));
  const isOwner = (u: string) => g.group.ownerId === u;

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40, maxWidth: 720, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
      <Card style={{ backgroundColor: brand.green, borderColor: brand.green }}>
        <Text style={{ color: '#ffffffd0' }}>{t('shareCode')}</Text>
        <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>
          <Text selectable style={{ color: '#fff', fontSize: 34, fontWeight: '800', letterSpacing: 4 }}>
            {g.group.code}
          </Text>
          <Btn
            small
            kind="accent"
            title={t('copy')}
            onPress={async () => {
              await Clipboard.setStringAsync(g.group.code);
              toast(t('copied'));
            }}
          />
        </Row>
      </Card>

      {isOwner(g.me) && (
        <View style={{ gap: 6, marginBottom: 12 }}>
          <Btn
            small
            kind="danger"
            title={sure === 'deleteGroup' ? t('deleteGroupConfirm') : t('deleteGroup')}
            onPress={() => (sure === 'deleteGroup' ? deleteGroup(g.gid).then(g.onExit, () => toast(t('saveError'))) : setSure('deleteGroup'))}
          />
          <Text style={{ color: c.mut, fontSize: 12 }}>{t('deleteGroupHint')}</Text>
        </View>
      )}
      {g.isAdmin && <JoinRequests />}

      {g.isAdmin && (
        <Card>
          <H2>{t('settings')}</H2>
          <P muted>{t('adminOnly')}</P>
          <Field label={t('groupName')} value={f.name} onChangeText={(v) => setF({ ...f, name: v })} maxLength={60} />
          <Field label={t('location')} value={f.location} onChangeText={(v) => setF({ ...f, location: v })} maxLength={160} />
          <Field label={t('payInfo')} value={f.payInfo} onChangeText={(v) => setF({ ...f, payInfo: v })} maxLength={200} multiline style={{ minHeight: 60, paddingTop: 10 }} />
          <FormatPicker value={f.format} onChange={(n) => setF({ ...f, format: n, spots: String(n * 2) })} />
          <Row style={{ alignItems: 'flex-start' }}>
            <View style={{ flex: 1, minWidth: 90 }}>
              <Field label={t('currency')} value={f.currency} onChangeText={(v) => setF({ ...f, currency: v })} maxLength={3} autoCapitalize="characters" />
            </View>
            <View style={{ flex: 1, minWidth: 90 }}>
              <Field label={t('defaultPrice')} value={f.price} onChangeText={(v) => setF({ ...f, price: v })} keyboardType="decimal-pad" />
            </View>
            <View style={{ flex: 1, minWidth: 90 }}>
              <Field label={t('defaultSpots')} value={f.spots} onChangeText={(v) => setF({ ...f, spots: v })} keyboardType="number-pad" />
            </View>
          </Row>
          <Btn title={t('save')} onPress={saveGroup} style={{ marginTop: 12, alignSelf: 'flex-start' }} />
          <Row style={{ justifyContent: 'space-between', marginTop: 18, flexWrap: 'nowrap' }}>
            <View style={{ flex: 1 }}>
              <P>{t('playersCanScore')}</P>
              <P muted>{t('playersCanScoreHint')}</P>
            </View>
            <Switch
              value={g.group.playersCanScore !== false}
              onValueChange={(v) => run(() => updateGroup(g.gid, { playersCanScore: v }))}
              trackColor={{ true: brand.green }}
            />
          </Row>
        </Card>
      )}

      {g.isAdmin && <OpenGroupSettings />}

      <Card>
        <H2>{g.isAdmin ? t('levelsTitle') : t('members', { n: ids.length })}</H2>
        {g.isAdmin && <P muted>{t('levelsHint')}</P>}
        {ids.map((u) => {
          const adm = g.group.admins.includes(u);
          return (
            <View key={u} style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: c.line, gap: 8 }}>
              <Row style={{ flexWrap: 'nowrap' }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityHint={t('openProfile')}
                  disabled={u === g.me}
                  onPress={() => nav.openPerson(u, g.nameOf(u))}
                  style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}
                >
                  <Avatar name={g.nameOf(u)} />
                  <Text style={{ flex: 1, color: c.ink, fontWeight: '600', fontSize: 16 }}>
                  {g.nameOf(u)}
                  {u === g.me ? ` (${t('you')})` : ''}
                  {adm ? ` · ${t('organiser')}` : ''}
                  {memberInfo(u) ? <Text style={{ color: c.mut, fontWeight: '400', fontSize: 13 }}>{'\n'}{memberInfo(u)}</Text> : null}
                  </Text>
                </Pressable>
                {g.isAdmin && <Stepper value={Math.round(g.ratingOf(u))} min={1} max={5} onChange={(v) => setRating(g.gid, u, v).catch(() => toast(t('saveError')))} />}
              </Row>
              {g.isAdmin && g.levels[u] && (
                <Row style={{ paddingLeft: 44, justifyContent: 'space-between' }}>
                  <Text style={{ color: c.mut, fontSize: 13, flex: 1 }}>
                    <Text style={{ color: c.ink, fontWeight: '700' }}>{t('levelInfo', { n: g.levels[u].level.toFixed(1) })}</Text>
                    {' · '}
                    {t('levelBase', { n: g.levels[u].base, src: t(SRC[g.levels[u].source]) })}
                    {g.levels[u].games ? ` · ${t(g.levels[u].games === 1 ? 'levelGame1' : 'levelGames', { d: (g.levels[u].delta >= 0 ? '+' : '') + g.levels[u].delta.toFixed(1), n: g.levels[u].games })}` : ''}
                  </Text>
                  {g.levels[u].source === 'organiser' && <Btn small kind="ghost" title={t('backToAuto')} onPress={() => run(() => clearRating(g.gid, u))} />}
                </Row>
              )}
              {g.isAdmin && u !== g.me && !isOwner(u) && (
                <Row style={{ paddingLeft: 44 }}>
                  <Btn small kind="ghost" title={adm ? t('removeAdmin') : t('makeAdmin')} onPress={() => run(() => setAdmin(g.gid, u, !adm))} />
                  <Btn
                    small
                    kind="danger"
                    title={sure === u ? t('confirmDelete') : t('removeMember')}
                    onPress={() => (sure === u ? run(() => removeMember(g.gid, u)).then(() => setSure(null)) : setSure(u))}
                  />
                </Row>
              )}
            </View>
          );
        })}
      </Card>

      <Row>
        {!isOwner(g.me) && (
          <Btn
            kind="danger"
            title={sure === 'leave' ? t('confirmDelete') : t('leaveGroup')}
            onPress={() => (sure === 'leave' ? leaveGroup(g.gid, g.me).then(g.onExit, () => toast(t('saveError'))) : setSure('leave'))}
          />
        )}
      </Row>
    </ScrollView>
  );
}
