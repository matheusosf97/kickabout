import { useEffect, useState } from 'react';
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
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { deleteUser, User } from 'firebase/auth';
import { db, storage } from './firebase';
import type { Contrib, Expense, FavTeam, Game, Group, Member, Message, Rsvp, PayStatus } from './types';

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
  const [ratings, setRatings] = useState<Record<string, number>>({});
  useEffect(() => {
    if (!isAdmin) return;
    return onSnapshot(
      doc(db, 'groups', gid, 'private', 'ratings'),
      (s) => setRatings((s.data() as Record<string, number>) ?? {}),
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
  const [prefs, setPrefs] = useState<{ notifyChat?: boolean; blocked?: string[]; team?: FavTeam | null }>({});
  useEffect(() => onSnapshot(doc(db, 'users', uid), (s) => setPrefs((s.data() as any) ?? {}), () => {}), [uid]);
  return prefs;
}
export const setBlocked = (uid: string, other: string, on: boolean) =>
  setDoc(doc(db, 'users', uid), { blocked: on ? arrayUnion(other) : arrayRemove(other) }, { merge: true });
export const deleteMessage = (gid: string, id: string) => deleteDoc(doc(db, 'groups', gid, 'messages', id));
export const reportMessage = (gid: string, m: Message, by: string) =>
  addDoc(collection(db, 'groups', gid, 'reports'), { msgId: m.id, text: m.text, reportedUid: m.uid, by, at: Date.now() });
export const setNotifyChat = (uid: string, on: boolean) => setDoc(doc(db, 'users', uid), { notifyChat: on }, { merge: true });

// ---------- escrita ----------

export async function saveUserName(uid: string, name: string, team?: FavTeam | null) {
  await setDoc(doc(db, 'users', uid), team ? { name, team } : { name }, { merge: true });
}

// time do coração guardado no perfil; copiado para o membro em cada grupo para a galera ver
async function myTeam(uid: string): Promise<FavTeam | null> {
  const s = await getDoc(doc(db, 'users', uid)).catch(() => null);
  return (s?.data()?.team as FavTeam) ?? null;
}

export async function setMyTeam(uid: string, team: FavTeam | null) {
  await setDoc(doc(db, 'users', uid), { team: team ?? deleteField() }, { merge: true });
  const groups = await getDocs(query(collection(db, 'groups'), where('members', 'array-contains', uid)));
  await Promise.all(groups.docs.map((g) => updateDoc(doc(db, 'groups', g.id, 'members', uid), { team: team ?? deleteField() }).catch(() => {})));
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
  const team = await myTeam(uid);
  batch.set(doc(db, 'groups', gref.id, 'members', uid), team ? { name, joinedAt: Date.now(), team } : { name, joinedAt: Date.now() });
  await batch.commit();
  return gref.id;
}

export async function joinGroup(uid: string, name: string, code: string): Promise<string | null> {
  const c = await getDoc(doc(db, 'codes', code.trim().toUpperCase()));
  if (!c.exists()) return null;
  const gid = (c.data() as { gid: string }).gid;
  await updateDoc(doc(db, 'groups', gid), { members: arrayUnion(uid) });
  const team = await myTeam(uid);
  await setDoc(doc(db, 'groups', gid, 'members', uid), team ? { name, joinedAt: Date.now(), team } : { name, joinedAt: Date.now() }, { merge: true });
  return gid;
}

export async function leaveGroup(gid: string, uid: string) {
  await deleteDoc(doc(db, 'groups', gid, 'members', uid)).catch(() => {});
  await updateDoc(doc(db, 'groups', gid), { members: arrayRemove(uid), admins: arrayRemove(uid) });
}

export async function removeMember(gid: string, uid: string) {
  await updateDoc(doc(db, 'groups', gid), { members: arrayRemove(uid), admins: arrayRemove(uid) });
  await deleteDoc(doc(db, 'groups', gid, 'members', uid)).catch(() => {});
}

export const updateGroup = (gid: string, data: Partial<Group>) => updateDoc(doc(db, 'groups', gid), data as any);
export const setAdmin = (gid: string, uid: string, on: boolean) =>
  updateDoc(doc(db, 'groups', gid), { admins: on ? arrayUnion(uid) : arrayRemove(uid) });
export const setMemberName = (gid: string, uid: string, name: string) => updateDoc(doc(db, 'groups', gid, 'members', uid), { name });
export const setRating = (gid: string, uid: string, rating: number) =>
  setDoc(doc(db, 'groups', gid, 'private', 'ratings'), { [uid]: rating }, { merge: true });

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
