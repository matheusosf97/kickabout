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
}

export interface Member {
  uid: string;
  name: string;
  joinedAt: number;
}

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
