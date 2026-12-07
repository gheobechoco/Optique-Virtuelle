/**
 * Commande de groupe, version sans serveur. L'organisateur crée le groupe et partage un lien ;
 * chaque participant remplit son choix et ses mesures, puis renvoie sa fiche par WhatsApp.
 * La fiche contient une ligne « OVG: » que l'organisateur colle dans son récapitulatif.
 */
import type { MeasureKey } from './sizing';
import { decodeData, encodeData, loadJson, saveJson } from './lien';

export interface Groupe {
  k: 'groupe';
  id: string;
  titre: string;
  date?: string;
  atelier: string;
  tissu: string;
  /** Options [libellé, prix FCFA]. */
  options: [string, number][];
  limMes?: string;
  limPay?: string;
  org: { nom: string; tel: string };
}

export interface Participant {
  g: string;
  nom: string;
  tel: string;
  opt: number;
  mes: Partial<Record<MeasureKey, number>>;
  /** Champs tenus par l'organisateur. */
  paye?: boolean;
  recu?: string;
}

const PREFIX = 'OVG:';
export const participantCode = (p: Participant) => `${PREFIX}${encodeData(p)}`;

/** Retrouve les fiches dans un texte collé (un ou plusieurs messages WhatsApp). */
export function parseParticipants(text: string): Participant[] {
  const out: Participant[] = [];
  for (const m of text.matchAll(/OVG:([A-Za-z0-9_-]+)/g)) {
    const p = decodeData<Participant>(m[1]);
    if (p && p.g && p.nom) out.push(p);
  }
  return out;
}

export interface GroupeOrga {
  groupe: Groupe;
  participants: Participant[];
}
const KEY = 'ov-groupes';
export const loadGroupes = () => loadJson<GroupeOrga[]>(KEY, []);
export const saveGroupes = (g: GroupeOrga[]) => saveJson(KEY, g);

/** Ajoute ou remplace (même nom + téléphone) des participants, en gardant les champs de l'organisateur. */
export function merge(list: Participant[], incoming: Participant[]): Participant[] {
  const res = [...list];
  for (const p of incoming) {
    const i = res.findIndex((x) => x.nom.trim().toLowerCase() === p.nom.trim().toLowerCase() && x.tel === p.tel);
    const withDate = { ...p, recu: new Date().toISOString() };
    if (i >= 0) res[i] = { ...withDate, paye: res[i].paye };
    else res.push(withDate);
  }
  return res;
}
