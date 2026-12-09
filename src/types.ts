import type { FavTeam } from './teams';
export type { FavTeam };

export type PayStatus = 'pending' | 'review' | 'paid' | 'rejected';

export interface Group {
  id: string;
  name: string;
  pro?: boolean; // dono do grupo é Pro (o servidor mantém)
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
  visibility?: 'private' | 'public'; // público: aparece na busca "perto de mim"
  joinMode?: 'open' | 'request'; // entrada livre ou com aprovação do organizador
  geo?: { lat: number; lng: number }; // onde o grupo joga (só para grupo público)
  geohash?: string;
  about?: string; // descrição curta para quem procura grupo
  joinCode?: string;
}

/** Cópia pública de um grupo aberto (mantida pelo servidor). */
export interface PublicGroup {
  id: string;
  name: string;
  location: string;
  about: string;
  lat: number;
  lng: number;
  geohash: string;
  format: number | null;
  price: number;
  currency: string;
  spots: number | null;
  joinMode: 'open' | 'request';
  memberCount: number;
  timeZone: string;
  nextAt: number | null;
  updatedAt: number;
  distanceKm?: number;
}

export interface JoinRequest {
  uid: string;
  name: string;
  at: number;
  status: 'pending' | 'approved' | 'rejected';
  team?: FavTeam;
  pos?: Position;
  selfLevel?: number;
  note?: string;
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
  bench?: string[]; // ficou de fora no sorteio (entra na próxima)
  drawnBy?: string; // quem sorteou
  drawnAt?: number;
  split?: boolean; // price é o custo total, dividido entre os confirmados
}

/** Panelinha: amigos que querem cair no mesmo time no sorteio. */
export interface Squad {
  id: string;
  name: string;
  members: string[];
  createdBy: string;
  at: number;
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
  tr?: Record<string, string>; // tradução automática por idioma (feita no servidor)
  lang?: string; // idioma detectado da mensagem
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

/** Time fixo (para amistosos contra outros times). */
export interface Club {
  id: string;
  name: string;
  city: string;
  about?: string;
  format: number; // jogadores por time
  ownerId: string;
  captains: string[];
  members: string[];
  code: string;
  open?: boolean; // aparece em "Times perto de mim" e aceita desafios
  geo?: { lat: number; lng: number };
  geohash?: string;
  record?: { w: number; d: number; l: number }; // calculado no servidor
  timeZone?: string;
}

/** Cópia pública de um time aberto (mantida pelo servidor). */
export interface PublicClub {
  id: string;
  name: string;
  city: string;
  about: string;
  lat: number;
  lng: number;
  geohash: string;
  format: number;
  memberCount: number;
  record: { w: number; d: number; l: number };
  distanceKm?: number;
}

export type ChallengeStatus = 'pending' | 'accepted' | 'declined' | 'cancelled';

/** Amistoso: um time desafia outro. */
export interface Challenge {
  id: string;
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  when: number;
  place: string;
  note: string;
  format: number;
  status: ChallengeStatus;
  createdBy: string;
  createdAt: number;
  fromScore?: number;
  toScore?: number;
  resultBy?: string;
  resultAt?: number;
}

export interface ChallengeRsvp {
  uid: string;
  cid: string; // de qual time
  name: string;
  going: boolean;
  at: number;
}
