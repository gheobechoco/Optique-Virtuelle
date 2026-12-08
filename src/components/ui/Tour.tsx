import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { useT, type TKey } from '../../i18n';

/**
 * Visite guidée douce à la première visite d'une page : quelques bulles qui pointent les éléments
 * utiles (repérés par `data-tour`), puis plus jamais. « Revoir les astuces » (préférences) la relance.
 */
export interface TourStep { target: string; text: TKey }

const PREFIX = 'ov-tour-';
const RESET = 'ov-tour-reset';
const seen = (id: string) => {
  try {
    return localStorage.getItem(PREFIX + id) === '1';
  } catch {
    return true;
  }
};
const markSeen = (id: string) => {
  try {
    localStorage.setItem(PREFIX + id, '1');
  } catch {
    /* ignore */
  }
};

// eslint-disable-next-line react-refresh/only-export-components
export function resetTours() {
  try {
    Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).forEach((k) => localStorage.removeItem(k));
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(RESET));
}

export default function Tour({ id, steps }: { id: string; steps: TourStep[] }) {
  const { t } = useT();
  const [i, setI] = useState<number | null>(null);
  const [box, setBox] = useState<DOMRect | null>(null);

  // Démarre après un court délai (la page a fini d'apparaître), seulement si jamais vue
  useEffect(() => {
    let timer = 0;
    const start = () => {
      if (seen(id)) return;
      timer = window.setTimeout(() => setI(0), 1100);
    };
    start();
    window.addEventListener(RESET, start);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(RESET, start);
    };
  }, [id]);

  const visible = (sel: string) => {
    const el = document.querySelector(sel);
    return el && (el as HTMLElement).offsetParent !== null ? el : null;
  };
  // Saute les étapes dont l'élément n'est pas affiché (ex. bouton masqué sur mobile)
  useEffect(() => {
    if (i === null) return;
    if (i >= steps.length) {
      markSeen(id);
      setI(null);
      return;
    }
    const el = visible(steps[i].target);
    if (!el) return setI(i + 1);
    const r = el.getBoundingClientRect();
    if (r.top < 70 || r.bottom > innerHeight - 160) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [i, id, steps]);

  // La cliente touche ailleurs (une fiche, un bouton) : elle explore seule, la visite s'arrête pour de bon
  useEffect(() => {
    if (i === null) return;
    const onDown = (e: PointerEvent) => {
      if ((e.target as Element | null)?.closest('.tour')) return;
      markSeen(id);
      setI(null);
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => document.removeEventListener('pointerdown', onDown, true);
  }, [i, id]);

  const place = useCallback(() => {
    if (i === null || i >= steps.length) return;
    // une fenêtre (fiche, panier…) est ouverte par-dessus : la bulle se cache
    if (document.querySelector('[aria-modal="true"]')) return setBox(null);
    const el = visible(steps[i].target);
    setBox(el ? el.getBoundingClientRect() : null);
  }, [i, steps]);
  useLayoutEffect(() => {
    place();
    if (i === null) return;
    const iv = window.setInterval(place, 250); // suit le défilement en douceur
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      clearInterval(iv);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [i, place]);

  if (i === null || i >= steps.length || !box) return null;
  const finish = () => {
    markSeen(id);
    setI(null);
  };
  const below = box.bottom + 150 < innerHeight;
  const W = Math.min(280, innerWidth - 32);
  const left = Math.min(Math.max(16, box.left + box.width / 2 - W / 2), innerWidth - W - 16);
  const arrow = Math.min(Math.max(18, box.left + box.width / 2 - left), W - 18);
  const pad = 6;
  return (
    <div className="tour" role="dialog" aria-live="polite" aria-label={t('tour.label')}>
      <div className="tour-ring" style={{ left: box.left - pad, top: box.top - pad, width: box.width + pad * 2, height: box.height + pad * 2 }} />
      <div
        className={below ? 'tour-bubble below' : 'tour-bubble above'}
        key={i}
        style={{ left, width: W, top: below ? box.bottom + 14 : undefined, bottom: below ? undefined : innerHeight - box.top + 14, ['--arrow' as string]: `${arrow}px` }}
      >
        <p>{t(steps[i].text)}</p>
        <div className="tour-foot">
          <span className="tour-dots" aria-hidden>{steps.map((_, k) => <i key={k} className={k === i ? 'on' : ''} />)}</span>
          <button className="tour-skip" onClick={finish}>{t('tour.skip')}</button>
          <button className="tour-next" onClick={() => setI(i + 1)}>{i === steps.length - 1 ? t('tour.done') : t('tour.next')}</button>
        </div>
      </div>
    </div>
  );
}
