import { describe, expect, it } from 'vitest';
import { byDistance, distanceKm, formatKm } from '../lib/proximite';

describe('couturiers près de chez moi', () => {
  it('distance Libreville – Port-Gentil ≈ 150 km', () => {
    const d = distanceKm({ lat: 0.39, lng: 9.45 }, { lat: -0.72, lng: 8.78 });
    expect(d).toBeGreaterThan(140);
    expect(d).toBeLessThan(155);
  });
  it('trie du plus proche au plus loin, sans position à la fin', () => {
    const r = byDistance([{ id: 'loin', lat: -0.72, lng: 8.78 }, { id: 'sans' }, { id: 'pres', lat: 0.4, lng: 9.45 }], { lat: 0.39, lng: 9.45 });
    expect(r.map((x) => x.id)).toEqual(['pres', 'loin', 'sans']);
  });
  it('format lisible', () => {
    expect(formatKm(0.63, 'fr')).toBe('650 m');
    expect(formatKm(2.44, 'fr')).toBe('2,4 km');
    expect(formatKm(18.2, 'fr')).toBe('18 km');
  });
});
