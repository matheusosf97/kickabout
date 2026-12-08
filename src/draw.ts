// Sorteio de times equilibrado pelo nível (1 a 5) de cada jogador.
// Faz várias tentativas aleatórias em "serpentina" e fica com a de menor diferença
// de força entre os times, para o sorteio ser justo mas não sempre igual.

export interface DrawPlayer {
  uid: string;
  rating: number;
}

export function drawTeams(players: DrawPlayer[], teamCount: number, balanced = true, tries = 400): string[][] {
  const n = Math.max(2, Math.min(teamCount, players.length || 2));
  let best: string[][] = [];
  let bestSpread = Infinity;

  for (let t = 0; t < (balanced ? tries : 1); t++) {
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
    const spread = Math.max(...sums) - Math.min(...sums);
    if (spread < bestSpread) {
      bestSpread = spread;
      best = teams.map((tm) => tm.map((p) => p.uid));
    }
  }
  // embaralha a ordem dos times para "Time 1" não ser sempre o mais forte
  return best.sort(() => Math.random() - 0.5);
}

export function teamStrength(uids: string[], ratingOf: (uid: string) => number): number {
  return uids.reduce((s, u) => s + ratingOf(u), 0);
}
