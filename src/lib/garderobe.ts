/**
 * Ma garde-robe, remplie toute seule : chaque article commandé y entre automatiquement,
 * et la cliente peut ajouter « Je l'ai déjà » depuis une fiche. Le Styliste s'en sert
 * pour proposer d'abord des tenues avec ce qu'elle possède.
 */
import { useEffect, useMemo, useState } from 'react';
import { pastOrders } from '../data/boutique';
import { loadJson, saveJson } from './lien';

const ADDED = 'ov-garde-robe';
const REMOVED = 'ov-garde-robe-retire';
const EVT = 'ov-garde-robe';

export function ownedKeys(): string[] {
  const removed = new Set(loadJson<string[]>(REMOVED, []));
  const fromOrders = pastOrders().flatMap((o) => o.lines.map((l) => l.key));
  return [...new Set([...loadJson<string[]>(ADDED, []), ...fromOrders])].filter((k) => !removed.has(k));
}

export function setOwned(key: string, own: boolean) {
  const added = loadJson<string[]>(ADDED, []).filter((k) => k !== key);
  const removed = loadJson<string[]>(REMOVED, []).filter((k) => k !== key);
  saveJson(ADDED, own ? [key, ...added] : added);
  saveJson(REMOVED, own ? removed : [key, ...removed]);
  window.dispatchEvent(new Event(EVT));
}

/** Clés des articles possédés (se met à jour quand on ajoute ou retire une pièce). */
export function useOwned(): Set<string> {
  const [keys, setKeys] = useState(ownedKeys);
  useEffect(() => {
    const up = () => setKeys(ownedKeys());
    window.addEventListener(EVT, up);
    window.addEventListener('storage', up);
    return () => {
      window.removeEventListener(EVT, up);
      window.removeEventListener('storage', up);
    };
  }, []);
  return useMemo(() => new Set(keys), [keys]);
}
