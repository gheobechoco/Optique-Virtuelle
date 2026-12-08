import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useT } from '../../i18n';

/**
 * Petite pastille « ! » discrète : l'explication n'apparaît que si on la touche.
 * Remplace les paragraphes d'explication pour alléger les pages.
 */
export default function Hint({ children, label }: { children: ReactNode; label?: string }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ left: number; top: number; arrow: number; up: boolean } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const place = () => {
      const r = btn.current?.getBoundingClientRect();
      if (!r) return;
      const W = Math.min(300, innerWidth - 32);
      const left = Math.min(Math.max(16, r.left + r.width / 2 - W / 2), innerWidth - W - 16);
      const up = r.bottom + 180 > innerHeight && r.top > 200;
      setPos({ left, top: up ? r.top - 10 : r.bottom + 10, arrow: r.left + r.width / 2 - left, up });
    };
    place();
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent) {
        if (e.key === 'Escape') setOpen(false);
        return;
      }
      if (!pop.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  return (
    <>
      <button ref={btn} type="button" className={open ? 'hint-dot open' : 'hint-dot'} onClick={() => setOpen((o) => !o)}
        aria-expanded={open} aria-controls={id} aria-label={label ?? t('hint.more')} title={label ?? t('hint.more')}>
        !
      </button>
      {open && pos && createPortal(
        <div ref={pop} id={id} role="tooltip" className={pos.up ? 'hint-pop up' : 'hint-pop'}
          style={{ left: pos.left, top: pos.top, width: Math.min(300, innerWidth - 32), ['--arrow' as string]: `${pos.arrow}px` }}>
          {children}
        </div>,
        document.body,
      )}
    </>
  );
}
