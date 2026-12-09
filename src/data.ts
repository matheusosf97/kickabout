import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  startAt,
  endAt,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { distanceBetween, geohashForLocation, geohashQueryBounds } from 'geofire-common';
import { deleteUser, User } from 'firebase/auth';
import { db, storage } from './firebase';
import type { Contrib, Expense, FavTeam, Game, Group, JoinRequest, Member, Message, Position, PublicGroup, Rsvp, PayStatus, Squad } from './types';
import type { Ratings } from './skill';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const makeCode = () => Array.from({ length: 6 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');

// ---------- leitura em tempo real ----------

export function useMyGroups(uid: string | undefined) {
  const [groups, setGroups] = useState<Group[] | null>(null);
  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      query(collection(db, 'groups'), where('members', 'array-contains', uid)),
      (q) => setGroups(q.docs.map((d) => ({ ...(d.data() as Group), id: d.id }))),
      () => setGroups([]),
    );
  }, [uid]);
  return groups;
}

export function useGroup(gid: string) {
  const [group, setGroup] = useState<Group | null>(null);
  const [members, setMembers] = useState<Record<string, Member>>({});
  const [games, setGames] = useState<Game[]>([]);
  useEffect(() => {
    const u1 = onSnapshot(doc(db, 'groups', gid), (s) => setGroup(s.exists() ? { ...(s.data() as Group), id: s.id } : null));
    const u2 = onSnapshot(collection(db, 'groups', gid, 'members'), (q) => {
      const m: Record<string, Member> = {};
      q.docs.forEach((d) => (m[d.id] = { ...(d.data() as Member), uid: d.id }));
      setMembers(m);
    });
    const u3 = onSnapshot(query(collection(db, 'groups', gid, 'games'), orderBy('when', 'asc')), (q) =>
      setGames(q.docs.map((d) => fromStoredGame(d.id, d.data()))),
    );
    return () => {
      u1();
      u2();
      u3();
    };
  }, [gid]);
  return { group, members, games };
}

export function useRsvps(gid: string, gameId: string | null) {
  // guarda junto o jogo a que a lista pertence, para não mostrar a lista do jogo anterior
  const [state, setState] = useState<{ key: string; rsvps: Record<string, Rsvp> }>({ key: '', rsvps: {} });
  const key = `${gid}/${gameId}`;
  useEffect(() => {
    if (!gameId) return;
    return onSnapshot(collection(db, 'groups', gid, 'games', gameId, 'rsvps'), (q) => {
      const r: Record<string, Rsvp> = {};
      q.docs.forEach((d) => (r[d.id] = { ...(d.data() as Rsvp), uid: d.id }));
      setState({ key: `${gid}/${gameId}`, rsvps: r });
    });
  }, [gid, gameId]);
  return gameId && state.key === key ? state.rsvps : {};
}

export function useRatings(gid: string, isAdmin: boolean) {
  const [ratings, setRatings] = useState<Ratings>({});
  useEffect(() => {
    if (!isAdmin) return;
    return onSnapshot(
      doc(db, 'groups', gid, 'private', 'ratings'),
      (s) => setRatings((s.data() as Ratings) ?? {}),
      () => {},
    );
  }, [gid, isAdmin]);
  return ratings;
}

export function useMessages(gid: string) {
  const [msgs, setMsgs] = useState<Message[]>([]);
  useEffect(
    () =>
      onSnapshot(query(collection(db, 'groups', gid, 'messages'), orderBy('at', 'desc'), limit(200)), (q) =>
        setMsgs(q.docs.map((d) => ({ ...(d.data() as Message), id: d.id }))),
      ),
    [gid],
  );
  return msgs;
}

export function useMyPrefs(uid: string) {
  const [prefs, setPrefs] = useState<{ notifyChat?: boolean; translateChat?: boolean; blocked?: string[]; team?: FavTeam | null; pos?: Position | null; selfLevel?: number | null; name?: string; blockedNames?: Record<string, string>; appAdmin?: boolean; pro?: ProStatus; ownedGroups?: number }>({});
  useEffect(() => onSnapshot(doc(db, 'users', uid), (s) => setPrefs((s.data() as any) ?? {}), () => {}), [uid]);
  return prefs;
}
// o nome fica guardado junto para a lista de bloqueados em "Minha conta" (fora de qualquer grupo)
export const setBlocked = (uid: string, other: string, on: boolean, name?: string) =>
  setDoc(
    doc(db, 'users', uid),
    { blocked: on ? arrayUnion(other) : arrayRemove(other), blockedNames: { [other]: on ? (name ?? '') : deleteField() } },
    { merge: true },
  );
export const deleteMessage = (gid: string, id: string) => deleteDoc(doc(db, 'groups', gid, 'messages', id));
export const reportMessage = (gid: string, m: Message, by: string) =>
  addDoc(collection(db, 'groups', gid, 'reports'), { msgId: m.id, text: m.text, reportedUid: m.uid, by, at: Date.now() });
export const setTranslateChat = (uid: string, on: boolean) => setDoc(doc(db, 'users', uid), { translateChat: on }, { merge: true });
export const setNotifyChat = (uid: string, on: boolean) => setDoc(doc(db, 'users', uid), { notifyChat: on }, { merge: true });

// ---------- escrita ----------

// perfil de jogador: time do coração, posição e autoavaliação.
// Fica em users/{uid} e é copiado para o membro em cada grupo, para a galera (e o sorteio) ver.
export interface PlayerProfile {
  name?: string;
  team?: FavTeam | null;
  pos?: Position | null;
  selfLevel?: number | null;
}
const PROFILE_KEYS = ['team', 'pos', 'selfLevel'] as const;
const present = (p: Omit<PlayerProfile, 'name'>) => Object.fromEntries(PROFILE_KEYS.filter((k) => p[k] != null).map((k) => [k, p[k]]));

export async function saveUserName(uid: string, name: string, profile: PlayerProfile = {}) {
  await setDoc(doc(db, 'users', uid), { name, ...present(profile) }, { merge: true });
}

async function myProfile(uid: string): Promise<Record<string, unknown>> {
  const s = await getDoc(doc(db, 'users', uid)).catch(() => null);
  return present((s?.data() ?? {}) as PlayerProfile);
}

/** Muda campos do perfil (null apaga) no usuário e em todos os grupos dele. */
export async function setMyProfile(uid: string, patch: PlayerProfile) {
  const data = Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, v == null ? deleteField() : v]));
  await setDoc(doc(db, 'users', uid), data, { merge: true });
  const groups = await getDocs(query(collection(db, 'groups'), where('members', 'array-contains', uid)));
  await Promise.all(groups.docs.map((g) => updateDoc(doc(db, 'groups', g.id, 'members', uid), data).catch(() => {})));
  const clubs = await getDocs(query(collection(db, 'clubs'), where('members', 'array-contains', uid))).catch(() => null);
  await Promise.all((clubs?.docs ?? []).map((c) => updateDoc(doc(db, 'clubs', c.id, 'members', uid), data).catch(() => {})));
}

export async function createGroup(uid: string, name: string, g: Partial<Group>) {
  const gref = doc(collection(db, 'groups'));
  const code = makeCode();
  const batch = writeBatch(db);
  batch.set(gref, {
    name: g.name ?? '',
    location: g.location ?? '',
    payInfo: g.payInfo ?? '',
    currency: g.currency ?? 'AUD',
    price: g.price ?? 0,
    spots: g.spots ?? 14,
    format: g.format ?? 7,
    ownerId: uid,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    admins: [uid],
    members: [uid],
    code,
  });
  batch.set(doc(db, 'codes', code), { gid: gref.id });
  batch.set(doc(db, 'groups', gref.id, 'members', uid), { name, joinedAt: Date.now(), ...(await myProfile(uid)) });
  await batch.commit();
  return gref.id;
}

export async function joinGroup(uid: string, name: string, code: string): Promise<string | null> {
  const c = await getDoc(doc(db, 'codes', code.trim().toUpperCase()));
  if (!c.exists()) return null;
  const gid = (c.data() as { gid: string }).gid;
  await updateDoc(doc(db, 'groups', gid), { members: arrayUnion(uid), joinCode: code.trim().toUpperCase() });
  await setDoc(doc(db, 'groups', gid, 'members', uid), { name, joinedAt: Date.now(), ...(await myProfile(uid)) }, { merge: true });
  return gid;
}

// ---------- grupos abertos ----------

/** Busca grupos abertos num raio (km) a partir de um ponto, do mais perto ao mais longe. */
export async function searchNearby(lat: number, lng: number, radiusKm: number): Promise<PublicGroup[]> {
  const center: [number, number] = [lat, lng];
  const bounds = geohashQueryBounds(center, radiusKm * 1000);
  const snaps = await Promise.all(bounds.map(([a, b]) => getDocs(query(collection(db, 'publicGroups'), orderBy('geohash'), startAt(a), endAt(b), limit(100)))));
  const seen = new Map<string, PublicGroup>();
  for (const snap of snaps)
    for (const d of snap.docs) {
      const g = { id: d.id, ...(d.data() as Omit<PublicGroup, 'id'>) };
      const km = distanceBetween([g.lat, g.lng], center);
      if (km <= radiusKm) seen.set(d.id, { ...g, distanceKm: km });
    }
  return [...seen.values()].sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
}

/** Sem localização: os grupos abertos atualizados mais recentemente. */
export async function recentPublicGroups(): Promise<PublicGroup[]> {
  const snap = await getDocs(query(collection(db, 'publicGroups'), orderBy('updatedAt', 'desc'), limit(50)));
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PublicGroup, 'id'>) }));
}

export const geoFields = (lat: number, lng: number) => ({ geo: { lat, lng }, geohash: geohashForLocation([lat, lng], 9) });

/** Entrar direto num grupo de entrada livre. */
export async function joinOpenGroup(uid: string, name: string, gid: string) {
  await updateDoc(doc(db, 'groups', gid), { members: arrayUnion(uid) });
  await setDoc(doc(db, 'groups', gid, 'members', uid), { name, joinedAt: Date.now(), ...(await myProfile(uid)) }, { merge: true });
}

/** Pedir para entrar (o organizador aceita ou recusa). */
export async function requestJoin(uid: string, name: string, gid: string, note: string) {
  const n = note.trim().slice(0, 200);
  await setDoc(doc(db, 'groups', gid, 'joinRequests', uid), { uid, name: name.slice(0, 40), at: Date.now(), status: 'pending', ...(n ? { note: n } : {}), ...(await myProfile(uid)) });
}
export const cancelJoinRequest = (uid: string, gid: string) => deleteDoc(doc(db, 'groups', gid, 'joinRequests', uid));
export async function myJoinRequest(uid: string, gid: string): Promise<JoinRequest | null> {
  const s = await getDoc(doc(db, 'groups', gid, 'joinRequests', uid)).catch(() => null);
  return s?.exists() ? (s.data() as JoinRequest) : null;
}

export function useJoinRequests(gid: string, isAdmin: boolean) {
  const [list, setList] = useState<JoinRequest[]>([]);
  useEffect(() => {
    if (!isAdmin) return;
    return onSnapshot(
      query(collection(db, 'groups', gid, 'joinRequests'), orderBy('at')),
      (s) => setList(s.docs.map((d) => d.data() as JoinRequest).filter((r) => r.status === 'pending')),
      () => setList([]),
    );
  }, [gid, isAdmin]);
  return isAdmin ? list : [];
}
export const reviewJoinRequest = (gid: string, uid: string, status: 'approved' | 'rejected') =>
  updateDoc(doc(db, 'groups', gid, 'joinRequests', uid), { status });

export async function leaveGroup(gid: string, uid: string) {
  await deleteDoc(doc(db, 'groups', gid, 'members', uid)).catch(() => {});
  await updateDoc(doc(db, 'groups', gid), { members: arrayRemove(uid), admins: arrayRemove(uid) });
}

export const deleteGroup = (gid: string) => deleteDoc(doc(db, 'groups', gid));

export async function removeMember(gid: string, uid: string) {
  await updateDoc(doc(db, 'groups', gid), { members: arrayRemove(uid), admins: arrayRemove(uid) });
  await deleteDoc(doc(db, 'groups', gid, 'members', uid)).catch(() => {});
}

export const updateGroup = (gid: string, data: Partial<Group>) => updateDoc(doc(db, 'groups', gid), data as any);
export const setAdmin = (gid: string, uid: string, on: boolean) =>
  updateDoc(doc(db, 'groups', gid), { admins: on ? arrayUnion(uid) : arrayRemove(uid) });
export const setMemberName = (gid: string, uid: string, name: string) => updateDoc(doc(db, 'groups', gid, 'members', uid), { name });
// nível definido pelo organizador; os jogos a partir de agora continuam ajustando (ver skill.ts)
export const setRating = (gid: string, uid: string, rating: number) =>
  setDoc(doc(db, 'groups', gid, 'private', 'ratings'), { [uid]: rating, at: { [uid]: Date.now() } }, { merge: true });
// volta ao automático: base = autoavaliação, e todos os jogos contam
export const clearRating = (gid: string, uid: string) =>
  updateDoc(doc(db, 'groups', gid, 'private', 'ratings'), { [uid]: deleteField(), [`at.${uid}`]: deleteField() });

export async function createGame(gid: string, g: Omit<Game, 'id' | 'createdAt'>) {
  const r = await addDoc(collection(db, 'groups', gid, 'games'), { ...g, createdAt: Date.now() });
  return r.id;
}
// O Firestore não aceita lista dentro de lista: os times são guardados como [{ players: [...] }].
function fromStoredGame(id: string, raw: any): Game {
  const teams = Array.isArray(raw.teams) ? raw.teams.map((t: any) => (Array.isArray(t?.players) ? t.players : [])) : undefined;
  return { ...raw, id, teams };
}
export function updateGame(gid: string, gameId: string, data: Partial<Game>) {
  const out: any = { ...data };
  if (data.teams) out.teams = data.teams.map((players) => ({ players }));
  return updateDoc(doc(db, 'groups', gid, 'games', gameId), out);
}
/** Jogos (com times) de todos os meus grupos e os nomes dos membros, para "Com quem mais joguei". */
export async function myPlayHistory(groupIds: string[]) {
  const names: Record<string, string> = {};
  const games: Game[] = [];
  await Promise.all(
    groupIds.map(async (gid) => {
      const [gs, ms] = await Promise.all([
        getDocs(query(collection(db, 'groups', gid, 'games'), orderBy('when', 'desc'), limit(200))).catch(() => null),
        getDocs(collection(db, 'groups', gid, 'members')).catch(() => null),
      ]);
      ms?.docs.forEach((d) => (names[d.id] = (d.data() as Member).name));
      gs?.docs.forEach((d) => games.push(fromStoredGame(d.id, d.data())));
    }),
  );
  return { games, names };
}

// ---------- panelinhas ----------
export function useSquads(gid: string) {
  const [list, setList] = useState<Squad[]>([]);
  useEffect(
    () =>
      onSnapshot(
        query(collection(db, 'groups', gid, 'squads'), orderBy('at')),
        (s) => setList(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Squad, 'id'>) }))),
        () => setList([]),
      ),
    [gid],
  );
  return list;
}
export const createSquad = (gid: string, me: string, name: string, members: string[]) =>
  addDoc(collection(db, 'groups', gid, 'squads'), { name: name.trim().slice(0, 30), members: [...new Set([me, ...members])].slice(0, 11), createdBy: me, at: Date.now() });
export const updateSquad = (gid: string, sid: string, data: { name: string; members: string[] }) =>
  updateDoc(doc(db, 'groups', gid, 'squads', sid), { name: data.name.trim().slice(0, 30), members: data.members.slice(0, 11) });
export const leaveSquad = (gid: string, sid: string, me: string) => updateDoc(doc(db, 'groups', gid, 'squads', sid), { members: arrayRemove(me) });
export const deleteSquad = (gid: string, sid: string) => deleteDoc(doc(db, 'groups', gid, 'squads', sid));

/** Grava o sorteio (organizador ou, se o grupo deixar, quem confirmou presença). */
export const saveDraw = (gid: string, gameId: string, by: string, teams: string[][], bench: string[]) =>
  updateDoc(doc(db, 'groups', gid, 'games', gameId), {
    teams: teams.map((players) => ({ players })),
    teamCount: teams.length,
    scores: teams.map(() => 0),
    resultAt: null,
    bench,
    drawnBy: by,
    drawnAt: Date.now(),
  });

export const deleteGame = (gid: string, gameId: string) => deleteDoc(doc(db, 'groups', gid, 'games', gameId));

export async function setGoing(gid: string, gameId: string, uid: string, going: boolean, current?: Rsvp) {
  await setDoc(
    doc(db, 'groups', gid, 'games', gameId, 'rsvps', uid),
    { uid, going, at: going && current?.going ? current.at : Date.now(), status: current?.status ?? 'pending' },
    { merge: true },
  );
}

export async function uploadReceipt(gid: string, gameId: string, uid: string, uri: string, mime: string) {
  const blob = await (await fetch(uri)).blob();
  const ext = mime.includes('png') ? 'png' : mime.includes('pdf') ? 'pdf' : 'jpg';
  const path = `receipts/${gid}/${gameId}/${uid}-${Date.now()}.${ext}`;
  await uploadBytes(ref(storage, path), blob, { contentType: mime });
  const url = await getDownloadURL(ref(storage, path));
  await setDoc(
    doc(db, 'groups', gid, 'games', gameId, 'rsvps', uid),
    { uid, receiptUrl: url, receiptPath: path, receiptAt: Date.now(), status: 'review' },
    { merge: true },
  );
}

export async function reviewPayment(gid: string, gameId: string, uid: string, status: PayStatus, adminUid: string) {
  await setDoc(
    doc(db, 'groups', gid, 'games', gameId, 'rsvps', uid),
    { status, reviewedBy: adminUid, reviewedAt: Date.now() },
    { merge: true },
  );
}

export async function sendMessage(gid: string, uid: string, name: string, text: string) {
  await addDoc(collection(db, 'groups', gid, 'messages'), { uid, name, text: text.slice(0, 1000), at: Date.now() });
}

// Exclui a conta: sai dos grupos em que não é dono, apaga o perfil e o login.
export async function deleteAccount(user: User, groups: Group[]) {
  for (const g of groups) {
    if (g.ownerId !== user.uid) await leaveGroup(g.id, user.uid).catch(() => {});
  }
  await deleteDoc(doc(db, 'users', user.uid)).catch(() => {});
  await deleteUser(user);
}

// ---------- caixa: compras divididas e vaquinhas ----------

export function useExpenses(gid: string) {
  const [list, setList] = useState<Expense[] | null>(null);
  useEffect(
    () =>
      onSnapshot(
        query(collection(db, 'groups', gid, 'expenses'), orderBy('at', 'desc'), limit(50)),
        (q) => setList(q.docs.map((d) => ({ ...(d.data() as Expense), id: d.id }))),
        () => setList([]),
      ),
    [gid],
  );
  return list;
}

export function useContribs(gid: string, eid: string) {
  const [map, setMap] = useState<Record<string, Contrib>>({});
  useEffect(
    () =>
      onSnapshot(collection(db, 'groups', gid, 'expenses', eid, 'contribs'), (q) => {
        const m: Record<string, Contrib> = {};
        q.docs.forEach((d) => (m[d.id] = { ...(d.data() as Contrib), uid: d.id }));
        setMap(m);
      }),
    [gid, eid],
  );
  return map;
}

// parte de cada um numa compra dividida (arredonda para cima nos centavos)
export const shareOf = (e: Expense) => (e.participants?.length ? Math.ceil((e.total * 100) / e.participants.length) / 100 : 0);

async function uploadTo(folder: string, uid: string, uri: string, mime: string) {
  const blob = await (await fetch(uri)).blob();
  const ext = mime.includes('png') ? 'png' : mime.includes('pdf') ? 'pdf' : 'jpg';
  const path = `${folder}/${uid}-${Date.now()}.${ext}`;
  await uploadBytes(ref(storage, path), blob, { contentType: mime });
  return { url: await getDownloadURL(ref(storage, path)), path };
}

export async function createExpense(
  gid: string,
  uid: string,
  e: Omit<Expense, 'id' | 'at' | 'createdBy' | 'receiptUrl' | 'receiptPath'>,
  receipt?: { uri: string; mime: string },
) {
  const eref = doc(collection(db, 'groups', gid, 'expenses'));
  const extra: Partial<Expense> = {};
  if (receipt) {
    const up = await uploadTo(`receipts/${gid}/exp-${eref.id}`, uid, receipt.uri, receipt.mime);
    extra.receiptUrl = up.url;
    extra.receiptPath = up.path;
  }
  const data = { ...e, ...extra, createdBy: uid, at: Date.now() } as Omit<Expense, 'id'>;
  await setDoc(eref, data);
  // quem comprou já pagou a própria parte
  if (e.kind === 'split' && e.participants?.includes(uid)) {
    await setDoc(doc(db, 'groups', gid, 'expenses', eref.id, 'contribs', uid), {
      uid,
      amount: shareOf({ ...data, id: eref.id }),
      status: 'paid',
      reviewedBy: uid,
      at: Date.now(),
    });
  }
  return eref.id;
}

export async function sendContribution(gid: string, eid: string, uid: string, amount: number, uri: string, mime: string) {
  const up = await uploadTo(`receipts/${gid}/exp-${eid}`, uid, uri, mime);
  await setDoc(
    doc(db, 'groups', gid, 'expenses', eid, 'contribs', uid),
    { uid, amount, status: 'review', receiptUrl: up.url, receiptPath: up.path, receiptAt: Date.now(), at: Date.now() },
    { merge: true },
  );
}

export const reviewContrib = (gid: string, eid: string, uid: string, status: PayStatus, by: string, amount?: number) =>
  setDoc(
    doc(db, 'groups', gid, 'expenses', eid, 'contribs', uid),
    { uid, status, reviewedBy: by, ...(amount !== undefined ? { amount } : {}), at: Date.now() },
    { merge: true },
  );

export const deleteExpense = (gid: string, eid: string) => deleteDoc(doc(db, 'groups', gid, 'expenses', eid));

// resultado lançado: marca a hora para o ajuste automático de nível contar este jogo
// stats/mvp são opcionais: sem eles, só o placar muda. mvp null apaga o craque.
export const saveResult = (gid: string, gameId: string, by: string, data: { scores: number[]; stats?: Game['stats']; mvp?: string | null }) =>
  updateDoc(doc(db, 'groups', gid, 'games', gameId), {
    scores: data.scores,
    ...(data.stats ? { stats: data.stats } : {}),
    ...(data.mvp !== undefined ? { mvp: data.mvp ?? deleteField() } : {}),
    resultAt: Date.now(),
    resultBy: by,
  });

/** Uso do app (para o painel): plataforma e último dia em que a pessoa abriu. Grava no máximo uma vez por dia. */
export async function markSeen(uid: string) {
  const d = new Date();
  const today = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const key = `seen2:${uid}`;
  if ((await AsyncStorage.getItem(key).catch(() => null)) === today) return;
  await setDoc(doc(db, 'users', uid), { lastSeenAt: Date.now(), platform: Platform.OS }, { merge: true });
  await AsyncStorage.setItem(key, today).catch(() => {});
}

export interface AppStats {
  total: number;
  new7: number;
  today: number;
  d7: number;
  d30: number;
  platforms: Record<'ios' | 'android' | 'web' | 'other', { total: number; d7: number }>;
  groups: number;
  openGroups: number;
  games: number;
  upcoming: number;
  clubs: number;
  challenges: number;
  at: number;
  day: string;
}
export function useAppStats() {
  const [stats, setStats] = useState<AppStats | null>(null);
  const [days, setDays] = useState<{ day: string; today: number }[]>([]);
  useEffect(() => onSnapshot(doc(db, 'adminStats', 'summary'), (s) => setStats((s.data() as AppStats) ?? null), () => {}), []);
  useEffect(
    () =>
      onSnapshot(
        query(collection(db, 'adminStats', 'summary', 'days'), orderBy('day', 'desc'), limit(14)),
        (s) => setDays(s.docs.map((d) => d.data() as { day: string; today: number }).reverse()),
        () => {},
      ),
    [],
  );
  return { stats, days };
}
export const requestStats = (uid: string) => addDoc(collection(db, 'adminStats', 'summary', 'requests'), { by: uid, at: Date.now() });

/** Kickabout Pro (assinatura do organizador). Só o servidor grava. */
export interface ProStatus {
  active: boolean;
  until?: number;
  source?: 'admin' | 'store';
  since?: number;
}
export const proActive = (p?: ProStatus | null) => !!p?.active && (!p.until || p.until > Date.now());

/** Presenças de vários jogos de uma vez (relatório e cobrança). */
export async function loadRsvps(gid: string, gameIds: string[]): Promise<Record<string, Rsvp[]>> {
  const out: Record<string, Rsvp[]> = {};
  await Promise.all(
    gameIds.map(async (id) => {
      const s = await getDocs(collection(db, 'groups', gid, 'games', id, 'rsvps'));
      out[id] = s.docs.map((d) => ({ uid: d.id, ...(d.data() as Omit<Rsvp, 'uid'>) }));
    }),
  );
  return out;
}

/** Interruptor do Pro (o servidor grava). Desligado: todo mundo tem os recursos e o Pro fica escondido. */
export function useProEnforced() {
  const [on, setOn] = useState(false);
  useEffect(() => onSnapshot(doc(db, 'config', 'app'), (s) => setOn(s.data()?.proEnforced === true), () => setOn(false)), []);
  return on;
}
