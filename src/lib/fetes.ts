import { BOUTIQUE, delayDays } from '../data/boutique';

/**
 * Calendrier des fêtes et cérémonies : pour anticiper les pics de commandes.
 * Les fêtes musulmanes suivent la lune : dates approximatives (± 1 jour), à confirmer chaque année.
 */
export interface Fete {
  id: string;
  date: string; // AAAA-MM-JJ
  approx?: boolean;
}

const FIXED: [string, string][] = [
  ['nouvelAn', '01-01'], ['valentin', '02-14'], ['femme', '03-08'], ['femmeGabon', '04-17'],
  ['travail', '05-01'], ['independance', '08-17'], ['rentree', '09-01'], ['toussaint', '11-01'],
  ['noel', '12-25'], ['reveillon', '12-31'],
];

// Aïd el-Fitr (Korité) et Aïd el-Kébir (Tabaski) : dates approximatives
const MOBILE: [string, string][] = [
  ['korite', '2026-03-20'], ['tabaski', '2026-05-27'],
  ['korite', '2027-03-10'], ['tabaski', '2027-05-17'],
  ['korite', '2028-02-27'], ['tabaski', '2028-05-05'],
];

/** Dimanche de Pâques (algorithme de Meeus / Jones / Butcher). */
function easter(y: number): string {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${y}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Fêtes des 12 prochains mois, triées par date. */
export function upcoming(now = new Date(), months = 12): Fete[] {
  const start = iso(now);
  const end = new Date(now);
  end.setMonth(end.getMonth() + months);
  const stop = iso(end);
  const out: Fete[] = [];
  for (const y of [now.getFullYear(), now.getFullYear() + 1]) {
    for (const [id, md] of FIXED) out.push({ id, date: `${y}-${md}` });
    out.push({ id: 'paques', date: easter(y) });
  }
  for (const [id, date] of MOBILE) out.push({ id, date, approx: true });
  return out.filter((f) => f.date >= start && f.date <= stop).sort((a, b) => a.date.localeCompare(b.date));
}

/** Délai habituel du sur-mesure (jours) avant une fête : la demande y est plus forte. */
export const DELAI_SUR_MESURE = 21;

/** Date limite pour commander : sur-mesure (couture + marge) et prêt-à-porter (livraison la plus longue). */
export function orderBefore(date: string) {
  const d = new Date(`${date}T12:00:00`);
  const minus = (days: number) => iso(new Date(d.getTime() - days * 86_400_000));
  const maxDelivery = Math.max(0, ...BOUTIQUE.livraison.map((z) => delayDays(z.delai)));
  return { surMesure: minus(DELAI_SUR_MESURE), pret: minus(maxDelivery + 1) };
}
