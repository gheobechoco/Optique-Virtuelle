/**
 * Mode « économie de données » : pour les petits forfaits. La 3D (plusieurs Mo) ne se charge que
 * si on la demande. Activé d'office quand le téléphone signale déjà « économiseur de données ».
 */
import { useEffect, useState } from 'react';

const KEY = 'ov-eco';
const OK = 'ov-eco-3d-ok';
const EVT = 'ov-eco';

type Conn = { saveData?: boolean; effectiveType?: string };
const conn = () => (navigator as Navigator & { connection?: Conn }).connection;

export function ecoOn(): boolean {
  try {
    const v = localStorage.getItem(KEY);
    if (v !== null) return v === '1';
  } catch {
    /* ignore */
  }
  const c = conn();
  return !!c?.saveData || c?.effectiveType === '2g' || c?.effectiveType === 'slow-2g';
}

export function setEco(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? '1' : '0');
    if (on) sessionStorage.removeItem(OK);
  } catch {
    /* ignore */
  }
  document.documentElement.classList.toggle('eco', on);
  window.dispatchEvent(new Event(EVT));
}

/** La 3D a été acceptée pour cette visite (le choix ne dure que la session). */
export function allow3d() {
  try {
    sessionStorage.setItem(OK, '1');
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(EVT));
}
const allowed3d = () => {
  try {
    return sessionStorage.getItem(OK) === '1';
  } catch {
    return false;
  }
};

/** État courant : mode actif, et faut-il bloquer la 3D tant qu'on ne l'a pas demandée. */
export function useEco() {
  const read = () => ({ on: ecoOn(), gate3d: ecoOn() && !allowed3d() });
  const [s, setS] = useState(read);
  useEffect(() => {
    const up = () => setS(read());
    window.addEventListener(EVT, up);
    return () => window.removeEventListener(EVT, up);
  }, []);
  return s;
}

// Classe sur <html> dès le chargement (animations allégées)
if (typeof document !== 'undefined') document.documentElement.classList.toggle('eco', ecoOn());
