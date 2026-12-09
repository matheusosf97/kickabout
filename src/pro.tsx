import React, { createContext, useContext } from 'react';

/** Por que a tela do Pro foi aberta (muda o título). */
export type ProReason = 'general' | 'groups' | 'dunning' | 'report' | 'translate';

const Ctx = createContext<(reason?: ProReason) => void>(() => {});
export const ProProvider = ({ open, children }: { open: (reason?: ProReason) => void; children: React.ReactNode }) => (
  <Ctx.Provider value={open}>{children}</Ctx.Provider>
);
/** Abre a tela "Seja Pro" de qualquer lugar do app. */
export const useOpenPro = () => useContext(Ctx);

/** Preço por moeda (mensal e anual). Os valores reais vêm da loja quando a assinatura estiver ligada. */
const PRICES: Record<string, [number, number]> = {
  BRL: [9.9, 99],
  AUD: [4.99, 49],
  USD: [2.99, 29.99],
  EUR: [2.99, 29.99],
  GBP: [2.49, 24.99],
};
export function proPrice(currency: string): { currency: string; month: number; year: number } {
  const cur = PRICES[currency] ? currency : 'USD';
  const [month, year] = PRICES[cur];
  return { currency: cur, month, year };
}
