// Nível dos jogadores (1 a 5) usado no sorteio.
//
// Ponto de partida (base), nesta ordem:
//   1. o nível que um organizador definiu à mão;
//   2. a autoavaliação do jogador no cadastro (iniciante 2, intermediário 3, avançado 4);
//   3. 3 para quem não disse nada.
// Depois, cada jogo com resultado lançado ajusta o nível (estilo Elo): ganhar de um time
// mais forte sobe mais, perder para um mais fraco desce mais. Gols e assistências acima da
// média do jogo dão um pequeno bônus, abaixo dão um pequeno desconto, e o craque ganha um extra.
// Quando o organizador corrige o nível à mão, só os jogos depois disso contam.

import type { Game, Member, Position } from './types';

export type { Position };
export const POSITIONS: Position[] = ['gk', 'def', 'mid', 'fwd'];
export const SELF_LEVELS = [2, 3, 4] as const; // iniciante, intermediário, avançado

export interface Ratings {
  [uid: string]: unknown; // número (nível definido pelo organizador)
  at?: Record<string, number>; // quando cada nível foi definido
}

export interface Level {
  level: number; // nível atual (base + jogos), 1 a 5
  base: number;
  source: 'organiser' | 'self' | 'default';
  delta: number; // quanto os jogos mudaram
  games: number; // jogos que contaram
}

const K = 0.25; // peso de cada resultado
const STAT = 0.03; // por gol/assistência acima da média do jogo
const STAT_CAP = 0.1;
const MVP = 0.05;
const clamp = (n: number) => Math.min(5, Math.max(1, n));
const round1 = (n: number) => Math.round(n * 10) / 10;

/** Jogo com resultado lançado. */
export function hasResult(g: Game): boolean {
  if (!g.teams || g.teams.length < 2 || !g.scores || g.scores.length !== g.teams.length) return false;
  if (g.resultAt) return true;
  // jogos antigos (antes de existir resultAt): conta se tiver gols, estatísticas ou craque
  return g.scores.some((s) => s > 0) || !!g.mvp || Object.keys(g.stats ?? {}).length > 0;
}

export function baseLevel(uid: string, ratings: Ratings, members: Record<string, Member>): Pick<Level, 'base' | 'source'> {
  const r = ratings[uid];
  if (typeof r === 'number') return { base: r, source: 'organiser' };
  const self = members[uid]?.selfLevel;
  if (typeof self === 'number') return { base: self, source: 'self' };
  return { base: 3, source: 'default' };
}

export function computeLevels(games: Game[], ratings: Ratings, members: Record<string, Member>): Record<string, Level> {
  const out: Record<string, Level> = {};
  const get = (uid: string) => {
    if (!out[uid]) {
      const b = baseLevel(uid, ratings, members);
      out[uid] = { level: b.base, base: b.base, source: b.source, delta: 0, games: 0 };
    }
    return out[uid];
  };
  Object.keys(members).forEach(get);

  const since = (uid: string) => (typeof ratings[uid] === 'number' ? (ratings.at?.[uid] ?? 0) : 0);
  const finished = games.filter(hasResult).sort((a, b) => a.when - b.when);

  for (const g of finished) {
    const teams = g.teams!;
    const scores = g.scores!;
    // força de cada time = média do nível atual dos jogadores
    const strength = teams.map((tm) => (tm.length ? tm.reduce((s, u) => s + get(u).level, 0) / tm.length : 3));
    const ga = (u: string) => (g.stats?.[u]?.goals ?? 0) + (g.stats?.[u]?.assists ?? 0);
    const all = teams.flat();
    const avgGA = all.length ? all.reduce((s, u) => s + ga(u), 0) / all.length : 0;
    const changes: [string, number][] = [];

    teams.forEach((tm, i) => {
      let result = 0;
      let expected = 0;
      teams.forEach((_, j) => {
        if (i === j) return;
        result += scores[i] > scores[j] ? 1 : scores[i] === scores[j] ? 0.5 : 0;
        expected += 1 / (1 + Math.pow(10, (strength[j] - strength[i]) / 2));
      });
      const others = teams.length - 1;
      const teamDelta = (K * (result - expected)) / others;
      for (const u of tm) {
        if (g.when < since(u)) continue;
        const bonus = Math.max(-STAT_CAP, Math.min(STAT_CAP, STAT * (ga(u) - avgGA))) + (g.mvp === u ? MVP : 0);
        changes.push([u, teamDelta + bonus]);
      }
    });
    // aplica depois de calcular o jogo todo (a força dos times usa o nível de antes do jogo)
    for (const [u, d] of changes) {
      const p = get(u);
      const next = clamp(p.level + d);
      p.delta += next - p.level;
      p.level = next;
      p.games += 1;
    }
  }
  for (const p of Object.values(out)) {
    p.level = round1(p.level);
    p.delta = round1(p.delta);
  }
  return out;
}
