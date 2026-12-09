// Pessoas: perfil público, código de amigo, amizades e conversas diretas.
import { useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  getDocs,
  writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';
import type { FavTeam } from './types';

export interface Profile {
  uid: string;
  name: string;
  handle: string;
  team?: FavTeam | null;
  discoverable: boolean;
}
export interface Friendship {
  id: string;
  users: string[];
  requestedBy: string;
  status: 'pending' | 'accepted';
  names?: Record<string, string>;
  at?: number;
}
export interface Dm {
  id: string;
  users: string[];
  names?: Record<string, string>;
  last?: { text: string; uid: string; at: number };
  updatedAt?: number;
  readAt?: Record<string, number>;
}
export interface DmMessage {
  id: string;
  uid: string;
  text: string;
  at: number;
  tr?: Record<string, string>;
}

// sem acento e em minúsculas, para a busca achar "joao" em "João"
export const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

// prefixos de cada palavra (e do nome inteiro): "Matheus Osf" -> ma, mat, ..., os, osf, matheus o, ...
export function searchKeys(name: string): string[] {
  const n = norm(name).slice(0, 40);
  const out = new Set<string>();
  const add = (w: string) => {
    for (let i = 2; i <= Math.min(w.length, 15); i++) out.add(w.slice(0, i));
  };
  n.split(' ').forEach(add);
  for (let i = 16; i <= n.length && out.size < 78; i++) out.add(n.slice(0, i));
  if (n.length >= 2) out.add(n);
  return [...out].slice(0, 80);
}

export const pairId = (a: string, b: string) => (a < b ? `${a}_${b}` : `${b}_${a}`);
export const pairUsers = (a: string, b: string) => (a < b ? [a, b] : [b, a]);
export const otherOf = (users: string[], me: string) => users.find((u) => u !== me) ?? me;

const ALPHA = 'abcdefghjkmnpqrstuvwxyz23456789';
const newCode = () => Array.from({ length: 6 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join('');
// o código vale com ou sem espaços, maiúsculas, ou colado de um link ...?add=codigo
export const cleanCode = (s: string) => {
  const m = s.match(/[?&]add=([a-z0-9]+)/i);
  return (m ? m[1] : s).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 6);
};
export const addLink = (handle: string) => `https://kickabout-play.web.app/?add=${handle}`;

// cria (ou atualiza o nome do) perfil público da pessoa. Na primeira vez gera o código de amigo.
export async function ensureProfile(uid: string, name: string, team?: FavTeam | null) {
  const nm = name.trim().slice(0, 60);
  if (!nm) return;
  const ref = doc(db, 'profiles', uid);
  const cur = await getDoc(ref);
  if (cur.exists()) {
    const p = cur.data() as Profile;
    const t = team ?? null;
    if (p.name === nm && JSON.stringify(p.team ?? null) === JSON.stringify(t)) return;
    await updateDoc(ref, { name: nm, search: searchKeys(nm), team: t, updatedAt: Date.now() });
    return;
  }
  for (let i = 0; i < 5; i++) {
    const handle = newCode();
    const b = writeBatch(db);
    b.set(doc(db, 'handles', handle), { uid });
    b.set(ref, { name: nm, search: searchKeys(nm), handle, team: team ?? null, discoverable: true, updatedAt: Date.now() });
    try {
      await b.commit();
      return;
    } catch {
      // código já usado por outra pessoa: tenta outro
    }
  }
}

export const setDiscoverable = (uid: string, on: boolean) => updateDoc(doc(db, 'profiles', uid), { discoverable: on });

export function useProfile(uid: string | null) {
  const [p, setP] = useState<Profile | null>(null);
  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      doc(db, 'profiles', uid),
      (s) => setP(s.exists() ? ({ ...(s.data() as Profile), uid: s.id } as Profile) : null),
      () => setP(null),
    );
  }, [uid]);
  return uid ? p : null;
}

export async function findByCode(code: string): Promise<Profile | null> {
  const c = cleanCode(code);
  if (c.length !== 6) return null;
  const h = await getDoc(doc(db, 'handles', c)).catch(() => null);
  const uid = h?.exists() ? (h.data().uid as string) : null;
  if (!uid) return null;
  const p = await getDoc(doc(db, 'profiles', uid)).catch(() => null);
  return p?.exists() ? ({ ...(p.data() as Profile), uid } as Profile) : null;
}

export async function searchPeople(q: string): Promise<Profile[]> {
  const k = norm(q).slice(0, 40);
  if (k.length < 2) return [];
  const key = k.length <= 15 || k.includes(' ') ? k : k.slice(0, 15);
  const s = await getDocs(query(collection(db, 'profiles'), where('discoverable', '==', true), where('search', 'array-contains', key), limit(30)));
  return s.docs.map((d) => ({ ...(d.data() as Profile), uid: d.id }));
}

// ---------- amizades ----------
export function useFriendships(me: string) {
  const [list, setList] = useState<Friendship[]>([]);
  useEffect(
    () =>
      onSnapshot(
        query(collection(db, 'friendships'), where('users', 'array-contains', me)),
        (q) => setList(q.docs.map((d) => ({ ...(d.data() as Friendship), id: d.id }))),
        () => setList([]),
      ),
    [me],
  );
  return list;
}

export const requestFriend = (me: string, myName: string, other: string, otherName: string) =>
  setDoc(doc(db, 'friendships', pairId(me, other)), {
    users: pairUsers(me, other),
    requestedBy: me,
    status: 'pending',
    names: { [me]: myName, [other]: otherName },
    at: Date.now(),
  });
export const acceptFriend = (id: string, me: string, myName: string, names: Record<string, string> = {}) =>
  updateDoc(doc(db, 'friendships', id), { status: 'accepted', names: { ...names, [me]: myName }, at: Date.now() });
export const removeFriend = (id: string) => deleteDoc(doc(db, 'friendships', id));

// ---------- conversas diretas ----------
export function useDms(me: string) {
  const [list, setList] = useState<Dm[]>([]);
  useEffect(
    () =>
      onSnapshot(
        query(collection(db, 'dms'), where('users', 'array-contains', me)),
        (q) => setList(q.docs.map((d) => ({ ...(d.data() as Dm), id: d.id })).sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))),
        () => setList([]),
      ),
    [me],
  );
  return list;
}
export const isUnread = (d: Dm, me: string) => !!d.last && d.last.uid !== me && (d.readAt?.[me] ?? 0) < d.last.at;

export function useDmMessages(pid: string, exists: boolean) {
  const [state, setState] = useState<{ pid: string; msgs: DmMessage[] }>({ pid, msgs: [] });
  useEffect(() => {
    if (!exists) return;
    return onSnapshot(
      query(collection(db, 'dms', pid, 'messages'), orderBy('at', 'desc'), limit(200)),
      (q) => setState({ pid, msgs: q.docs.map((d) => ({ ...(d.data() as DmMessage), id: d.id })) }),
      () => {},
    );
  }, [pid, exists]);
  return exists && state.pid === pid ? state.msgs : [];
}

export async function sendDm(me: string, myName: string, other: string, otherName: string, text: string, exists: boolean) {
  const pid = pairId(me, other);
  const at = Date.now();
  const b = writeBatch(db);
  const last = { text: text.slice(0, 140), uid: me, at };
  if (exists) b.update(doc(db, 'dms', pid), { last, updatedAt: at, [`names.${me}`]: myName, [`readAt.${me}`]: at });
  else b.set(doc(db, 'dms', pid), { users: pairUsers(me, other), names: { [me]: myName, [other]: otherName }, last, updatedAt: at, readAt: { [me]: at } });
  b.set(doc(collection(db, 'dms', pid, 'messages')), { uid: me, text, at });
  await b.commit();
}
export const markDmRead = (pid: string, me: string) => updateDoc(doc(db, 'dms', pid), { [`readAt.${me}`]: Date.now() });
export const deleteDm = (pid: string, id: string) => deleteDoc(doc(db, 'dms', pid, 'messages', id));
export const reportDm = (pid: string, m: DmMessage, by: string) => addDoc(collection(db, 'reports'), { by, uid: m.uid, text: m.text.slice(0, 1000), pid, at: Date.now() });
export const setNotifyDm = (uid: string, on: boolean) => setDoc(doc(db, 'users', uid), { notifyDm: on }, { merge: true });
