import type { Game } from './types';

/** Valor que cada um paga. Com `split`, `price` é o custo total do jogo e é dividido entre os confirmados (arredonda o centavo para cima). */
export function share(game: Pick<Game, 'price' | 'split'>, confirmed: number): number {
  if (!game.split) return game.price;
  return Math.ceil((game.price * 100) / Math.max(1, confirmed)) / 100;
}
