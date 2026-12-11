import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Pause, Play, ShoppingBag, UserRound, Volume2, VolumeX, X } from 'lucide-react';
import { annoncer, cine, reduced, setSoundOn, soundOn, taireAnnonce } from '../../lib/fx';
import { price } from '../../lib/format';
import { effectivePrice, type Product } from '../../data/wardrobe';
import { useT } from '../../i18n';

export interface ShowSlide { id: string; name: string; photo: string; items: Product[]; who?: string }

const pad = (n: number) => String(n).padStart(2, '0');
/** Durée d'un passage : entrée sous le projecteur, pose, sortie. */
const HOLD = 5200;

/**
 * Défilé « cinéma » plein écran : la salle s'éteint, un projecteur s'allume sur chaque mannequin
 * qui avance vers la caméra, un bandeau titre (look, nom, prix) glisse en bas, une voix l'annonce.
 * Le passage suivant arrive seul ; pause, précédent / suivant, et sortie par Échap.
 * Moins d'animations demandées : simples fondus. Son coupé : ni voix ni bruitages.
 */
export default function Show({ slides, start, onClose, onTry, onAddAll }: {
  slides: ShowSlide[];
  start: number;
  onClose: () => void;
  onTry: (i: number) => void;
  onAddAll: (i: number) => void;
}) {
  const { t, lang } = useT();
  // -1 : générique d'ouverture ; slides.length : fin du défilé
  const [i, setI] = useState(-1);
  const [playing, setPlaying] = useState(true);
  const [sound, setSound] = useState(soundOn);
  const first = useRef(start);
  const box = useRef<HTMLDivElement>(null);
  const touch = useRef<number | null>(null);
  const calm = reduced();

  const go = useCallback((n: number) => {
    setI((cur) => {
      const next = cur === -1 && n > 0 ? first.current : Math.max(0, Math.min(slides.length, cur + n));
      return next;
    });
  }, [slides.length]);

  // Ouverture : la salle s'éteint, puis le premier passage
  useEffect(() => {
    cine('lightsOut');
    const id = setTimeout(() => setI(first.current), calm ? 600 : 1900);
    box.current?.focus();
    return () => { clearTimeout(id); taireAnnonce(); };
  }, [calm]);

  // Chaque passage : projecteur, annonce, puis le suivant
  useEffect(() => {
    if (i < 0 || i >= slides.length) return;
    const s = slides[i];
    cine('spot');
    const total = s.items.reduce((n, p) => n + effectivePrice(p), 0);
    const voix = setTimeout(() => annoncer(t('show.say', { n: i + 1, name: s.name, price: price(total).replace(/ | /g, ' ') }), lang), 700);
    return () => clearTimeout(voix);
  }, [i, slides, t, lang]);
  useEffect(() => {
    if (!playing || i < 0 || i >= slides.length) return;
    const id = setTimeout(() => go(1), HOLD);
    return () => clearTimeout(id);
  }, [i, playing, go, slides.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === ' ') { e.preventDefault(); setPlaying((p) => !p); }
      else return;
      e.stopPropagation();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [go, onClose]);

  // Précharge le passage suivant
  useEffect(() => {
    const n = slides[i + 1];
    if (n) new Image().src = n.photo;
  }, [i, slides]);

  const toggleSound = () => {
    const on = !sound;
    setSoundOn(on);
    setSound(on);
    if (!on) taireAnnonce();
  };

  const s = i >= 0 && i < slides.length ? slides[i] : null;
  const total = s ? s.items.reduce((n, p) => n + effectivePrice(p), 0) : 0;
  const ended = i >= slides.length;

  // Rendu à la racine : un parent animé (transform) décalerait le plein écran
  return createPortal(
    <div className={`show${calm ? ' calm' : ''}${playing ? '' : ' paused'}`} role="dialog" aria-modal="true" aria-label={t('show.title')} tabIndex={-1} ref={box}
      onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touch.current === null) return;
        const dx = e.changedTouches[0].clientX - touch.current;
        if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
        touch.current = null;
      }}>
      <div className="show-haze" aria-hidden />
      {i === -1 && (
        <div className="show-title" aria-live="polite">
          <span>{t('shop.eyebrow')}</span>
          <strong>{t('show.title')}</strong>
        </div>
      )}

      {s && (
        <div className="show-scene" key={s.id}>
          <div className="show-cone" aria-hidden />
          <div className="show-pool" aria-hidden />
          <img className="show-model" src={s.photo} alt={s.name} decoding="async" />
          <div className="show-third" aria-live="polite">
            <span className="show-n">{t('rw.look', { n: pad(i + 1) })}<small> / {pad(slides.length)}</small></span>
            <strong>{s.name}</strong>
            <span className="show-meta">{s.who ? `${s.who} · ` : ''}{t('common.pieces', { n: s.items.length })} · {price(total)}</span>
          </div>
          {playing && !calm && <div className="show-progress" aria-hidden style={{ animationDuration: `${HOLD}ms` }} />}
        </div>
      )}

      {ended && (
        <div className="show-title show-end">
          <span>{t('show.end')}</span>
          <strong>{t('show.thanks')}</strong>
          <button className="btn primary" onClick={() => setI(0)}><Play size={16} /> {t('show.again')}</button>
        </div>
      )}

      <div className="show-bar">
        <button className="show-btn show-nav" onClick={() => go(-1)} aria-label={t('rw.prev')} disabled={i <= 0}><ChevronLeft size={20} /></button>
        <button className="show-btn" onClick={() => setPlaying((p) => !p)} aria-label={t(playing ? 'show.pause' : 'show.play')}>
          {playing ? <Pause size={18} /> : <Play size={18} />}
        </button>
        <button className="show-btn show-nav" onClick={() => go(1)} aria-label={t('rw.next')} disabled={ended}><ChevronRight size={20} /></button>
        {s && (
          <>
            <button className="btn small show-cta" onClick={() => onTry(i)}><UserRound size={15} /> {t('show.try')}</button>
            <button className="btn small primary show-cta" onClick={() => onAddAll(i)}><ShoppingBag size={15} /> {t('show.addLook')}</button>
          </>
        )}
        <span className="show-spacer" />
        <button className="show-btn" onClick={toggleSound} aria-label={t(sound ? 'show.mute' : 'show.unmute')} aria-pressed={!sound}>
          {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
        </button>
      </div>
      <button className="show-btn show-close" onClick={onClose} aria-label={t('show.close')}><X size={20} /></button>
    </div>,
    document.body,
  );
}
