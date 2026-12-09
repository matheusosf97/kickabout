// "Com quem mais joguei": parceiros de time e adversários, pelos jogos com times e resultado.

export interface PartnerGame {
  teams?: string[][];
  scores?: number[];
  resultAt?: number | null;
  stats?: unknown;
}

export interface PartnerRow {
  uid: string;
  games: number;
  wins: number;
  draws: number;
  losses: number;
}

const done = (g: PartnerGame) => !!g.teams?.length && Array.isArray(g.scores) && g.scores.length === g.teams.length && (!!g.resultAt || !!g.stats);

/** Para o jogador `me`: com quem jogou no mesmo time e contra quem, com vitórias/empates/derrotas dele. */
export function partners(games: PartnerGame[], me: string): { with: PartnerRow[]; against: PartnerRow[] } {
  const w = new Map<string, PartnerRow>();
  const a = new Map<string, PartnerRow>();
  const add = (m: Map<string, PartnerRow>, uid: string, res: 'W' | 'D' | 'L') => {
    const r = m.get(uid) ?? { uid, games: 0, wins: 0, draws: 0, losses: 0 };
    r.games++;
    if (res === 'W') r.wins++;
    else if (res === 'D') r.draws++;
    else r.losses++;
    m.set(uid, r);
  };
  for (const g of games) {
    if (!done(g)) continue;
    const teams = g.teams!;
    const scores = g.scores!;
    const mine = teams.findIndex((t) => t.includes(me));
    if (mine < 0) continue;
    const best = Math.max(...scores);
    const top = scores.filter((s) => s === best).length;
    const res: 'W' | 'D' | 'L' = scores[mine] === best ? (top === 1 ? 'W' : 'D') : 'L';
    teams[mine].forEach((u) => u !== me && add(w, u, res));
    teams.forEach((t, i) => i !== mine && t.forEach((u) => add(a, u, res)));
  }
  const sort = (m: Map<string, PartnerRow>) => [...m.values()].sort((x, y) => y.games - x.games || y.wins - x.wins || x.losses - y.losses);
  return { with: sort(w), against: sort(a) };
}
