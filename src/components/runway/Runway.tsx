import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Box, ChevronLeft, ChevronRight, Clapperboard, Heart, Plus, Share2, ShoppingBag, UserRound } from 'lucide-react';
import { sfx, toast } from '../../lib/fx';
import { composeLookImage, shareImage } from '../../lib/share';
import { AVATARS, LOOKS, asset, completeTheLookFilled, effectivePrice, lookPhoto, lookProducts, productImage, type Look, type Product } from '../../data/wardrobe';
import essayages from '../../../public/mannequins/essayages/index.json';
import { useStoreCatalog } from '../../state/catalog';
import { useT } from '../../i18n';
import { useShop } from '../../state/shop';
import { price } from '../../lib/format';
import CreationsBanner from '../createurs/CreationsBanner';

const Show = lazy(() => import('./Show'));

const pad = (n: number) => String(n).padStart(2, '0');

/** Essayages réalistes détourés (pipeline/podium.py), par mannequin : clé produit → fichier. */
const PODIUM = essayages as Record<string, Record<string, string>>;
const REAL_WHO = { female: 'amara', male: 'kofi' } as const;

/** Une diapositive du podium : un look 3D, ou une vraie personne portant un article. */
interface Slide {
  id: string;
  name: string;
  photo: string;
  items: Product[];
  look?: Look;
  worn?: Product;
}
type Source = 'real' | '3d';

/**
 * Défilé : un look à la fois en grand, les suivants en retrait et estompés
 * (effet podium), les pièces du look à droite. Inspiré des défilés en ligne.
 */
export default function Runway({ onTry }: { onTry: () => void }) {
  const { setAvatar, setOutfit, wear, select, addToCart, favorites, toggleFavorite } = useShop();
  const { productByKey } = useStoreCatalog();
  const { t } = useT();
  const [gender, setGender] = useState<'female' | 'male'>('female');
  const [source, setSource] = useState<Source>('real');
  const looks = useMemo<Slide[]>(() => {
    const live = (p: Product) => productByKey(p.key) ?? p;
    const visible = (p: Product) => p.status !== 'brouillon';
    if (source === 'real') {
      const who = REAL_WHO[gender];
      return Object.entries(PODIUM[who] ?? {})
        .map(([key, file]) => ({ worn: productByKey(key), file }))
        .filter((x): x is { worn: Product; file: string } => !!x.worn && visible(x.worn))
        .map(({ worn, file }) => ({
          id: `${who}-${worn.id}`,
          name: worn.name,
          photo: asset(`mannequins/podium/${file}`),
          items: [worn, ...completeTheLookFilled([worn], 3).map(live)].filter(visible),
          worn,
        }));
    }
    return LOOKS.filter((l) => l.shape === gender).map((l) => ({
      id: l.id, name: l.name, photo: lookPhoto(l), look: l, items: lookProducts(l).map(live).filter(visible),
    }));
  }, [gender, source, productByKey]);
  const [idx, setIdx] = useState(0);
  const [added, setAdded] = useState<string | null>(null);
  const touch = useRef<number | null>(null);
  const [show, setShow] = useState(false);

  const look = looks[Math.min(idx, looks.length - 1)];
  const items = look.items;
  const go = useCallback((d: number) => setIdx((i) => (i + d + looks.length) % looks.length), [looks.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (show) return;
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, show]);

  // Précharge les photos voisines pour une transition instantanée
  useEffect(() => {
    [1, 2, -1].forEach((d) => {
      const l = looks[(idx + d + looks.length) % looks.length];
      if (l) new Image().src = l.photo;
    });
  }, [idx, looks]);

  const tryOn = (s: Slide) => {
    if (s.worn) {
      // Vraie personne : la cabine s'ouvre en mode réaliste, sur le même mannequin et la même pièce
      setAvatar(REAL_WHO[s.worn.shape]);
      if (s.worn.model) wear(s.worn);
      select(s.worn.key);
      try {
        localStorage.setItem('ov-cabine-mode', 'real');
      } catch {
        /* ignore */
      }
    } else if (s.look) {
      const l = s.look;
      const av = AVATARS.find((a) => a.id === l.avatar) ?? AVATARS.find((a) => a.shape === l.shape)!;
      setAvatar(av.id);
      setOutfit(lookProducts(l));
      try {
        localStorage.setItem('ov-cabine-mode', '3d');
      } catch {
        /* ignore */
      }
    }
    onTry();
  };

  const share = async () => {
    const img = new Image();
    img.src = look.photo;
    await img.decode();
    const total = items.reduce((n, p) => n + effectivePrice(p), 0);
    const blob = await composeLookImage(img, `${t('rw.look', { n: pad(idx + 1) })} · ${look.name}`, `${t('common.pieces', { n: items.length })} · ${price(total)} · Tissoir`, '#eef1f4');
    await shareImage(blob, `${look.id}.jpg`, `${t('rw.look', { n: pad(idx + 1) })} · ${look.name} — Racines`);
  };

  const add = (key: string) => {
    addToCart(key);
    setAdded(key);
    setTimeout(() => setAdded(null), 1400);
  };

  // Looks en retrait : les 4 suivants, de plus en plus petits et estompés
  const queue = [1, 2, 3, 4].map((d) => looks[(idx + d) % looks.length]).filter((l) => l && l.id !== look.id);

  return (
    <section className="runway">
      <div
        className="rw-stage"
        onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touch.current === null) return;
          const dx = e.changedTouches[0].clientX - touch.current;
          if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
          touch.current = null;
        }}
      >
        <header className="rw-head">
          <p className="rw-season">{t('shop.eyebrow')}</p>
          <p className="rw-intro">
            {t('rw.intro')}
          </p>
          <div className="rw-gender" role="tablist">
            {(['female', 'male'] as const).map((g) => (
              <button key={g} role="tab" aria-selected={gender === g} className={gender === g ? 'active' : ''} onClick={() => { setGender(g); setIdx(0); }}>
                {t(`gender.${g}`)}
              </button>
            ))}
          </div>
          <button className="btn small rw-show" onClick={() => setShow(true)}>
            <Clapperboard size={15} /> {t('show.open')}
          </button>
          <div className="rw-gender rw-source" role="tablist" aria-label={t('rw.source')}>
            {(['real', '3d'] as const).map((src) => (
              <button key={src} role="tab" aria-selected={source === src} className={source === src ? 'active' : ''} onClick={() => { setSource(src); setIdx(0); }}>
                {t(src === 'real' ? 'rw.real' : 'rw.3d')}
              </button>
            ))}
          </div>
        </header>

        <div className="rw-queue" aria-hidden>
          {queue.map((l, i) => (
            <img loading="lazy" decoding="async" key={l.id + i} src={l.photo} alt="" style={{ '--d': i } as React.CSSProperties} className="rw-ghost" onClick={() => go(i + 1)} />
          ))}
        </div>

        <figure className={look.worn ? 'rw-main real' : 'rw-main'} key={look.id}>
          <div className="rw-shadow" />
          <img fetchPriority="high" decoding="async" src={look.photo} alt={`${t('rw.look', { n: pad(idx + 1) })} : ${look.name}`} />
        </figure>

        <button className="look-nav prev" onClick={() => go(-1)} aria-label={t('rw.prev')}>
          <ChevronLeft size={22} />
        </button>
        <button className="look-nav next" onClick={() => go(1)} aria-label={t('rw.next')}>
          <ChevronRight size={22} />
        </button>

        <footer className="rw-foot">
          <h1>{t('rw.look', { n: pad(idx + 1) })}</h1>
          <p>{look.worn ? t('rw.worn', { who: REAL_WHO[look.worn.shape] === 'amara' ? 'Amara' : 'Kofi', name: look.name }) : look.name}</p>
          <div className="rw-actions">
            <button className="btn small rw-try" onClick={() => tryOn(look)}>
              {look.worn ? <UserRound size={16} /> : <Box size={16} />} {t(look.worn ? 'rw.tryReal' : 'rw.try3d')}
            </button>
            <button className="icon-btn rw-try" onClick={share} aria-label={t('rw.share')} title={t('rw.share')}>
              <Share2 size={16} />
            </button>
          </div>
        </footer>
        <div className="rw-dots" aria-hidden>
          {looks.map((l, i) => (
            <span key={l.id} className={i === idx ? 'on' : ''} />
          ))}
        </div>
      </div>

      <aside className="rw-pieces" aria-label={t('rw.pieces')}>
        {items.map((p) => (
          <article key={p.key} className="rw-piece">
            <button className={favorites.includes(p.key) ? 'rw-like on' : 'rw-like'} aria-label={t('rw.like')} aria-pressed={favorites.includes(p.key)} onClick={() => toggleFavorite(p.key)}>
              <Heart size={16} />
            </button>
            <img src={productImage(p)} alt={p.name} loading="lazy" />
            <div className="rw-piece-info">
              <span>{p.name}</span>
              <span className="muted">{p.promoPrice ? <><s>{price(p.price)}</s> {price(p.promoPrice)}</> : price(p.price)}{p.status === 'rupture' ? ` · ${t('common.outOfStock')}` : ''}</span>
            </div>
            <button className="rw-add" onClick={() => add(p.key)} disabled={p.status === 'rupture'} aria-label={t('common.addToCart', { name: p.name })}>
              {added === p.key ? <ShoppingBag size={16} /> : <Plus size={18} />}
            </button>
          </article>
        ))}
        <button className="btn primary wide" onClick={() => items.filter((p) => p.status !== 'rupture').forEach((p) => addToCart(p.key))}>
          <ShoppingBag size={16} /> {t('rw.all')} · {price(items.reduce((n, p) => n + effectivePrice(p), 0))}
        </button>
      </aside>
      <CreationsBanner />
      {show && (
        <Suspense fallback={null}>
          <Show
            slides={looks.map((l) => ({ id: l.id, name: l.name, photo: l.photo, items: l.items, who: l.worn ? (REAL_WHO[l.worn.shape] === 'amara' ? 'Amara' : 'Kofi') : undefined }))}
            start={idx}
            onClose={() => setShow(false)}
            onTry={(i) => { setShow(false); setIdx(i); tryOn(looks[i]); }}
            onAddAll={(i) => {
              const dispo = looks[i].items.filter((p) => p.status !== 'rupture');
              dispo.forEach((p) => addToCart(p.key));
              sfx('add');
              toast(t('show.added', { n: dispo.length }));
            }}
          />
        </Suspense>
      )}
    </section>
  );
}
