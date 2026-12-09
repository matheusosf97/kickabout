// Times fixos e amistosos (time contra time).
import { useEffect, useState } from 'react';
import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  endAt,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  startAt,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { distanceBetween, geohashQueryBounds } from 'geofire-common';
import { db } from './firebase';
import type { Challenge, ChallengeRsvp, ChallengeStatus, Club, Member, PublicClub } from './types';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const makeCode = () => 'T' + Array.from({ length: 5 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');

async function profileOf(uid: string) {
  const s = await getDoc(doc(db, 'users', uid)).catch(() => null);
  const p = (s?.data() ?? {}) as Record<string, unknown>;
  return Object.fromEntries(['team', 'pos', 'selfLevel'].filter((k) => p[k] != null).map((k) => [k, p[k]]));
}

export function useMyClubs(uid: string | undefined) {
  const [list, setList] = useState<Club[] | null>(null);
  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      query(collection(db, 'clubs'), where('members', 'array-contains', uid)),
      (s) => setList(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Club, 'id'>) })).sort((a, b) => a.name.localeCompare(b.name))),
      () => setList([]),
    );
  }, [uid]);
  return list;
}

export function useClub(cid: string) {
  const [club, setClub] = useState<Club | null | undefined>(undefined);
  const [members, setMembers] = useState<Record<string, Member>>({});
  useEffect(
    () =>
      onSnapshot(
        doc(db, 'clubs', cid),
        (s) => setClub(s.exists() ? ({ id: s.id, ...(s.data() as Omit<Club, 'id'>) } as Club) : null),
        () => setClub(null),
      ),
    [cid],
  );
  useEffect(
    () =>
      onSnapshot(
        collection(db, 'clubs', cid, 'members'),
        (s) => setMembers(Object.fromEntries(s.docs.map((d) => [d.id, { uid: d.id, ...(d.data() as Omit<Member, 'uid'>) }]))),
        () => {},
      ),
    [cid],
  );
  return { club, members };
}

/** Amistosos em que o time está (como desafiante ou desafiado). */
export function useChallenges(cid: string) {
  const [from, setFrom] = useState<Challenge[]>([]);
  const [to, setTo] = useState<Challenge[]>([]);
  useEffect(() => {
    const map = (s: { docs: { id: string; data: () => unknown }[] }) => s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Challenge, 'id'>) }));
    const a = onSnapshot(query(collection(db, 'challenges'), where('fromId', '==', cid), orderBy('when', 'desc'), limit(50)), (s) => setFrom(map(s)), () => setFrom([]));
    const b = onSnapshot(query(collection(db, 'challenges'), where('toId', '==', cid), orderBy('when', 'desc'), limit(50)), (s) => setTo(map(s)), () => setTo([]));
    return () => {
      a();
      b();
    };
  }, [cid]);
  return [...from, ...to].sort((x, y) => x.when - y.when);
}

export function useChallengeRsvps(chid: string | null) {
  const [list, setList] = useState<ChallengeRsvp[]>([]);
  useEffect(() => {
    if (!chid) return;
    return onSnapshot(
      collection(db, 'challenges', chid, 'rsvps'),
      (s) => setList(s.docs.map((d) => d.data() as ChallengeRsvp)),
      () => setList([]),
    );
  }, [chid]);
  return chid ? list : [];
}

export async function createClub(uid: string, name: string, c: { city: string; format: number }) {
  const ref = doc(collection(db, 'clubs'));
  const code = makeCode();
  const b = writeBatch(db);
  b.set(ref, {
    name: name.trim().slice(0, 40),
    city: c.city.trim().slice(0, 60),
    format: c.format,
    ownerId: uid,
    captains: [uid],
    members: [uid],
    code,
    open: false,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    createdAt: Date.now(),
  });
  b.set(doc(db, 'clubCodes', code), { cid: ref.id });
  await b.commit();
  const me = await getDoc(doc(db, 'users', uid)).catch(() => null);
  await setDoc(doc(db, 'clubs', ref.id, 'members', uid), { name: String(me?.data()?.name ?? '').slice(0, 40) || '?', joinedAt: Date.now(), ...(await profileOf(uid)) });
  return ref.id;
}

export async function joinClub(uid: string, name: string, code: string): Promise<string | null> {
  const k = code.trim().toUpperCase();
  const c = await getDoc(doc(db, 'clubCodes', k));
  if (!c.exists()) return null;
  const cid = (c.data() as { cid: string }).cid;
  await updateDoc(doc(db, 'clubs', cid), { members: arrayUnion(uid), joinCode: k });
  await setDoc(doc(db, 'clubs', cid, 'members', uid), { name: name.slice(0, 40), joinedAt: Date.now(), ...(await profileOf(uid)) }, { merge: true });
  return cid;
}

export const updateClub = (cid: string, data: Partial<Omit<Club, 'id' | 'ownerId' | 'code' | 'record'>>) => updateDoc(doc(db, 'clubs', cid), data as Record<string, unknown>);
export const setCaptain = (cid: string, uid: string, on: boolean) => updateDoc(doc(db, 'clubs', cid), { captains: on ? arrayUnion(uid) : arrayRemove(uid) });
export async function removeFromClub(cid: string, uid: string) {
  await deleteDoc(doc(db, 'clubs', cid, 'members', uid)).catch(() => {});
  await updateDoc(doc(db, 'clubs', cid), { members: arrayRemove(uid), captains: arrayRemove(uid) });
}
export async function deleteClub(club: Club) {
  await deleteDoc(doc(db, 'clubs', club.id));
}

export async function searchClubsNearby(lat: number, lng: number, radiusKm: number): Promise<PublicClub[]> {
  const center: [number, number] = [lat, lng];
  const bounds = geohashQueryBounds(center, radiusKm * 1000);
  const snaps = await Promise.all(bounds.map(([a, b]) => getDocs(query(collection(db, 'publicClubs'), orderBy('geohash'), startAt(a), endAt(b), limit(100)))));
  const seen = new Map<string, PublicClub>();
  for (const snap of snaps)
    for (const d of snap.docs) {
      const c = { id: d.id, ...(d.data() as Omit<PublicClub, 'id'>) };
      const km = distanceBetween([c.lat, c.lng], center);
      if (km <= radiusKm) seen.set(d.id, { ...c, distanceKm: km });
    }
  return [...seen.values()].sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
}
export async function recentClubs(): Promise<PublicClub[]> {
  const s = await getDocs(query(collection(db, 'publicClubs'), orderBy('updatedAt', 'desc'), limit(50)));
  return s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PublicClub, 'id'>) }));
}

export const sendChallenge = (me: string, from: Club, to: { id: string; name: string }, c: { when: number; place: string; note: string }) =>
  addDoc(collection(db, 'challenges'), {
    fromId: from.id,
    fromName: from.name,
    toId: to.id,
    toName: to.name,
    when: c.when,
    place: c.place.trim().slice(0, 120),
    note: c.note.trim().slice(0, 300),
    format: from.format,
    status: 'pending',
    createdBy: me,
    createdAt: Date.now(),
  });
export const setChallengeStatus = (chid: string, status: ChallengeStatus) => updateDoc(doc(db, 'challenges', chid), { status, respondedAt: Date.now() });
export const saveChallengeResult = (chid: string, me: string, fromScore: number, toScore: number) =>
  updateDoc(doc(db, 'challenges', chid), { fromScore, toScore, resultBy: me, resultAt: Date.now() });
export const setChallengeGoing = (chid: string, uid: string, cid: string, name: string, going: boolean) =>
  setDoc(doc(db, 'challenges', chid, 'rsvps', uid), { uid, cid, name: name.slice(0, 40), going, at: Date.now() });
