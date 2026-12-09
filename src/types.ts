import type { FavTeam } from './teams';
export type { FavTeam };

export type PayStatus = 'pending' | 'review' | 'paid' | 'rejected';

export interface Group {
  id: string;
  name: string;
  location: string;
  payInfo: string; // chave Pix, PayID, dados bancários...
  currency: string; // AUD, BRL, EUR...
  price: number;
  spots: number;
  format?: number; // jogadores por time: 5 (futsal), 7 (society), 11 (campo)...
  ownerId: string;
  admins: string[];
  members: string[];
  code: string;
  timeZone?: string;
  playersCanScore?: boolean; // quem jogou pode lançar o resultado (padrão: sim)
}

export interface Member {
  uid: string;
  name: string;
  joinedAt: number;
  team?: FavTeam;
  pos?: Position; // posição preferida
  selfLevel?: number; // autoavaliação: 2 iniciante, 3 intermediário, 4 avançado
}

export type Position = 'gk' | 'def' | 'mid' | 'fwd';

export interface PlayerStat {
  goals: number;
  assists: number;
}

export interface Game {
  id: string;
  when: number; // epoch ms
  price: number;
  spots: number;
  format?: number;
  place: string;
  notes: string;
  createdAt: number;
  createdBy?: string;
  reminderSent?: boolean;
  teams?: string[][]; // uids por time
  teamCount?: number;
  scores?: number[]; // placar por time
  stats?: Record<string, PlayerStat>;
  mvp?: string;
  resultAt?: number | null; // quando o resultado foi lançado
  resultBy?: string; // quem lançou
}

export interface Rsvp {
  uid: string;
  going: boolean;
  at: number;
  status: PayStatus;
  receiptUrl?: string;
  receiptPath?: string;
  receiptAt?: number;
  reviewedBy?: string;
  reviewedAt?: number;
}

export interface Message {
  id: string;
  uid: string;
  name: string;
  text: string;
  at: number;
}

export type ExpenseKind = 'split' | 'kitty';

// Despesa do caixa: compra dividida (ex.: bola) ou vaquinha (ex.: coletes)
export interface Expense {
  id: string;
  kind: ExpenseKind;
  title: string;
  total: number; // split: valor pago; kitty: meta (0 = sem meta)
  createdBy: string; // quem comprou / recebe o dinheiro
  payTo: string;
  participants?: string[]; // split: quem divide (inclui quem comprou, se ele também paga a parte dele)
  receiptUrl?: string; // recibo da compra
  receiptPath?: string;
  at: number;
}

export interface Contrib {
  uid: string;
  amount: number;
  status: PayStatus;
  receiptUrl?: string;
  receiptPath?: string;
  receiptAt?: number;
  reviewedBy?: string;
  at: number;
}
