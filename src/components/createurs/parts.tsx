import { BadgeCheck, Play } from 'lucide-react';
import { useT } from '../../i18n';
import { useMediaUrl, type AtelierPub, type Media } from '../../lib/creations';

/** Photo ronde d'un atelier (initiales s'il n'y en a pas). */
export function AtelierAvatar({ a, size = 36, ring = false }: { a: AtelierPub; size?: number; ring?: boolean }) {
  const url = useMediaUrl(a.avatar);
  const initials = a.nom.split(/\s+/).filter((w) => /\p{L}/u.test(w[0] ?? '')).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  return (
    <span className={ring ? 'cr-avatar ring' : 'cr-avatar'} style={{ width: size, height: size }}>
      {url ? <img src={url} alt="" loading="lazy" decoding="async" /> : <span>{initials}</span>}
    </span>
  );
}

/** Nom de l'atelier avec badge vérifié et étiquette « Exemple ». */
export function AtelierName({ a }: { a: AtelierPub }) {
  const { t } = useT();
  return (
    <span className="cr-name">
      <strong>{a.nom}</strong>
      {a.verifie && <BadgeCheck size={14} className="cr-verified" aria-label={t('cr.verified')} />}
      {a.exemple && <span className="cr-ex">{t('cr.example')}</span>}
    </span>
  );
}

/** Vignette d'un média : l'image, ou l'aperçu d'une vidéo avec ▶ (la vidéo ne se charge pas ici). */
export function MediaThumb({ m, alt = '' }: { m: Media; alt?: string }) {
  const url = useMediaUrl(m.type === 'video' ? m.poster ?? undefined : m.src);
  return (
    <span className="cr-thumb">
      {url ? <img src={url} alt={alt} loading="lazy" decoding="async" /> : <span className="cr-thumb-empty" />}
      {m.type === 'video' && <span className="cr-play"><Play size={16} fill="currentColor" /></span>}
    </span>
  );
}
