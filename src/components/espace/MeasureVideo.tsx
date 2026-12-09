import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Pause, Play, PencilLine, PlayCircle, X } from 'lucide-react';
import MeasureGuide, { GUIDE_NUM } from './MeasureGuide';
import type { MeasureKey } from '../../lib/sizing';
import { BOUTIQUE } from '../../data/boutique';
import { useT, type TKey } from '../../i18n';

/** Ordre du guide : la préparation, puis les mesures dans l'ordre du schéma. */
const STEPS: (MeasureKey | 'prep')[] = ['prep', ...(Object.keys(GUIDE_NUM) as MeasureKey[]).sort((a, b) => GUIDE_NUM[a]! - GUIDE_NUM[b]!)];
const DURATION = 7000;

/**
 * Guide animé pour prendre ses mesures : chaque étape dessine le mètre ruban sur la silhouette et
 * explique le geste. Lecture automatique (coupée si l'utilisateur préfère moins d'animations),
 * pause, précédent / suivant, et « Saisir » pour remplir directement la mesure montrée.
 * Si la boutique a renseigné une vraie vidéo (`videoMesures` dans boutique.json), un lien y mène.
 */
export default function MeasureVideo({ onClose, onPick }: { onClose: () => void; onPick: (k: MeasureKey) => void }) {
  const { t } = useT();
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(!reduced);
  const step = STEPS[i];
  const last = i === STEPS.length - 1;
  const go = useCallback((n: number) => setI(Math.max(0, Math.min(STEPS.length - 1, n))), []);

  useEffect(() => {
    if (!playing) return;
    const id = setTimeout(() => (last ? setPlaying(false) : setI((x) => x + 1)), DURATION);
    return () => clearTimeout(id);
  }, [i, playing, last]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') go(i + 1);
      else if (e.key === 'ArrowLeft') go(i - 1);
      else if (e.key === ' ') { e.preventDefault(); setPlaying((p) => !p); }
    };
    const hide = () => document.hidden && setPlaying(false);
    window.addEventListener('keydown', key);
    document.addEventListener('visibilitychange', hide);
    return () => { window.removeEventListener('keydown', key); document.removeEventListener('visibilitychange', hide); };
  }, [i, go, onClose]);

  const video = BOUTIQUE.videoMesures;
  // Rendu au niveau de la page : un parent « verre » (backdrop-filter) piégerait la fenêtre fixe
  return createPortal(
    <div className="modal" role="dialog" aria-modal="true" aria-label={t('mv.title')} onClick={onClose}>
      <div className="modal-card mv-card" onClick={(e) => e.stopPropagation()}>
        <button className="icon-btn close" onClick={onClose} aria-label={t('common.close')} data-close><X size={20} /></button>
        <div className="mv-bars" aria-hidden="true">
          {STEPS.map((s, n) => (
            <span key={s} className={n < i ? 'done' : n === i ? (playing ? 'on run' : 'on') : ''} style={{ ['--d' as string]: `${DURATION}ms` }} />
          ))}
        </div>
        <p className="eyebrow">{t('mv.title')} · {t('mv.step', { n: i + 1, total: STEPS.length })}</p>
        <div className="mv-stage" key={step}>
          <MeasureGuide active={step === 'prep' ? null : step} animate />
        </div>
        <h3 className="mv-h">
          {step === 'prep' ? t('mv.prepTitle') : <><b className="mb-num">{GUIDE_NUM[step]}</b> {t(`mb.${step}` as TKey)}</>}
        </h3>
        <p className="mv-text" aria-live="polite">{step === 'prep' ? t('mv.prep') : t(`mb.how.${step}` as TKey)}</p>
        <div className="mv-controls">
          <button className="icon-btn" onClick={() => go(i - 1)} disabled={i === 0} aria-label={t('mv.prev')}><ChevronLeft size={20} /></button>
          <button className="icon-btn mv-play" onClick={() => setPlaying((p) => !p)} aria-label={playing ? t('mv.pause') : t('mv.play')}>
            {playing ? <Pause size={20} /> : <Play size={20} />}
          </button>
          <button className="icon-btn" onClick={() => go(i + 1)} disabled={last} aria-label={t('mv.next')}><ChevronRight size={20} /></button>
          {step !== 'prep' && (
            <button className="btn small primary" onClick={() => { onPick(step); onClose(); }}><PencilLine size={15} /> {t('mv.enter')}</button>
          )}
        </div>
        {video && (
          <a className="btn small ghost mv-real" href={video} target="_blank" rel="noopener noreferrer"><PlayCircle size={15} /> {t('mv.real')}</a>
        )}
      </div>
    </div>
  , document.body);
}
