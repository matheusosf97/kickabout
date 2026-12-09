import React, { createContext, useContext, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { User } from 'firebase/auth';
import { useGroup, useRatings } from '../data';
import { computeLevels, type Level, type Ratings } from '../skill';
import { Key, useI18n } from '../i18n';
import type { Game, Group, Member } from '../types';
import { brand, useColors } from '../ui';
import { GameTab } from './GameTab';
import { TeamsTab } from './TeamsTab';
import { RankingTab } from './RankingTab';
import { ChatTab } from './ChatTab';
import { KittyTab } from './KittyTab';
import { GroupTab } from './GroupTab';

type Ctx = {
  gid: string;
  user: User;
  me: string;
  group: Group;
  members: Record<string, Member>;
  games: Game[];
  isAdmin: boolean;
  ratings: Ratings;
  levels: Record<string, Level>;
  nameOf: (uid: string) => string;
  ratingOf: (uid: string) => number;
  selId: string | null;
  setSelId: (id: string | null) => void;
  onExit: () => void;
};
const GroupCtx = createContext<Ctx>(null as unknown as Ctx);
export const useG = () => useContext(GroupCtx);

const TABS: { k: string; label: Key; icon: string }[] = [
  { k: 'game', label: 'tabGame', icon: '📅' },
  { k: 'teams', label: 'tabTeams', icon: '🎽' },
  { k: 'ranking', label: 'tabRanking', icon: '🏆' },
  { k: 'kitty', label: 'tabKitty', icon: '💰' },
  { k: 'chat', label: 'tabChat', icon: '💬' },
  { k: 'group', label: 'tabGroup', icon: '👥' },
];

export function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function GroupScreen({ gid, user, onExit, initialTab }: { gid: string; user: User; onExit: () => void; initialTab?: string }) {
  const { t } = useI18n();
  const c = useColors();
  const ins = useSafeAreaInsets();
  const { group, members, games } = useGroup(gid);
  const isAdmin = !!group?.admins?.includes(user.uid);
  const ratings = useRatings(gid, isAdmin);
  const levels = useMemo(() => computeLevels(games, ratings, members), [games, ratings, members]);
  const [tab, setTab] = useState(initialTab && TABS.some((x) => x.k === initialTab) ? initialTab : 'game');
  const [chosen, setSelId] = useState<string | null>(null);
  // jogo selecionado: o escolhido, ou o próximo jogo, ou o último que houve
  const selId = useMemo(() => {
    if (chosen && games.some((g) => g.id === chosen)) return chosen;
    const today = startOfToday();
    return (games.find((g) => g.when >= today) ?? games[games.length - 1])?.id ?? null;
  }, [games, chosen]);

  const value = useMemo<Ctx | null>(
    () =>
      group
        ? {
            gid,
            user,
            me: user.uid,
            group,
            members,
            games,
            isAdmin,
            ratings,
            levels,
            nameOf: (u) => members[u]?.name || '—',
            ratingOf: (u) => levels[u]?.level ?? 3,
            selId,
            setSelId,
            onExit,
          }
        : null,
    [gid, user, group, members, games, isAdmin, ratings, levels, selId, onExit],
  );

  if (!value) return <View style={{ flex: 1, backgroundColor: c.bg }} />;

  return (
    <GroupCtx.Provider value={value}>
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <View style={{ backgroundColor: c.bg, paddingTop: ins.top + 8, paddingBottom: 10, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: c.line }}>
          <Pressable onPress={onExit} hitSlop={12} style={{ alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center' }}>
            <Text style={{ color: brand.green, fontWeight: '700' }}>‹ {t('myGroups')}</Text>
          </Pressable>
          <Text style={{ color: c.ink, fontSize: 28, fontWeight: '800', letterSpacing: -0.5 }} numberOfLines={1}>
            {group!.name}
          </Text>
          {!!group!.location && (
            <Text style={{ color: c.mut }} numberOfLines={1}>
              📍 {group!.location}
            </Text>
          )}
        </View>

        <View style={{ flex: 1 }}>
          {tab === 'game' && <GameTab />}
          {tab === 'teams' && <TeamsTab />}
          {tab === 'ranking' && <RankingTab />}
          {tab === 'kitty' && <KittyTab />}
          {tab === 'chat' && <ChatTab />}
          {tab === 'group' && <GroupTab />}
        </View>

        <View style={{ flexDirection: 'row', backgroundColor: c.card, borderTopWidth: 1, borderTopColor: c.line, paddingBottom: ins.bottom, paddingTop: 4 }}>
          {TABS.map((x) => {
            const on = tab === x.k;
            return (
              <Pressable key={x.k} onPress={() => setTab(x.k)} style={{ flex: 1, alignItems: 'center', paddingVertical: 6, minHeight: 52 }} accessibilityRole="tab" accessibilityState={{ selected: on }}>
                <Text style={{ fontSize: 20, opacity: on ? 1 : 0.55 }}>{x.icon}</Text>
                <Text style={{ fontSize: 12, fontWeight: '700', color: on ? brand.green : c.mut }}>{t(x.label)}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </GroupCtx.Provider>
  );
}
