import { describe, expect, it } from 'vitest';
import { applyPromo, delayDays, deliveryFee, zonesInTime, type PromoCode, type Zone } from '../data/boutique';

const CODES: PromoCode[] = [
  { code: 'DIX', type: 'pourcent', valeur: 10, minimum: 0, description: '' },
  { code: 'FIXE', type: 'montant', valeur: 5000, minimum: 50000, description: '' },
  { code: 'NOEL', type: 'pourcent', valeur: 20, minimum: 0, description: '', expire: '2026-12-31' },
];

describe('codes promo', () => {
  it('pourcentage arrondi à la centaine', () => {
    const r = applyPromo('dix', 12345, new Date(), CODES);
    expect(r).toMatchObject({ ok: true, discount: 1200 });
  });
  it('montant fixe avec minimum d’achat', () => {
    expect(applyPromo('FIXE', 40000, new Date(), CODES)).toMatchObject({ ok: false, reason: 'minimum', minimum: 50000 });
    expect(applyPromo(' fixe ', 60000, new Date(), CODES)).toMatchObject({ ok: true, discount: 5000 });
  });
  it('code inconnu', () => {
    expect(applyPromo('XYZ', 10000, new Date(), CODES)).toMatchObject({ ok: false, reason: 'unknown' });
  });
  it('expiration : valable le dernier jour, refusé le lendemain', () => {
    expect(applyPromo('NOEL', 10000, new Date('2026-12-31T20:00:00'), CODES).ok).toBe(true);
    expect(applyPromo('NOEL', 10000, new Date('2027-01-01T08:00:00'), CODES)).toMatchObject({ ok: false, reason: 'expired' });
  });
});

describe('livraison', () => {
  const zone: Zone = { zone: 'Ville', frais: 1500, delai: '24 à 48 h' };
  it('frais offerts au-delà du seuil', () => {
    expect(deliveryFee(zone, 50000, 100000)).toBe(1500);
    expect(deliveryFee(zone, 100000, 100000)).toBe(0);
    expect(deliveryFee(undefined, 5000, 100000)).toBe(0);
  });
  it('lecture des délais', () => {
    expect(delayDays('24 à 48 h')).toBe(2);
    expect(delayDays('2 à 5 jours')).toBe(5);
    expect(delayDays('Dès confirmation')).toBe(0);
  });
  it('zones qui arrivent à temps', () => {
    const zones: Zone[] = [zone, { zone: 'Intérieur', frais: 3000, delai: '2 à 5 jours' }];
    const now = new Date('2026-12-08T10:00:00');
    expect(zonesInTime('2026-12-10', now, zones).map((z) => z.zone)).toEqual(['Ville']);
    expect(zonesInTime('2026-12-20', now, zones)).toHaveLength(2);
  });
});
