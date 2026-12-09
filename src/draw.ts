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

export interface DrawResult {
  teams: string[][];
  bench: string[]; // quem fica de fora e entra na próxima
  fixed: number; // quantos times saíram prontos de uma panelinha completa
}

/**
 * Sorteio "na hora": quantos times cabem pelo tamanho do campo, quem sobra fica de fora
 * (os últimos a confirmar) e panelinhas (grupos de amigos) ficam no mesmo time.
 * Uma panelinha com gente suficiente para um time inteiro entra como time fechado.
 * `players` vem na ordem de confirmação.
 */
export function drawGame(
  players: DrawPlayer[],
  opts: { teamCount: number; teamSize?: number | null; balanced?: boolean; benchExtra?: boolean; squads?: string[][]; tries?: number },
): DrawResult {
  const balanced = opts.balanced ?? true;
  const size = opts.teamSize && opts.teamSize > 0 ? opts.teamSize : null;
  let playing = players;
  let bench: string[] = [];
  let count = Math.max(2, opts.teamCount);
  if (opts.benchExtra && size && players.length >= size * 2) {
    count = Math.min(count, Math.floor(players.length / size));
    const keep = count * size;
    playing = players.slice(0, keep);
    bench = players.slice(keep).map((p) => p.uid);
  }
  count = Math.max(2, Math.min(count, playing.length || 2));

  // panelinhas entre quem vai jogar
  const byUid = new Map(playing.map((p) => [p.uid, p]));
  const used = new Set<string>();
  const blocks: DrawPlayer[][] = [];
  for (const sq of opts.squads ?? []) {
    const here = sq.filter((u) => byUid.has(u) && !used.has(u)).map((u) => byUid.get(u)!);
    if (here.length < 2) continue;
    here.forEach((p) => used.add(p.uid));
    blocks.push(here);
  }
  const cap = Math.ceil(playing.length / count);
  const fixedTeams: DrawPlayer[][] = [];
  const loose: DrawPlayer[] = playing.filter((p) => !used.has(p.uid));
  const groups: DrawPlayer[][] = [];
  for (const b of blocks) {
    const full = size ?? cap;
    if (b.length >= full && fixedTeams.length < count - 1) {
      fixedTeams.push(b.slice(0, full));
      loose.push(...b.slice(full));
    } else if (b.length > cap) {
      groups.push(b.slice(0, cap));
      loose.push(...b.slice(cap));
    } else groups.push(b);
  }
  const k = count - fixedTeams.length;
  const strength = (tm: DrawPlayer[]) => tm.reduce((s, p) => s + p.rating, 0);

  let best: string[][] = [];
  let bestScore = Infinity;
  for (let t = 0; t < (opts.tries ?? 400); t++) {
    const teams: DrawPlayer[][] = Array.from({ length: k }, () => []);
    const noise = () => (balanced ? Math.random() * 1.2 : Math.random() * 100);
    const pick = (n: number) => {
      // time com menos gente (cabendo n); empate: o mais fraco, ou aleatório sem equilíbrio
      let bi = -1;
      for (let i = 0; i < k; i++) {
        if (teams[i].length + n > cap && teams.some((x) => x.length + n <= cap)) continue;
        if (bi < 0) bi = i;
        else if (teams[i].length < teams[bi].length) bi = i;
        else if (teams[i].length === teams[bi].length && (balanced ? strength(teams[i]) < strength(teams[bi]) : Math.random() < 0.5)) bi = i;
      }
      return bi < 0 ? 0 : bi;
    };
    [...groups].sort((a, b) => b.length - a.length || Math.random() - 0.5).forEach((g) => teams[pick(g.length)].push(...g));
    loose
      .map((p) => ({ p, s: (balanced ? p.rating : 0) + noise() }))
      .sort((a, b) => b.s - a.s)
      .forEach(({ p }) => teams[pick(1)].push(p));
    const all = [...fixedTeams, ...teams];
    const sums = all.map(strength);
    const sizes = all.map((tm) => tm.length);
    const score = (balanced ? Math.max(...sums) - Math.min(...sums) : 0) + positionPenalty(all) + 10 * (Math.max(...sizes) - Math.min(...sizes));
    if (score < bestScore) {
      bestScore = score;
      best = all.map((tm) => tm.map((p) => p.uid));
    }
  }
  return { teams: best.sort(() => Math.random() - 0.5), bench, fixed: fixedTeams.length };
}

/** Quantos times sugerir: pelo tamanho do campo (mínimo 2, máximo 6). */
export function suggestTeams(n: number, size?: number | null): number {
  if (!size || !n) return 2;
  return Math.min(6, Math.max(2, Math.floor(n / size)));
}
