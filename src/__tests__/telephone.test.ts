import { describe, expect, it } from 'vitest';
import { waDigits } from '../lib/lien';

describe('numéros WhatsApp', () => {
  it('ajoute l’indicatif du Gabon et retire le 0', () => {
    expect(waDigits('077 12 34 56')).toBe('24177123456');
    expect(waDigits('066-11-22-33')).toBe('24166112233');
    expect(waDigits('77 12 34 56')).toBe('24177123456');
  });
  it('garde un numéro déjà international', () => {
    expect(waDigits('+241 77 12 34 56')).toBe('24177123456');
    expect(waDigits('00241 77 12 34 56')).toBe('24177123456');
    expect(waDigits('+33 6 12 34 56 78')).toBe('33612345678');
    expect(waDigits('')).toBe('');
  });
});
