/**
 * « Essayer sur moi » : la photo en pied de la cliente, gardée sur son téléphone,
 * et le passage d'une pièce de son armoire vers l'Essayage IA.
 * Rien n'est envoyé au service d'IA sans son accord explicite (consentement mémorisé, révocable).
 */
import { getPhoto, putPhoto, type ArmCat, type ArmItem } from './armoire';

const ME = '__moi__';
const CONSENT = 'ov-ia-consent-18'; // v2 : l'accord inclut désormais « j'ai 18 ans ou plus »
const PREFILL = 'ov-ai-prefill';

/** L'essayage par IA fonctionne pour le haut du corps et les robes (pas encore pour pantalons et chaussures). */
export const TRYABLE: ArmCat[] = ['haut', 'veste', 'robe', 'ensemble'];

const DESC: Partial<Record<ArmCat, string>> = {
  haut: 'top', veste: 'jacket', robe: 'dress', ensemble: 'outfit',
};
export const aiDescription = (cat: ArmCat, color: string) => `${color} ${DESC[cat] ?? 'garment'}`;

export async function saveMyPhoto(src: string) {
  const blob = await (await fetch(src)).blob();
  await putPhoto(ME, blob);
}
export async function myPhoto(): Promise<string | null> {
  try {
    const b = await getPhoto(ME);
    return b ? URL.createObjectURL(b) : null;
  } catch {
    return null;
  }
}

export const hasConsent = () => { try { return localStorage.getItem(CONSENT) === '1'; } catch { return false; } };
export function setConsent(on: boolean) {
  try {
    if (on) localStorage.setItem(CONSENT, '1');
    else localStorage.removeItem(CONSENT);
  } catch { /* stockage indisponible */ }
}

export interface Prefill { armId: string; name: string; cat: ArmCat; color: string }
export function tryOnMe(item: ArmItem) {
  sessionStorage.setItem(PREFILL, JSON.stringify({ armId: item.id, name: item.name, cat: item.cat, color: item.colorName } satisfies Prefill));
  location.hash = 'ai';
}
// Gardé quelques secondes en mémoire : en mode strict, React monte deux fois le composant.
let last: { p: Prefill; at: number } | null = null;
export function takePrefill(): Prefill | null {
  try {
    const p = JSON.parse(sessionStorage.getItem(PREFILL) ?? 'null') as Prefill | null;
    sessionStorage.removeItem(PREFILL);
    if (p) last = { p, at: Date.now() };
    return p ?? (last && Date.now() - last.at < 3000 ? last.p : null);
  } catch {
    return null;
  }
}
