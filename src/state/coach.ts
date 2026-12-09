import { useCallback, useEffect, useState } from 'react';
import type { Occasion } from '../lib/style';
import { CITIES, type Place } from '../lib/weather';

/** Données personnelles du Styliste, gardées sur l'appareil (localStorage). */
export interface CoachEvent {
  id: string;
  date: string; // AAAA-MM-JJ
  title: string;
  occasion: Occasion;
  /** Tenue préparée (clés produit). */
  outfit?: string[];
  /** Événement sur plusieurs jours (mariage au village…) : les moments partagent le même programme. */
  groupe?: { id: string; titre: string };
}

export interface JournalEntry {
  id: string;
  date: string;
  occasion: Occasion;
  items: string[];
  note?: string;
}

interface CoachData {
  place: Place;
  events: CoachEvent[];
  journal: JournalEntry[];
  reminders: boolean;
  notified: string[]; // événements déjà rappelés
}

const KEY = 'ov-styliste';
const EVENT = 'ov-styliste-change';

const load = (): CoachData => {
  const base: CoachData = { place: CITIES[0], events: [], journal: [], reminders: false, notified: [] };
  try {
    return { ...base, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return base;
  }
};

export function saveCoach(fn: (d: CoachData) => CoachData) {
  const next = fn(load());
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function useCoach() {
  const [data, setData] = useState<CoachData>(load);
  useEffect(() => {
    const sync = () => setData(load());
    window.addEventListener(EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);
  const update = useCallback((fn: (d: CoachData) => CoachData) => saveCoach(fn), []);
  return [data, update] as const;
}

export const coachId = () => Math.random().toString(36).slice(2, 10);

/**
 * Rappel la veille d'un événement : notification locale à l'ouverture de l'application.
 * (Un rappel application fermée exigerait un serveur Web Push.)
 */
export async function remindTomorrow(title: (e: CoachEvent) => string, body: string) {
  const d = load();
  if (!d.reminders || typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  const t = new Date();
  t.setDate(t.getDate() + 1);
  const tomorrow = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  const due = d.events.filter((e) => e.date === tomorrow && !d.notified.includes(e.id));
  if (!due.length) return;
  const reg = await navigator.serviceWorker?.getRegistration().catch(() => undefined);
  for (const e of due) {
    const opts = { body, icon: `${import.meta.env.BASE_URL}icons/icon-192-v2.png`, tag: `ov-${e.id}` };
    if (reg) await reg.showNotification(title(e), opts);
    else new Notification(title(e), opts);
  }
  saveCoach((x) => ({ ...x, notified: [...x.notified, ...due.map((e) => e.id)].slice(-100) }));
}
