import { describe, expect, it } from 'vitest';
import { advise, shiftSize } from '../lib/sizing';

describe('taille conseillée', () => {
  it('coupe « taille petit » : taille au-dessus, si elle existe', () => {
    expect(shiftSize('M', 'petit')).toBe('L');
    expect(shiftSize('M', 'grand')).toBe('S');
    expect(shiftSize('M', 'normal')).toBe('M');
    expect(shiftSize('XXL', 'petit')).toBe('XXL');
    expect(shiftSize('M', 'petit', ['S', 'M'])).toBe('M');
  });
  it('sans mensuration utile : pas de conseil', () => {
    expect(advise({}, 'female')).toBeNull();
  });
  it('des tours plus grands donnent une taille plus grande', () => {
    const order = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
    const small = advise({ chest: 82, waist: 64, hips: 90 }, 'female')!;
    const big = advise({ chest: 112, waist: 96, hips: 120 }, 'female')!;
    expect(order.indexOf(big.top)).toBeGreaterThan(order.indexOf(small.top));
    expect(order.indexOf(big.bottom)).toBeGreaterThan(order.indexOf(small.bottom));
    expect(small.estimated).toBe(false);
  });
});
