// Classificação da temporada, como um campeonato: cada jogador soma os pontos do time
// em que jogou (vitória 3, empate 1, derrota 0). Também junta gols, assistências e craques.
import { hasResult } from './skill';
import type { Game } from './types';

export interface Standing {
  uid: string;
  pts: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gd: number; // saldo de gols do time nos jogos em que ele jogou
  goals: number;
  assists: number;
  ga: number;
  mvps: number;
  pct: number; // aproveitamento: pontos / pontos possíveis (0–100)
}

export const seasonOf = (g: Game) => new Date(g.when).getFullYear();

/** Temporadas com pelo menos um resultado, da mais nova para a mais antiga (sempre inclui o ano atual). */
export function seasons(games: Game[], now = new Date()): number[] {
  const ys = new Set<number>([now.getFullYear()]);
  games.filter(hasResult).forEach((g) => ys.add(seasonOf(g)));
  return [...ys].sort((a, b) => b - a);
}

export function standings(games: Game[], season: number | 'all'): Standing[] {
  const map: Record<string, Standing> = {};
  const S = (u: string) => (map[u] ??= { uid: u, pts: 0, played: 0, won: 0, drawn: 0, lost: 0, gd: 0, goals: 0, assists: 0, ga: 0, mvps: 0, pct: 0 });

  for (const g of games) {
    if (!hasResult(g)) continue;
    if (season !== 'all' && seasonOf(g) !== season) continue;
    const scores = g.scores!;
    const top = Math.max(...scores);
    const leaders = scores.filter((s) => s === top).length;
    g.teams!.forEach((team, i) => {
      const others = scores.filter((_, j) => j !== i);
      const against = others.reduce((a, b) => a + b, 0) / others.length;
      const diff = Math.round(scores[i] - against);
      for (const u of team) {
        const s = S(u);
        s.played++;
        s.gd += diff;
        if (scores[i] === top && leaders === 1) {
          s.won++;
          s.pts += 3;
        } else if (scores[i] === top) {
          s.drawn++;
          s.pts += 1;
        } else s.lost++;
      }
    });
    for (const [u, st] of Object.entries(g.stats ?? {})) {
      const s = S(u);
      s.goals += st.goals || 0;
      s.assists += st.assists || 0;
    }
    if (g.mvp) S(g.mvp).mvps++;
  }
  return Object.values(map).map((s) => ({ ...s, ga: s.goals + s.assists, pct: s.played ? Math.round((s.pts / (3 * s.played)) * 100) : 0 }));
}

export type View = 'table' | 'scorers' | 'assists' | 'mvp';

// critérios de desempate de cada tabela
export function sortFor(view: View, nameOf: (u: string) => string) {
  const by =
    view === 'table'
      ? (a: Standing, b: Standing) => b.pts - a.pts || b.won - a.won || b.gd - a.gd || b.ga - a.ga
      : view === 'scorers'
        ? (a: Standing, b: Standing) => b.goals - a.goals || b.assists - a.assists || a.played - b.played
        : view === 'assists'
          ? (a: Standing, b: Standing) => b.assists - a.assists || b.goals - a.goals || a.played - b.played
          : (a: Standing, b: Standing) => b.mvps - a.mvps || b.ga - a.ga || a.played - b.played;
  return (a: Standing, b: Standing) => by(a, b) || nameOf(a.uid).localeCompare(nameOf(b.uid));
}
