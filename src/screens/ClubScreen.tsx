import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import * as Location from 'expo-location';
import type { User } from 'firebase/auth';
import { removeFromClub, saveChallengeResult, setCaptain, setChallengeGoing, setChallengeStatus, updateClub, useChallengeRsvps, useChallenges, useClub, deleteClub } from '../clubs';
import { geoFields } from '../data';
import { useI18n } from '../i18n';
import type { Challenge, Club, Member } from '../types';
import { teamLabel } from '../teams';
import { Avatar, Btn, Card, Chip, Field, H1, H2, P, Row, Stepper, useColors, useToast, brand } from '../ui';
import { posLabel } from './PlayerFields';
import { FormatPicker } from './common';

export const recordText = (r: Club['record'] | undefined, t: ReturnType<typeof useI18n>['t']) => t('recordShort', { w: r?.w ?? 0, d: r?.d ?? 0, l: r?.l ?? 0 });

/** Time fixo: elenco, código de convite, amistosos e configurações do capitão. */
export function ClubScreen({ user, cid, onBack, onChallenge }: { user: User; cid: string; onBack: () => void; onChallenge: (cid: string) => void }) {
  const { t } = useI18n();
  const c = useColors();
  const toast = useToast();
  const ins = useSafeAreaInsets();
  const { club, members } = useClub(cid);
  const challenges = useChallenges(cid);
  const [sure, setSure] = useState<string | null>(null);
  const [now] = useState(() => Date.now());
  const me = user.uid;

  if (club === undefined) return <ActivityIndicator style={{ marginTop: 80 }} />;
  if (club === null)
    return (
      <View style={{ padding: 24, paddingTop: ins.top + 40 }}>
        <P muted>{t('clubGone')}</P>
        <Btn title={t('myGroups')} onPress={onBack} style={{ marginTop: 12, alignSelf: 'flex-start' }} />
      </View>
    );

  const captain = club.captains.includes(me);
  const owner = club.ownerId === me;
  const nameOf = (u: string) => members[u]?.name ?? '—';
  const upcoming = challenges.filter((x) => (x.status === 'pending' || x.status === 'accepted') && (x.when > now - 3 * 3600e3 || (x.status === 'accepted' && x.fromScore === undefined)));
  const past = challenges.filter((x) => !upcoming.includes(x)).reverse();
  const run = (fn: () => Promise<unknown>, ok?: string) =>
    fn()
      .then(() => ok && toast(ok))
      .catch(() => toast(t('saveError')));

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
      <View style={{ backgroundColor: '#14213D', paddingTop: ins.top + 14, paddingBottom: 22, paddingHorizontal: 20 }}>
        <Pressable accessibilityRole="button" onPress={onBack} style={{ paddingVertical: 6 }}>
          <Text style={{ color: '#fff', fontWeight: '700' }}>‹ {t('myGroups')}</Text>
        </Pressable>
        <H1 color="#fff">🛡️ {club.name}</H1>
        <P style={{ color: '#ffffffc0' }}>
          {[club.city, t('formatLabel', { n: club.format }), recordText(club.record, t)].filter(Boolean).join(' · ')}
        </P>
      </View>
      <View style={{ padding: 16, maxWidth: 640, width: '100%', alignSelf: 'center' }}>
        <Card style={{ backgroundColor: brand.green, borderColor: brand.green }}>
          <Text style={{ color: '#ffffffd0' }}>{t('clubShareCode')}</Text>
          <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>
            <Text selectable style={{ color: '#fff', fontSize: 30, fontWeight: '800', letterSpacing: 4 }}>
              {club.code}
            </Text>
            <Btn small kind="accent" title={t('copy')} onPress={() => Clipboard.setStringAsync(club.code).then(() => toast(t('copied')))} />
          </Row>
        </Card>

        <Card>
          <H2>⚔️ {t('friendlies')}</H2>
          {captain && <Btn kind="accent" title={t('challengeTeam')} onPress={() => onChallenge(cid)} style={{ marginTop: 6, alignSelf: 'flex-start' }} />}
          {!upcoming.length && !past.length && <P muted style={{ marginTop: 10 }}>{t('noFriendlies')}</P>}
          {upcoming.map((x) => (
            <ChallengeCard key={x.id} ch={x} club={club} me={me} myName={members[me]?.name || user.displayName || '?'} captain={captain} run={run} now={now} />
          ))}
          {past.length > 0 && <Text style={{ color: c.ink, fontWeight: '800', marginTop: 16 }}>{t('history')}</Text>}
          {past.slice(0, 20).map((x) => (
            <ChallengeCard key={x.id} ch={x} club={club} me={me} myName={members[me]?.name || '?'} captain={captain} run={run} now={now} compact />
          ))}
        </Card>

        <Card>
          <H2>{t('squadList', { n: club.members.length })}</H2>
          {club.members
            .slice()
            .sort((a, b) => nameOf(a).localeCompare(nameOf(b)))
            .map((u) => (
              <MemberRow key={u} u={u} m={members[u]} club={club} me={me} captain={captain} run={run} />
            ))}
        </Card>

        {captain && <ClubSettings club={club} run={run} />}

        <Card>
          {owner ? (
            <Btn
              kind="danger"
              title={sure === 'del' ? t('tapAgain') : t('deleteClub')}
              onPress={() => (sure === 'del' ? run(() => deleteClub(club)).then(onBack) : setSure('del'))}
            />
          ) : (
            <Btn
              kind="danger"
              title={sure === 'leave' ? t('tapAgain') : t('leaveClub')}
              onPress={() => (sure === 'leave' ? run(() => removeFromClub(cid, me)).then(onBack) : setSure('leave'))}
            />
          )}
        </Card>
      </View>
    </ScrollView>
  );
}

type Run = (fn: () => Promise<unknown>, ok?: string) => Promise<unknown>;

function MemberRow({ u, m, club, me, captain, run }: { u: string; m?: Member; club: Club; me: string; captain: boolean; run: Run }) {
  const { t, lang } = useI18n();
  const c = useColors();
  const isCap = club.captains.includes(u);
  const info = [posLabel(m?.pos, t), teamLabel(m?.team, lang)].filter(Boolean).join(' · ');
  return (
    <View style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: c.line, gap: 6 }}>
      <Row style={{ flexWrap: 'nowrap' }}>
        <Avatar name={m?.name ?? '?'} />
        <Text style={{ flex: 1, color: c.ink, fontWeight: '600', fontSize: 16 }}>
          {m?.name ?? '—'}
          {u === me ? ` (${t('you')})` : ''}
          {isCap ? ` · ${t('captain')}` : ''}
          {info ? <Text style={{ color: c.mut, fontWeight: '400', fontSize: 13 }}>{'\n' + info}</Text> : null}
        </Text>
      </Row>
      {captain && u !== club.ownerId && u !== me && (
        <Row style={{ paddingLeft: 44 }}>
          <Btn small kind="ghost" title={isCap ? t('removeCaptain') : t('makeCaptain')} onPress={() => run(() => setCaptain(club.id, u, !isCap))} />
          <Btn small kind="ghost" title={t('remove')} onPress={() => run(() => removeFromClub(club.id, u))} />
        </Row>
      )}
    </View>
  );
}

function ChallengeCard({
  ch,
  club,
  me,
  myName,
  captain,
  run,
  now,
  compact,
}: {
  ch: Challenge;
  club: Club;
  me: string;
  myName: string;
  captain: boolean;
  run: Run;
  now: number;
  compact?: boolean;
}) {
  const { t, locale } = useI18n();
  const c = useColors();
  const rsvps = useChallengeRsvps(ch.status === 'accepted' && !compact ? ch.id : null);
  const [score, setScore] = useState<[number, number] | null>(null);
  const isFrom = ch.fromId === club.id;
  const other = isFrom ? ch.toName : ch.fromName;
  const started = ch.when <= now;
  const mine = rsvps.find((r) => r.uid === me);
  const goingMine = rsvps.filter((r) => r.going && r.cid === club.id);
  const goingOther = rsvps.filter((r) => r.going && r.cid !== club.id);
  const hasScore = typeof ch.fromScore === 'number' && typeof ch.toScore === 'number';
  const s = score ?? [ch.fromScore ?? 0, ch.toScore ?? 0];
  const tone = ch.status === 'accepted' ? 'ok' : ch.status === 'pending' ? 'warn' : 'mut';
  const statusLabel =
    ch.status === 'pending' ? (isFrom ? t('chWaiting') : t('chIncoming')) : ch.status === 'accepted' ? t('chAccepted') : ch.status === 'declined' ? t('chDeclined') : t('chCancelled');

  return (
    <View style={{ borderWidth: 1, borderColor: c.line, borderRadius: 14, padding: 12, marginTop: 10, gap: 6, backgroundColor: c.bg }}>
      <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
        <Text style={{ color: c.ink, fontWeight: '800', fontSize: 16, flex: 1 }}>
          {ch.fromName} {hasScore ? `${ch.fromScore} x ${ch.toScore}` : 'x'} {ch.toName}
        </Text>
        <Chip label={statusLabel} tone={tone} />
      </Row>
      <P muted>
        📅 {new Date(ch.when).toLocaleString(locale, { weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
        {ch.place ? `  ·  📍 ${ch.place}` : ''}
      </P>
      {!compact && !!ch.note && <P style={{ fontStyle: 'italic' }}>“{ch.note}”</P>}

      {!compact && ch.status === 'pending' && captain && !isFrom && (
        <Row>
          <Btn small kind="accent" title={t('reqAccept')} onPress={() => run(() => setChallengeStatus(ch.id, 'accepted'))} />
          <Btn small kind="ghost" title={t('reqDecline')} onPress={() => run(() => setChallengeStatus(ch.id, 'declined'))} />
        </Row>
      )}
      {!compact && ch.status === 'pending' && captain && isFrom && (
        <Btn small kind="ghost" title={t('chCancel')} onPress={() => run(() => setChallengeStatus(ch.id, 'cancelled'))} style={{ alignSelf: 'flex-start' }} />
      )}

      {!compact && ch.status === 'accepted' && (
        <>
          <P muted>
            {t('chGoingCount', { a: club.name, n: goingMine.length, b: other, m: goingOther.length })}
          </P>
          {!!goingMine.length && <P>{goingMine.map((r) => r.name).join(', ')}</P>}
          {!started && (
            <Row>
              <Btn small kind={mine?.going ? 'primary' : 'ghost'} title={`✅ ${t('imIn')}`} onPress={() => run(() => setChallengeGoing(ch.id, me, club.id, myName, true))} />
              <Btn small kind={mine && !mine.going ? 'primary' : 'ghost'} title={t('imOut')} onPress={() => run(() => setChallengeGoing(ch.id, me, club.id, myName, false))} />
            </Row>
          )}
          {captain && started && (
            <View style={{ gap: 6, marginTop: 4 }}>
              <Text style={{ color: c.ink, fontWeight: '700' }}>{t('chScore')}</Text>
              <Row style={{ justifyContent: 'space-between' }}>
                <P>{ch.fromName}</P>
                <Stepper value={s[0]} min={0} max={99} onChange={(v) => setScore([v, s[1]])} />
              </Row>
              <Row style={{ justifyContent: 'space-between' }}>
                <P>{ch.toName}</P>
                <Stepper value={s[1]} min={0} max={99} onChange={(v) => setScore([s[0], v])} />
              </Row>
              <Btn small title={t('saveResult')} onPress={() => run(() => saveChallengeResult(ch.id, me, s[0], s[1]), t('saved'))} style={{ alignSelf: 'flex-start' }} />
            </View>
          )}
          {captain && !started && <Btn small kind="ghost" title={t('chCancel')} onPress={() => run(() => setChallengeStatus(ch.id, 'cancelled'))} style={{ alignSelf: 'flex-start' }} />}
        </>
      )}
    </View>
  );
}

function ClubSettings({ club, run }: { club: Club; run: Run }) {
  const { t } = useI18n();
  const c = useColors();
  const [f, setF] = useState({ name: club.name, city: club.city, about: club.about ?? '', format: club.format });
  const [busy, setBusy] = useState(false);
  const here = async () => {
    setBusy(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') throw new Error('denied');
      const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      await run(() => updateClub(club.id, geoFields(p.coords.latitude, p.coords.longitude)), t('saved'));
    } catch {
      /* sem permissão */
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card>
      <H2>{t('settings')}</H2>
      <Field label={t('clubName')} value={f.name} onChangeText={(name) => setF({ ...f, name })} maxLength={40} />
      <Field label={t('clubCity')} value={f.city} onChangeText={(city) => setF({ ...f, city })} maxLength={60} />
      <FormatPicker value={f.format} onChange={(format) => setF({ ...f, format })} />
      <Field label={t('aboutLabel')} placeholder={t('clubAboutPh')} value={f.about} onChangeText={(about) => setF({ ...f, about })} maxLength={300} multiline style={{ minHeight: 60, paddingTop: 10 }} />
      <Btn
        title={t('save')}
        onPress={() => run(() => updateClub(club.id, { name: f.name.trim() || club.name, city: f.city.trim(), about: f.about.trim(), format: f.format }), t('saved'))}
        style={{ marginTop: 12, alignSelf: 'flex-start' }}
      />
      <Row style={{ justifyContent: 'space-between', marginTop: 18, flexWrap: 'nowrap' }}>
        <View style={{ flex: 1 }}>
          <P>{t('clubOpen')}</P>
          <P muted>{t('clubOpenHint')}</P>
        </View>
        <Switch accessibilityLabel={t('clubOpen')} value={!!club.open} onValueChange={(v) => {
            run(() => updateClub(club.id, { open: v }));
          }} trackColor={{ true: brand.green }} />
      </Row>
      {!!club.open && (
        <View style={{ marginTop: 10 }}>
          <P muted style={{ color: club.geo ? c.ok : c.warn }}>{club.geo ? t('placeSet') : t('clubPlaceMissing')}</P>
          <Btn small kind="ghost" title={t('placeHere')} loading={busy} onPress={here} style={{ marginTop: 6, alignSelf: 'flex-start' }} />
        </View>
      )}
    </Card>
  );
}
