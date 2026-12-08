// Sorteio de times equilibrado pelo nível (1 a 5) de cada jogador.
// Faz várias tentativas aleatórias em "serpentina" e fica com a de menor diferença
// de força entre os times, para o sorteio ser justo mas não sempre igual.

import type { Position } from './types';

export interface DrawPlayer {
  uid: string;
  rating: number;
  pos?: Position;
}

// diferença entre o time com mais e o com menos jogadores de cada posição.
// Goleiro pesa mais: dois goleiros no mesmo time é o pior caso.
function positionPenalty(teams: DrawPlayer[][]): number {
  let pen = 0;
  for (const [pos, w] of [['gk', 3], ['def', 0.4], ['mid', 0.3], ['fwd', 0.4]] as const) {
    const counts = teams.map((tm) => tm.filter((p) => p.pos === pos).length);
    pen += w * (Math.max(...counts) - Math.min(...counts));
  }
  return pen;
}

export function drawTeams(players: DrawPlayer[], teamCount: number, balanced = true, tries = 400): string[][] {
  const n = Math.max(2, Math.min(teamCount, players.length || 2));
  let best: string[][] = [];
  let bestSpread = Infinity;

  for (let t = 0; t < (balanced ? tries : 60); t++) {
    const order = players
      .map((p) => ({ p, k: balanced ? p.rating + Math.random() * 1.2 : Math.random() }))
      .sort((a, b) => b.k - a.k)
      .map((x) => x.p);

    const teams: DrawPlayer[][] = Array.from({ length: n }, () => []);
    order.forEach((p, i) => {
      const round = Math.floor(i / n);
      const pos = i % n;
      const idx = round % 2 === 0 ? pos : n - 1 - pos;
      teams[idx].push(p);
    });

    const sums = teams.map((tm) => tm.reduce((s, p) => s + p.rating, 0));
    // sem equilibrar por nível, só tenta espalhar goleiros e posições
    const spread = (balanced ? Math.max(...sums) - Math.min(...sums) : 0) + positionPenalty(teams);
    if (spread < bestSpread) {
      bestSpread = spread;
      best = teams.map((tm) => tm.map((p) => p.uid));
    }
  }
  // embaralha a ordem dos times para "Time 1" não ser sempre o mais forte
  return best.sort(() => Math.random() - 0.5);
}

export function teamStrength(uids: string[], ratingOf: (uid: string) => number): number {
  return Math.round(uids.reduce((s, u) => s + ratingOf(u), 0) * 10) / 10;
}
