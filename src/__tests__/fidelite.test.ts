import { describe, expect, it } from 'vitest';
import { balance, pointsFor, redeemable, type Mouvement } from '../lib/fidelite';

const CFG = { valeurPoint: 20, minimum: 50, plafond: 50 };
const m = (points: number, dispo: number): Mouvement => ({ id: String(Math.random()), date: 0, points, raison: 'commande', dispo });

describe('points fidélité', () => {
  it('1 point par tranche entière', () => {
    expect(pointsFor(41000, 1000)).toBe(41);
    expect(pointsFor(999, 1000)).toBe(0);
  });
  it('points en attente jusqu’à la fin du délai de retour', () => {
    expect(balance([m(40, 100), m(30, 500), { ...m(-20, 0), raison: 'utilise' }], 200)).toEqual({ dispo: 20, attente: 30 });
  });
  it('remise plafonnée à 50 % du panier et minimum respecté', () => {
    expect(redeemable(49, 100000, CFG)).toBe(0);
    expect(redeemable(300, 100000, CFG)).toBe(300);
    expect(redeemable(300, 10000, CFG)).toBe(250); // 50 % de 10 000 = 5 000 FCFA = 250 points
    expect(redeemable(300, 1500, CFG)).toBe(0); // plafond 37 points < minimum
  });
});
