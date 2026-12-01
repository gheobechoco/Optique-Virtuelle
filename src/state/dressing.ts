import { useCallback, useEffect, useState } from 'react';

/** Dressing virtuel : tenues enregistrées sur l'appareil (localStorage). */
export interface SavedOutfit {
  id: string;
  name: string;
  avatar: string;
  items: string[]; // clés produit
  date: number;
}

const KEY = 'ov-dressing';
const read = (): SavedOutfit[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as SavedOutfit[];
  } catch {
    return [];
  }
};

export function useDressing() {
  const [saved, setSaved] = useState<SavedOutfit[]>(read);
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(saved));
    } catch {
      /* stockage indisponible */
    }
  }, [saved]);
  const save = useCallback((o: Omit<SavedOutfit, 'id' | 'date'>) => {
    setSaved((s) => [{ ...o, id: Math.random().toString(36).slice(2, 9), date: Date.now() }, ...s].slice(0, 30));
  }, []);
  const remove = useCallback((id: string) => setSaved((s) => s.filter((o) => o.id !== id)), []);
  return { saved, save, remove };
}
