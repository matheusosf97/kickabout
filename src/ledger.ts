import type { Game, Rsvp } from './types';
import { share } from './price';

export interface LedgerRow {
  uid: string;
  games: number; // jogos em que estava na lista (fora a espera)
  paid: number; // jogos pagos
  paidAmt: number;
  owed: number; // jogos que ainda deve (pendente ou recusado)
  owedAmt: number;
  review: number; // comprovante esperando o organizador
  reviewAmt: number;
}

/** Quem jogou, quem pagou e quem deve, jogo a jogo. Só conta quem estava dentro das vagas; jogo grátis conta só presença. */
export function ledger(games: Game[], rsvps: Record<string, Rsvp[]>, until = Infinity): { rows: LedgerRow[]; total: { paidAmt: number; owedAmt: number; reviewAmt: number } } {
  const rows: Record<string, LedgerRow> = {};
  const row = (uid: string) => (rows[uid] ??= { uid, games: 0, paid: 0, paidAmt: 0, owed: 0, owedAmt: 0, review: 0, reviewAmt: 0 });
  for (const g of games) {
    if (g.when > until) continue;
    const cap = g.spots === 0 ? Infinity : g.spots || 14;
    const going = (rsvps[g.id] ?? []).filter((r) => r.going).sort((a, b) => a.at - b.at).slice(0, cap);
    const each = g.price > 0 ? share(g, going.length) : 0;
    for (const r of going) {
      const x = row(r.uid);
      x.games++;
      if (!each) continue;
      if (r.status === 'paid') {
        x.paid++;
        x.paidAmt += each;
      } else if (r.status === 'review') {
        x.review++;
        x.reviewAmt += each;
      } else {
        x.owed++;
        x.owedAmt += each;
      }
    }
  }
  const list = Object.values(rows).map((r) => ({ ...r, paidAmt: round(r.paidAmt), owedAmt: round(r.owedAmt), reviewAmt: round(r.reviewAmt) }));
  list.sort((a, b) => b.owedAmt - a.owedAmt || b.games - a.games);
  const sum = (k: 'paidAmt' | 'owedAmt' | 'reviewAmt') => round(list.reduce((s, r) => s + r[k], 0));
  return { rows: list, total: { paidAmt: sum('paidAmt'), owedAmt: sum('owedAmt'), reviewAmt: sum('reviewAmt') } };
}
const round = (n: number) => Math.round(n * 100) / 100;

/** Planilha (CSV) do relatório. Separador ";" abre direto no Excel em português; os números usam ponto. */
export function ledgerCsv(rows: LedgerRow[], nameOf: (uid: string) => string, headers: string[]): string {
  const q = (s: string | number) => {
    const v = String(s);
    return /[";\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
  };
  const lines = [headers.map(q).join(';')];
  for (const r of rows) lines.push([nameOf(r.uid), r.games, r.paid, r.paidAmt.toFixed(2), r.review, r.reviewAmt.toFixed(2), r.owed, r.owedAmt.toFixed(2)].map(q).join(';'));
  return '﻿' + lines.join('\n');
}
