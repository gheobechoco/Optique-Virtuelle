import { MEASURE_KEYS, type MeasureKey, type Measures } from './sizing';
import type { T, TKey } from '../i18n';

const UNIT: Partial<Record<MeasureKey, string>> = { height: 'cm', weight: 'kg' };

/** Texte des mesures, prêt à envoyer à un tailleur (WhatsApp) ou à copier. */
export function measuresText(m: Measures, t: T): string {
  const lines = MEASURE_KEYS.filter((k) => m[k]).map((k) => `• ${t(`mb.${k}` as TKey)} : ${m[k]} ${UNIT[k] ?? 'cm'}`);
  if (!lines.length) return '';
  const meta = [
    m.source && t(`mb.src.${m.source}` as TKey) + (m.by ? ` (${m.by})` : ''),
    m.date && new Date(m.date).toLocaleDateString(),
    m.fit && t(`mb.fit.${m.fit}` as TKey),
  ].filter(Boolean);
  return [t('mb.shareTitle'), ...lines, ...(meta.length ? ['', meta.join(' · ')] : [])].join('\n');
}

