import { useEffect, useRef, useState } from 'react';
import { ChevronRight, Scissors } from 'lucide-react';
import { useT } from '../../i18n';
import { alaUne, atelierById, isFeatured, useCreateurs } from '../../lib/creations';
import { AtelierAvatar, MediaThumb } from './parts';

/**
 * Bannière « Créations des ateliers » : un ruban qui défile tout seul (toutes les 4 s),
 * s'arrête dès qu'on le touche, quand la page est cachée ou si l'utilisateur préfère moins d'animations.
 * Les vidéos n'y sont pas lues (aperçu + ▶) : elles se lancent dans le fil, à la demande.
 */
export default function CreationsBanner() {
  const { t } = useT();
  const s = useCreateurs();
  const list = alaUne(s).slice(0, 10);
  const strip = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const el = strip.current;
    if (!el || paused || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      const card = el.querySelector<HTMLElement>('.crb-card');
      const step = (card?.offsetWidth ?? 160) + 10;
      const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
      el.scrollTo({ left: end ? 0 : el.scrollLeft + step, behavior: 'smooth' });
    }, 4000);
    return () => window.clearInterval(id);
  }, [paused]);

  if (!list.length) return null;
  return (
    <section className="crb" aria-label={t('cr.bannerTitle')}>
      <header className="crb-head">
        <h2><Scissors size={16} /> {t('cr.bannerTitle')}</h2>
        <a className="crb-more" href="#fil">{t('cr.seeFeed')} <ChevronRight size={14} /></a>
      </header>
      <div
        className="crb-strip"
        ref={strip}
        onPointerDown={() => setPaused(true)}
        onFocus={() => setPaused(true)}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        {list.map((c) => {
          const a = atelierById(c.atelier, s);
          return (
            <a key={c.id} className="crb-card" href={`#fil/p/${c.id}`}>
              <MediaThumb m={c.media[0]} alt={c.titre} />
              {isFeatured(c, s) && <span className="crb-star">{t('cr.featured')}</span>}
              {c.exemple && <span className="cr-ex on-media">{t('cr.example')}</span>}
              <span className="crb-info">
                {a && <AtelierAvatar a={a} size={22} />}
                <span><strong>{c.titre}</strong><small>{a?.nom}</small></span>
              </span>
            </a>
          );
        })}
      </div>
    </section>
  );
}
