/** Distances pour « Couturiers près de chez moi ». La position de la cliente ne quitte jamais le téléphone. */
export interface Point { lat: number; lng: number }

/** Distance à vol d'oiseau en km (formule de haversine). */
export function distanceKm(a: Point, b: Point): number {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** « 650 m », « 2,4 km », « 18 km ». */
export const formatKm = (km: number, locale?: string) =>
  km < 1 ? `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m` : `${km.toLocaleString(locale, { maximumFractionDigits: km < 10 ? 1 : 0 })} km`;

/** Trie par distance ; les éléments sans position passent à la fin (dans l'ordre d'origine). */
export function byDistance<T extends Partial<Point>>(items: T[], from: Point | null): (T & { km?: number })[] {
  const withKm = items.map((x) => ({ ...x, km: from && x.lat != null && x.lng != null ? distanceKm(from, { lat: x.lat, lng: x.lng }) : undefined }));
  return withKm.sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity));
}
