/**
 * Client de l'API du serveur (PostgREST devant la base PostgreSQL, voir db/README.md).
 * Sans VITE_API_URL (site publié sur GitHub Pages aujourd'hui), rien ne change : le site fonctionne sans serveur.
 * Avec VITE_API_URL (ex. http://localhost:3000 en local), le stock vient de la base et les commandes y sont
 * enregistrées. Si le serveur ne répond pas, le site retombe sur le mode sans serveur.
 */
import { useSyncExternalStore } from 'react';

export const API_URL = String(import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');
export const apiOn = API_URL !== '';

export class ApiError extends Error {
  /** Code PostgreSQL (« P0001 » : stock / rupture, « 42501 » : droits…) ou « reseau ». */
  code: string;
  status: number;
  constructor(message: string, code: string, status = 0) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

/** Erreur « métier » que la cliente doit voir (stock insuffisant, article en rupture, taille indisponible). */
export const isStockError = (e: unknown) => e instanceof ApiError && e.code === 'P0001';

async function request<T>(path: string, init: { method?: string; body?: unknown; token?: string; timeout?: number } = {}): Promise<T> {
  if (!apiOn) throw new ApiError('Serveur non configuré', 'reseau');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), init.timeout ?? 8000);
  let res: Response;
  try {
    res = await fetch(API_URL + path, {
      method: init.method ?? 'GET',
      signal: ctrl.signal,
      headers: {
        Accept: 'application/json',
        'Accept-Profile': 'boutique',
        ...(init.body !== undefined ? { 'Content-Type': 'application/json', 'Content-Profile': 'boutique' } : {}),
        ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
  } catch {
    throw new ApiError('Serveur injoignable', 'reseau');
  } finally {
    clearTimeout(timer);
  }
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new ApiError(data?.message ?? `Erreur ${res.status}`, data?.code ?? String(res.status), res.status);
  return data as T;
}

export const apiGet = <T>(path: string, token?: string) => request<T>(path, { token });
export const rpc = <T>(fn: string, args: Record<string, unknown>, token?: string) =>
  request<T>(`/rpc/${fn}`, { method: 'POST', body: args, token });

// ---------- stock par taille (lu une fois par visite) ----------
export interface StockServeur { statut: 'en_stock' | 'rupture' | 'brouillon'; tailles: Record<string, number> }
let stock: Record<string, StockServeur> | null = null;
let stockLoading = false;
const stockSubs = new Set<() => void>();
function loadStock() {
  if (!apiOn || stock || stockLoading) return;
  stockLoading = true;
  apiGet<{ cle: string; statut: StockServeur['statut']; variantes: { taille: string; stock: number }[] }[]>(
    '/produits?select=cle,statut,variantes(taille,stock)',
  )
    .then((rows) => {
      stock = Object.fromEntries(rows.map((r) => [r.cle, { statut: r.statut, tailles: Object.fromEntries(r.variantes.map((v) => [v.taille, v.stock])) }]));
      stockSubs.forEach((f) => f());
    })
    .catch(() => { /* serveur absent : le site garde ses propres informations */ })
    .finally(() => { stockLoading = false; });
}
export function useStockServeur() {
  return useSyncExternalStore(
    (f) => { stockSubs.add(f); loadStock(); return () => stockSubs.delete(f); },
    () => stock,
    () => null,
  );
}
/** Après une commande, le stock a changé : on le relira à la prochaine lecture. */
export function refreshStock() {
  stock = null;
  loadStock();
}

// ---------- zones de livraison (nom → identifiant en base) ----------
let zones: Promise<{ id: number; nom: string }[]> | null = null;
export const zonesServeur = () => (zones ??= apiGet<{ id: number; nom: string }[]>('/zones_livraison?select=id,nom').catch((e) => { zones = null; throw e; }));

// ---------- commande ----------
export interface CommandeServeur {
  reference: string;
  jeton_suivi: string;
  sous_total: number;
  remise: number;
  frais_livraison: number;
  total: number;
}
export async function passerCommande(c: {
  nom: string; telephone: string; zone: string; adresse: string; note: string; codePromo?: string; retrait: boolean;
  lignes: { cle: string; taille?: string; quantite: number }[];
}): Promise<CommandeServeur> {
  const zone = (await zonesServeur()).find((z) => z.nom === c.zone);
  return rpc<CommandeServeur>('passer_commande', {
    p: {
      client: { nom: c.nom, telephone: c.telephone },
      zone_id: zone?.id ?? null,
      adresse: c.adresse,
      note: c.note,
      code_promo: c.codePromo || null,
      retrait: c.retrait,
      lignes: c.lignes.map((l) => ({ cle: l.cle, taille: l.taille || 'unique', quantite: l.quantite })),
    },
  });
}
/** Lien de suivi d'une commande enregistrée (lisible sans compte). */
export const lienSuivi = (jeton: string) => `${location.origin}${location.pathname}#cmd/${jeton}`;

// ---------- suivi (page de la cliente) ----------
export interface SuiviServeur {
  reference: string;
  statut: 'nouvelle' | 'confirmee' | 'preparee' | 'expediee' | 'livree' | 'annulee';
  retrait: boolean;
  creneau: string;
  livreur: { nom: string; tel: string } | null;
  client: string;
  etapes: Record<string, string> | null;
  articles: { nom: string; taille: string; quantite: number }[] | null;
  maj: string;
}
export const suiviCommande = (jeton: string) => rpc<SuiviServeur | null>('suivi_livraison', { p_jeton: jeton });

// ---------- administration (jeton gardé pour la session de l'onglet) ----------
const SESSION = 'ov-admin-serveur';
export interface SessionAdmin { jeton: string; nom: string; expire: number }
export function sessionAdmin(): SessionAdmin | null {
  try {
    const s = JSON.parse(sessionStorage.getItem(SESSION) ?? 'null') as SessionAdmin | null;
    return s && s.expire * 1000 > Date.now() ? s : null;
  } catch {
    return null;
  }
}
export async function connexionAdmin(identifiant: string, motDePasse: string): Promise<SessionAdmin> {
  const r = await rpc<{ jeton?: string; nom?: string; expire?: number; erreur?: string }>('connexion_admin', { identifiant, mot_de_passe: motDePasse });
  if (!r.jeton) throw new ApiError(r.erreur ?? 'Connexion refusée', '28P01');
  const s = { jeton: r.jeton, nom: r.nom ?? '', expire: r.expire ?? 0 };
  try { sessionStorage.setItem(SESSION, JSON.stringify(s)); } catch { /* ignore */ }
  return s;
}
export const deconnexionAdmin = () => { try { sessionStorage.removeItem(SESSION); } catch { /* ignore */ } };
