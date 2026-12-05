/**
 * Essayage réaliste par IA (IDM-VTON, espace public Hugging Face) : une vraie personne en photo
 * habillée avec la photo d'un vrai vêtement. Utilisé par la cabine (mode « Réaliste ») et le studio IA.
 *
 * ⚠️ IDM-VTON est sous licence CC BY-NC-SA 4.0 : usage non commercial (démonstration). Pour vendre,
 * brancher un service d'essayage commercial à la place de `runTryOn` (même entrée, même sortie).
 */
import { toPngBlob } from './image';
import type { Product } from '../data/wardrobe';

export const DEFAULT_SPACE = 'yisol/IDM-VTON';
const SETTINGS_KEY = 'ov-ai-settings';
const CACHE = 'ov-essayages-v1';

export interface TryOnSettings {
  space: string;
  token: string;
  steps: number;
  seed: number;
}

export function tryOnSettings(): TryOnSettings {
  const base = { space: DEFAULT_SPACE, token: '', steps: 30, seed: 42 };
  try {
    return { ...base, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') };
  } catch {
    return base;
  }
}

export type TryOnStatus = { stage: 'prep' | 'connect' | 'generating' } | { stage: 'queue'; position?: number };

export class TryOnError extends Error {
  quota: boolean;
  constructor(message: string, quota: boolean) {
    super(message);
    this.quota = quota;
  }
}

/** Habille `person` (URL d'image) avec `garment` (URL d'image). Renvoie l'URL de l'image générée. */
export async function runTryOn(person: string, garment: string, description: string, onStatus?: (s: TryOnStatus) => void): Promise<string> {
  const settings = tryOnSettings();
  onStatus?.({ stage: 'prep' });
  const [{ Client, handle_file }, humanBlob, garmentBlob] = await Promise.all([
    import('@gradio/client'),
    toPngBlob(person),
    toPngBlob(garment), // transparence remplie de blanc : le modèle attend un fond uni
  ]);
  onStatus?.({ stage: 'connect' });
  const token = settings.token.trim();
  try {
    const client = await Client.connect(settings.space.trim() || DEFAULT_SPACE, {
      ...(token.startsWith('hf_') ? { token: token as `hf_${string}` } : {}),
    });
    const job = client.submit('/tryon', {
      dict: { background: handle_file(humanBlob), layers: [], composite: null },
      garm_img: handle_file(garmentBlob),
      garment_des: description,
      is_checked: true, // masque automatique
      is_checked_crop: false,
      denoise_steps: settings.steps,
      seed: settings.seed,
    });
    for await (const ev of job) {
      if (ev.type === 'status') {
        if (ev.stage === 'error') throw new Error(typeof ev.message === 'string' && ev.message ? ev.message : 'Erreur côté serveur IA');
        if (ev.stage === 'pending') onStatus?.({ stage: 'queue', position: typeof ev.position === 'number' ? ev.position + 1 : undefined });
        else if (ev.stage === 'generating') onStatus?.({ stage: 'generating' });
      } else if (ev.type === 'data') {
        const out = (ev.data as Array<{ url?: string } | string>)[0];
        const url = typeof out === 'string' ? out : out?.url;
        if (!url) throw new Error('Réponse IA inattendue');
        return url;
      }
    }
    throw new Error('La connexion au serveur IA a été interrompue');
  } catch (e) {
    const raw = e instanceof Error ? e.message : String((e as { title?: string })?.title ?? e);
    throw new TryOnError(raw, /quota|gpu|zerogpu|exceeded/i.test(raw));
  }
}

/** Photo du vêtement envoyée à l'IA : la vraie photo produit si elle existe, sinon le visuel de l'article. */
export function garmentPhoto(p: Pick<Product, 'image' | 'catalogImage' | 'thumb'>, asset: (s: string) => string, dressing: (s: string) => string) {
  return p.image ?? (p.catalogImage ? asset(p.catalogImage) : dressing(p.thumb));
}

// ------------------------------------------------------------------ cache des essayages (Cache API)
const keyUrl = (key: string) => `${location.origin}/__essayage__/${encodeURIComponent(key)}`;

export async function cachedTryOn(key: string): Promise<string | null> {
  try {
    const res = await (await caches.open(CACHE)).match(keyUrl(key));
    return res ? URL.createObjectURL(await res.blob()) : null;
  } catch {
    return null;
  }
}

/** Télécharge le résultat (les URL Hugging Face expirent) et le garde sur l'appareil. */
export async function storeTryOn(key: string, url: string): Promise<string> {
  const blob = await (await fetch(url)).blob();
  try {
    await (await caches.open(CACHE)).put(keyUrl(key), new Response(blob, { headers: { 'Content-Type': blob.type || 'image/png' } }));
  } catch {
    /* stockage indisponible : on affiche quand même */
  }
  return URL.createObjectURL(blob);
}
