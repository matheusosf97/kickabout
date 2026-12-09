// Barra de abas da tela inicial (Peladas · Conversas · Amigos · Buscar), perfil de uma pessoa e conversa direta.
import React, { useEffect, useState } from 'react';
import { FlatList, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Share, Switch, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import { User } from 'firebase/auth';
import {
  acceptFriend,
  addLink,
  cleanCode,
  deleteDm,
  ensureProfile,
  findByCode,
  isUnread,
  markDmRead,
  otherOf,
  pairId,
  removeFriend,
  reportDm,
  requestFriend,
  searchPeople,
  sendDm,
  setDiscoverable,
  useDmMessages,
  useDms,
  useFriendships,
  useProfile,
  type Dm,
  type DmMessage,
  type Friendship,
  type Profile,
} from '../people';
import { setBlocked, useMyPrefs } from '../data';
import { useI18n, type Key } from '../i18n';
import { usePeopleNav } from '../peopleNav';
import { Avatar, Btn, Card, H1, H2, P, Row, useColors, useToast, brand } from '../ui';

export type HomeTab = 'groups' | 'chats' | 'friends' | 'search';

export const myNameOf = (user: User, prefsName?: string) => prefsName || user.displayName || user.email?.split('@')[0] || 'Player';

function Badge({ n }: { n: number }) {
  if (!n) return null;
  return (
    <View style={{ position: 'absolute', top: -4, right: -10, backgroundColor: brand.orange, borderRadius: 9, minWidth: 18, height: 18, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>{n > 9 ? '9+' : n}</Text>
    </View>
  );
}

function TabBar({ tab, onTab, badges }: { tab: HomeTab; onTab: (t: HomeTab) => void; badges: Partial<Record<HomeTab, number>> }) {
  const { t } = useI18n();
  const c = useColors();
  const ins = useSafeAreaInsets();
  const items: { k: HomeTab; icon: string; label: Key }[] = [
    { k: 'groups', icon: '⚽', label: 'tabGroups' },
    { k: 'chats', icon: '💬', label: 'tabChats' },
    { k: 'friends', icon: '👥', label: 'tabFriends' },
    { k: 'search', icon: '🔍', label: 'tabSearch' },
  ];
  return (
    <View style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: c.line, backgroundColor: c.card, paddingBottom: Math.max(ins.bottom, 6), paddingTop: 6 }}>
      {items.map((it) => {
        const on = it.k === tab;
        return (
          <Pressable
            key={it.k}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={t(it.label) + (badges[it.k] ? ` (${badges[it.k]})` : '')}
            onPress={() => onTab(it.k)}
            style={{ flex: 1, alignItems: 'center', paddingVertical: 4 }}
          >
            <View>
              <Text style={{ fontSize: 20, opacity: on ? 1 : 0.55 }}>{it.icon}</Text>
              <Badge n={badges[it.k] ?? 0} />
            </View>
            <Text style={{ fontSize: 12, fontWeight: on ? '800' : '600', color: on ? brand.green : c.mut, marginTop: 2 }}>{t(it.label)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function HomeHeader({ title, name, onAccount }: { title: string; name: string; onAccount: () => void }) {
  const { t } = useI18n();
  const c = useColors();
  const ins = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: ins.top + 14, paddingBottom: 4, paddingHorizontal: 20, backgroundColor: c.bg }}>
      <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
        <Row style={{ gap: 8, flexWrap: 'nowrap' }}>
          <Image source={require('../../assets/logo.png')} style={{ width: 30, height: 30, borderRadius: 8 }} accessibilityIgnoresInvertColors />
          <Text style={{ color: c.ink, fontWeight: '800', fontSize: 17 }}>{t('appName')}</Text>
        </Row>
        <Pressable accessibilityRole="button" accessibilityLabel={t('myAccount')} onPress={onAccount} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={{ color: brand.green, fontWeight: '700' }}>{t('myAccount')}</Text>
          <Avatar name={name} size={32} />
        </Pressable>
      </Row>
      <View style={{ marginTop: 14 }}>
        <H1>{title}</H1>
      </View>
    </View>
  );
}

const page = { padding: 16, paddingBottom: 40, maxWidth: 640, width: '100%', alignSelf: 'center' } as const;

// Tela inicial com abas. A aba "Peladas" é a lista de grupos de sempre.
export function Home({
  user,
  tab,
  onTab,
  groups,
  onAccount,
  onExplore,
  onExploreClubs,
}: {
  user: User;
  tab: HomeTab;
  onTab: (t: HomeTab) => void;
  groups: React.ReactNode;
  onAccount: () => void;
  onExplore: () => void;
  onExploreClubs: () => void;
}) {
  const { t } = useI18n();
  const c = useColors();
  const nav = usePeopleNav();
  const me = user.uid;
  const prefs = useMyPrefs(me);
  const myName = myNameOf(user, prefs.name);
  const dms = useDms(me);
  const friendships = useFriendships(me);
  const blocked = prefs.blocked ?? [];
  const visibleDms = dms.filter((d) => !blocked.includes(otherOf(d.users, me)));
  const unread = visibleDms.filter((d) => isUnread(d, me)).length;
  const incoming = friendships.filter((f) => f.status === 'pending' && f.requestedBy !== me && !blocked.includes(f.requestedBy)).length;
  const teamKey = JSON.stringify(prefs.team ?? null);

  // perfil público (nome e código de amigo) sempre em dia com o nome da conta
  useEffect(() => {
    ensureProfile(me, myName, JSON.parse(teamKey)).catch(() => {});
  }, [me, myName, teamKey]);

  // link de convite: kickabout-play.web.app/?add=codigo abre o perfil da pessoa
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const code = new URLSearchParams(window.location.search).get('add');
    if (!code) return;
    window.history.replaceState(null, '', window.location.pathname);
    findByCode(code)
      .then((p) => {
        if (p && p.uid !== me) nav.openPerson(p.uid, p.name);
      })
      .catch(() => {});
  }, [me, nav]);

  const title: Record<HomeTab, Key> = { groups: 'tabGroups', chats: 'tabChats', friends: 'tabFriends', search: 'tabSearch' };
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ flex: 1 }}>
        {tab === 'groups' ? (
          groups
        ) : (
          <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled">
            <HomeHeader title={t(title[tab])} name={myName} onAccount={onAccount} />
            <View style={page}>
              {tab === 'chats' && <ChatsList me={me} dms={visibleDms} />}
              {tab === 'friends' && <FriendsList me={me} myName={myName} friendships={friendships} blocked={blocked} />}
              {tab === 'search' && <SearchPeople me={me} blocked={blocked} onExplore={onExplore} onExploreClubs={onExploreClubs} />}
            </View>
          </ScrollView>
        )}
      </View>
      <TabBar tab={tab} onTab={onTab} badges={{ chats: unread, friends: incoming }} />
    </View>
  );
}

function PersonRow({ name, sub, onPress, right, bold }: { name: string; sub?: string; onPress: () => void; right?: React.ReactNode; bold?: boolean }) {
  const c = useColors();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: c.line }}>
      <Avatar name={name} size={42} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: c.ink, fontSize: 16, fontWeight: bold ? '800' : '700' }} numberOfLines={1}>
          {name}
        </Text>
        {!!sub && (
          <Text style={{ color: bold ? c.ink : c.mut, fontSize: 14 }} numberOfLines={1}>
            {sub}
          </Text>
        )}
      </View>
      {right}
    </Pressable>
  );
}

function ChatsList({ me, dms }: { me: string; dms: Dm[] }) {
  const { t, locale } = useI18n();
  const nav = usePeopleNav();
  if (!dms.length)
    return (
      <Card>
        <P muted>{t('noChats')}</P>
      </Card>
    );
  return (
    <Card>
      {dms.map((d) => {
        const other = otherOf(d.users, me);
        const name = d.names?.[other] || '—';
        const un = isUnread(d, me);
        const when = d.last ? new Date(d.last.at).toLocaleString(locale, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
        return (
          <PersonRow
            key={d.id}
            name={name}
            bold={un}
            sub={d.last ? `${d.last.uid === me ? t('you') + ': ' : ''}${d.last.text}` : ''}
            onPress={() => nav.openChat(other, name)}
            right={
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <Text style={{ fontSize: 12, color: '#888' }}>{when}</Text>
                {un && <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: brand.orange }} />}
              </View>
            }
          />
        );
      })}
    </Card>
  );
}

function MyCode({ me }: { me: string }) {
  const { t } = useI18n();
  const toast = useToast();
  const p = useProfile(me);
  if (!p) return null;
  const link = addLink(p.handle);
  const share = async () => {
    if (Platform.OS === 'web') {
      await Clipboard.setStringAsync(link);
      toast(t('linkCopied'));
    } else await Share.share({ message: t('inviteText', { link }) }).catch(() => {});
  };
  return (
    <Card style={{ backgroundColor: brand.green, borderColor: brand.green }}>
      <Text style={{ color: '#ffffffd0' }}>{t('myCode')}</Text>
      <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>
        <Text selectable style={{ color: '#fff', fontSize: 30, fontWeight: '800', letterSpacing: 4 }}>
          {p.handle.toUpperCase()}
        </Text>
        <Btn small kind="accent" title={t('shareLink')} onPress={share} />
      </Row>
      <Text style={{ color: '#ffffffd0', marginTop: 6, fontSize: 13 }}>{t('myCodeHint')}</Text>
    </Card>
  );
}

function FriendsList({ me, myName, friendships, blocked }: { me: string; myName: string; friendships: Friendship[]; blocked: string[] }) {
  const { t } = useI18n();
  const toast = useToast();
  const nav = usePeopleNav();
  const nameOf = (f: Friendship) => f.names?.[otherOf(f.users, me)] || '—';
  const run = (p: Promise<unknown>) => p.catch(() => toast(t('saveError')));
  const visible = friendships.filter((f) => !blocked.includes(otherOf(f.users, me)));
  const incoming = visible.filter((f) => f.status === 'pending' && f.requestedBy !== me);
  const sent = visible.filter((f) => f.status === 'pending' && f.requestedBy === me);
  const friends = visible.filter((f) => f.status === 'accepted').sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  return (
    <>
      <MyCode me={me} />
      {!!incoming.length && (
        <Card>
          <H2>{t('friendRequests')}</H2>
          {incoming.map((f) => (
            <PersonRow
              key={f.id}
              name={nameOf(f)}
              onPress={() => nav.openPerson(otherOf(f.users, me), nameOf(f))}
              right={
                <Row style={{ gap: 6, flexWrap: 'nowrap' }}>
                  <Btn small title={t('accept')} onPress={() => run(acceptFriend(f.id, me, myName, f.names))} />
                  <Btn small kind="ghost" title={t('decline')} onPress={() => run(removeFriend(f.id))} />
                </Row>
              }
            />
          ))}
        </Card>
      )}
      <Card>
        <H2>{t('myFriends')}</H2>
        {!friends.length && <P muted>{t('noFriends')}</P>}
        {friends.map((f) => (
          <PersonRow
            key={f.id}
            name={nameOf(f)}
            onPress={() => nav.openPerson(otherOf(f.users, me), nameOf(f))}
            right={<Btn small kind="ghost" title="💬" onPress={() => nav.openChat(otherOf(f.users, me), nameOf(f))} />}
          />
        ))}
      </Card>
      {!!sent.length && (
        <Card>
          <H2>{t('sentRequests')}</H2>
          {sent.map((f) => (
            <PersonRow
              key={f.id}
              name={nameOf(f)}
              onPress={() => nav.openPerson(otherOf(f.users, me), nameOf(f))}
              right={<Btn small kind="ghost" title={t('cancelRequest')} onPress={() => run(removeFriend(f.id))} />}
            />
          ))}
        </Card>
      )}
    </>
  );
}

function SearchPeople({ me, blocked, onExplore, onExploreClubs }: { me: string; blocked: string[]; onExplore: () => void; onExploreClubs: () => void }) {
  const { t } = useI18n();
  const c = useColors();
  const nav = usePeopleNav();
  const [q, setQ] = useState('');
  const [res, setRes] = useState<{ q: string; list: Profile[] }>({ q: '', list: [] });
  const k = q.trim();
  useEffect(() => {
    if (k.length < 2) return;
    const id = setTimeout(async () => {
      const code = cleanCode(k);
      const [byCode, byName] = await Promise.all([code.length === 6 ? findByCode(k).catch(() => null) : null, searchPeople(k).catch(() => [] as Profile[])]);
      const list = [...(byCode ? [byCode] : []), ...byName.filter((p) => p.uid !== byCode?.uid)].filter((p) => p.uid !== me && !blocked.includes(p.uid));
      setRes({ q: k, list });
    }, 350);
    return () => clearTimeout(id);
  }, [k, me, blocked]);
  const results = k.length >= 2 && res.q === k ? res.list : null;
  return (
    <>
      <Card>
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder={t('searchPeople')}
          placeholderTextColor={c.mut}
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel={t('searchPeople')}
          style={{ borderWidth: 1.5, borderColor: c.line, borderRadius: 12, paddingHorizontal: 12, minHeight: 46, fontSize: 16, color: c.ink, backgroundColor: c.bg }}
        />
        <P muted style={{ marginTop: 8 }}>
          {t('searchHint')}
        </P>
        {results && !results.length && <P muted style={{ marginTop: 8 }}>{t('noResults')}</P>}
        {results?.map((p) => <PersonRow key={p.uid} name={p.name} sub={p.team?.name} onPress={() => nav.openPerson(p.uid, p.name)} />)}
      </Card>
      <Card>
        <H2>{t('alsoFind')}</H2>
        <Row>
          <Btn kind="ghost" title={t('exploreGroups')} onPress={onExplore} style={{ flexGrow: 1 }} />
          <Btn kind="ghost" title={t('findTeams')} onPress={onExploreClubs} style={{ flexGrow: 1 }} />
        </Row>
      </Card>
    </>
  );
}

function BackHeader({ title, onBack, onTitle }: { title: string; onBack: () => void; onTitle?: () => void }) {
  const { t } = useI18n();
  const c = useColors();
  const ins = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: ins.top + 10, paddingBottom: 10, paddingHorizontal: 16, backgroundColor: c.bg, borderBottomWidth: 1, borderBottomColor: c.line }}>
      <Pressable accessibilityRole="button" onPress={onBack} hitSlop={10}>
        <Text style={{ color: brand.green, fontWeight: '700', fontSize: 15 }}>‹ {t('back')}</Text>
      </Pressable>
      <Pressable disabled={!onTitle} onPress={onTitle} accessibilityRole={onTitle ? 'button' : undefined} accessibilityHint={onTitle ? t('openProfile') : undefined}>
        <Row style={{ marginTop: 8, gap: 10, flexWrap: 'nowrap' }}>
          <Avatar name={title} size={34} />
          <Text style={{ color: c.ink, fontSize: 20, fontWeight: '800', flexShrink: 1 }} numberOfLines={1}>
            {title}
          </Text>
        </Row>
      </Pressable>
    </View>
  );
}

// Perfil de uma pessoa: mandar mensagem, adicionar, bloquear.
export function PersonScreen({ user, uid, name, onBack }: { user: User; uid: string; name?: string; onBack: () => void }) {
  const { t } = useI18n();
  const c = useColors();
  const toast = useToast();
  const nav = usePeopleNav();
  const me = user.uid;
  const prefs = useMyPrefs(me);
  const myName = myNameOf(user, prefs.name);
  const p = useProfile(uid);
  const friendships = useFriendships(me);
  const f = friendships.find((x) => x.id === pairId(me, uid));
  const shown = p?.name || name || '—';
  const isBlocked = (prefs.blocked ?? []).includes(uid);
  const [sure, setSure] = useState(false);
  const run = (pr: Promise<unknown>, ok?: string) =>
    pr.then(
      () => ok && toast(ok),
      () => toast(t('saveError')),
    );
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <BackHeader title={shown} onBack={onBack} />
      <ScrollView contentContainerStyle={page}>
        <Card style={{ alignItems: 'center', gap: 8 }}>
          <Avatar name={shown} size={84} />
          <Text style={{ color: c.ink, fontSize: 22, fontWeight: '800', textAlign: 'center' }}>{shown}</Text>
          {!!p?.team?.name && <P muted>❤️ {p.team.name}</P>}
        </Card>
        {uid !== me && (
          <Card style={{ gap: 10 }}>
            {isBlocked ? (
              <>
                <P muted>{t('youBlocked')}</P>
                <Btn kind="ghost" title={t('unblock')} onPress={() => run(setBlocked(me, uid, false))} />
              </>
            ) : (
              <>
                <Btn title={t('sendMessage')} onPress={() => nav.openChat(uid, shown)} />
                {!f && <Btn kind="accent" title={t('addFriend')} onPress={() => run(requestFriend(me, myName, uid, shown), t('friendReqSent'))} />}
                {f?.status === 'pending' && f.requestedBy === me && <Btn kind="ghost" title={`${t('friendReqSent')} · ${t('cancelRequest')}`} onPress={() => run(removeFriend(f.id))} />}
                {f?.status === 'pending' && f.requestedBy !== me && (
                  <Row>
                    <Btn kind="accent" title={t('acceptRequest')} onPress={() => run(acceptFriend(f.id, me, myName, f.names))} style={{ flexGrow: 1 }} />
                    <Btn kind="ghost" title={t('decline')} onPress={() => run(removeFriend(f.id))} />
                  </Row>
                )}
                {f?.status === 'accepted' && (
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Text style={{ color: brand.green, fontWeight: '800', fontSize: 16 }}>{t('friendsCheck')}</Text>
                    <Btn small kind="ghost" title={sure ? t('confirmDelete') : t('unfriend')} onPress={() => (sure ? run(removeFriend(f.id)).then(() => setSure(false)) : setSure(true))} />
                  </Row>
                )}
                <Btn
                  kind="danger"
                  title={t('block')}
                  onPress={() => run(Promise.all([setBlocked(me, uid, true, shown), f ? removeFriend(f.id) : null]), t('blocked'))}
                />
              </>
            )}
          </Card>
        )}
      </ScrollView>
    </View>
  );
}

// Conversa direta entre duas pessoas (não precisa estar no mesmo grupo).
export function DmChat({ user, uid, name, onBack }: { user: User; uid: string; name?: string; onBack: () => void }) {
  const { t, locale, lang } = useI18n();
  const c = useColors();
  const toast = useToast();
  const nav = usePeopleNav();
  const me = user.uid;
  const prefs = useMyPrefs(me);
  const myName = myNameOf(user, prefs.name);
  const p = useProfile(uid);
  const pid = pairId(me, uid);
  const dms = useDms(me);
  const dm = dms.find((d) => d.id === pid);
  const exists = !!dm;
  const msgs = useDmMessages(pid, exists);
  const shown = p?.name || name || dm?.names?.[uid] || '—';
  const isBlocked = (prefs.blocked ?? []).includes(uid);
  const [text, setText] = useState('');
  const [sel, setSel] = useState<DmMessage | null>(null);
  const [orig, setOrig] = useState<Set<string>>(new Set());
  const lastAt = dm?.last?.at ?? 0;
  const unread = !!dm && isUnread(dm, me);

  useEffect(() => {
    if (unread) markDmRead(pid, me).catch(() => {});
  }, [pid, me, unread, lastAt]);

  const send = async () => {
    const v = text.trim();
    if (!v) return;
    setText('');
    try {
      await sendDm(me, myName, uid, shown, v, exists);
    } catch {
      setText(v);
      toast(t('cantMessage'));
    }
  };
  const act = async (fn: () => Promise<unknown>, ok?: string) => {
    setSel(null);
    try {
      await fn();
      if (ok) toast(ok);
    } catch {
      toast(t('saveError'));
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <BackHeader title={shown} onBack={onBack} onTitle={() => nav.openPerson(uid, shown)} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <FlatList
          inverted
          data={msgs}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: 12, gap: 8, flexGrow: 1, maxWidth: 720, width: '100%', alignSelf: 'center' }}
          renderItem={({ item: m }) => {
            const mine = m.uid === me;
            const tx = !mine && prefs.translateChat ? m.tr?.[lang] : undefined;
            const showOrig = !tx || orig.has(m.id);
            return (
              <Pressable
                onLongPress={() => setSel(m)}
                delayLongPress={350}
                accessibilityHint={t('holdHint')}
                style={{
                  alignSelf: mine ? 'flex-end' : 'flex-start',
                  maxWidth: '82%',
                  backgroundColor: mine ? brand.green : c.card,
                  borderColor: mine ? brand.green : c.line,
                  borderWidth: 1,
                  borderRadius: 14,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                }}
              >
                <Text style={{ color: mine ? '#fff' : c.ink, fontSize: 16 }}>{showOrig ? m.text : tx}</Text>
                {!!tx && (
                  <Pressable
                    accessibilityRole="button"
                    hitSlop={8}
                    onPress={() =>
                      setOrig((s) => {
                        const n = new Set(s);
                        if (n.has(m.id)) n.delete(m.id);
                        else n.add(m.id);
                        return n;
                      })
                    }
                  >
                    <Text style={{ color: c.mut, fontSize: 12, marginTop: 4 }}>🌐 {showOrig ? t('showTranslation') : `${t('translated')} · ${t('showOriginal')}`}</Text>
                  </Pressable>
                )}
                <Text style={{ fontSize: 11, color: mine ? '#ffffffb0' : c.mut, marginTop: 2, alignSelf: 'flex-end' }}>
                  {new Date(m.at).toLocaleString(locale, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                </Text>
              </Pressable>
            );
          }}
        />
        <Modal visible={!!sel} transparent animationType="fade" onRequestClose={() => setSel(null)}>
          <Pressable style={{ flex: 1, backgroundColor: '#0008', justifyContent: 'flex-end', padding: 16 }} onPress={() => setSel(null)}>
            {sel && (
              <Card style={{ gap: 8 }}>
                <H2>{t('msgOptions')}</H2>
                <P muted>“{sel.text.slice(0, 120)}”</P>
                {sel.uid !== me && <Btn kind="ghost" title={t('report')} onPress={() => act(() => reportDm(pid, sel, me), t('reported'))} />}
                {sel.uid !== me && <Btn kind="ghost" title={t('blockUser', { name: shown })} onPress={() => act(() => setBlocked(me, uid, true, shown), t('blocked'))} />}
                {sel.uid === me && <Btn kind="danger" title={t('deleteMsg')} onPress={() => act(() => deleteDm(pid, sel.id))} />}
                <Btn kind="ghost" title={t('cancel')} onPress={() => setSel(null)} style={{ borderWidth: 0 }} />
              </Card>
            )}
          </Pressable>
        </Modal>
        {isBlocked ? (
          <View style={{ padding: 14, borderTopWidth: 1, borderTopColor: c.line, backgroundColor: c.card, gap: 8 }}>
            <P muted>{t('youBlocked')}</P>
            <Btn kind="ghost" small title={t('unblock')} onPress={() => setBlocked(me, uid, false).catch(() => toast(t('saveError')))} />
          </View>
        ) : (
          <View style={{ flexDirection: 'row', gap: 8, padding: 10, borderTopWidth: 1, borderTopColor: c.line, backgroundColor: c.card }}>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder={t('typeMessage')}
              placeholderTextColor={c.mut}
              maxLength={1000}
              multiline
              accessibilityLabel={t('typeMessage')}
              style={{ flex: 1, borderWidth: 1.5, borderColor: c.line, borderRadius: 12, paddingHorizontal: 12, paddingTop: 10, minHeight: 46, maxHeight: 120, fontSize: 16, color: c.ink, backgroundColor: c.bg }}
            />
            <Btn title={t('send')} onPress={send} disabled={!text.trim()} />
          </View>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

// Configurações de pessoas em "Minha conta"
export function PeopleSettings({ uid }: { uid: string }) {
  const { t } = useI18n();
  const toast = useToast();
  const p = useProfile(uid);
  if (!p) return null;
  return (
    <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap', marginTop: 10 }}>
      <View style={{ flex: 1 }}>
        <P>{t('showInSearch')}</P>
        <P muted>{t('showInSearchHint')}</P>
      </View>
      <Switch
        accessibilityLabel={t('showInSearch')}
        value={p.discoverable}
        onValueChange={(v) => setDiscoverable(uid, v).catch(() => toast(t('saveError')))}
        trackColor={{ true: brand.green }}
      />
    </Row>
  );
}
