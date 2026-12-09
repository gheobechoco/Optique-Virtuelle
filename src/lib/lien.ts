/**
 * Liens « autoportants » : les données d'une commande sont écrites dans le lien lui-même
 * (après le « # », jamais envoyé au serveur). Le lien fonctionne donc sur le téléphone du client
 * sans base de données en ligne. Quand la base sera branchée, le lien ne portera plus qu'un jeton.
 *
 * Limite assumée : la personne qui reçoit le lien pourrait le modifier. La version qui fait foi
 * reste celle de l'atelier (gardée sur son téléphone) et le message WhatsApp de validation.
 */

const toB64Url = (bytes: Uint8Array) => {
  let s = '';
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64Url = (s: string) => {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
};

export function encodeData(obj: unknown): string {
  return toB64Url(new TextEncoder().encode(JSON.stringify(obj)));
}

export function decodeData<T>(s: string): T | null {
  try {
    return JSON.parse(new TextDecoder().decode(fromB64Url(s))) as T;
  } catch {
    return null;
  }
}

/** Adresse de la page courante sans le « # » (fonctionne en local et sur GitHub Pages). */
export const appBase = () => `${location.origin}${location.pathname}`;

/** Lien complet vers une route de l'application portant des données. */
export const dataLink = (route: string, obj: unknown) => `${appBase()}#${route}/${encodeData(obj)}`;

/**
 * Numéro au format international de wa.me (chiffres seulement, avec l'indicatif).
 * Numéro gabonais local « 077 12 34 56 » (0 + 8 chiffres) → 24177123456 : on ajoute 241 et le 0 tombe.
 * 8 chiffres sans le 0 (« 77 12 34 56 ») → 241 devant. « 00 » international retiré.
 * Un numéro déjà international (241…, 33…) est gardé tel quel.
 */
export function waDigits(phone: string): string {
  let d = (phone ?? '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (/^0\d{8}$/.test(d)) return `241${d.slice(1)}`;
  if (/^[1-9]\d{7}$/.test(d)) return `241${d}`;
  return d;
}

/** Lien WhatsApp vers un numéro (ou sans numéro : la personne choisit le contact). */
export const waLink = (phone: string, text: string) => `https://wa.me/${waDigits(phone)}?text=${encodeURIComponent(text)}`;

/** Lecture / écriture JSON dans le stockage local, sans jamais planter. */
export function loadJson<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
export function saveJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* stockage plein ou bloqué */
  }
}

export const shortId = () => Math.random().toString(36).slice(2, 8).toUpperCase();
