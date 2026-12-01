import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Box, ChevronLeft, ChevronRight, Heart, Plus, Share2, ShoppingBag } from 'lucide-react';
import { composeLookImage, shareImage } from '../../lib/share';
import { AVATARS, LOOKS, effectivePrice, lookPhoto, lookProducts, productImage, type Look, type Product } from '../../data/wardrobe';
import { useStoreCatalog } from '../../state/catalog';
import { useT } from '../../i18n';
import { useShop } from '../../state/shop';
import { price } from '../../lib/format';

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Défilé : un look à la fois en grand, les suivants en retrait et estompés
 * (effet podium), les pièces du look à droite. Inspiré des défilés en ligne.
 */
export default function Runway({ onTry }: { onTry: () => void }) {
  const { setAvatar, setOutfit, addToCart } = useShop();
  const { productByKey } = useStoreCatalog();
  const { t } = useT();
  const [gender, setGender] = useState<'female' | 'male'>('female');
  const looks = useMemo(() => LOOKS.filter((l) => l.shape === gender), [gender]);
  const [idx, setIdx] = useState(0);
  const [liked, setLiked] = useState<Record<string, boolean>>({});
  const [added, setAdded] = useState<string | null>(null);
  const touch = useRef<number | null>(null);

  const look = looks[Math.min(idx, looks.length - 1)];
  const items = lookProducts(look).map((p) => productByKey(p.key) ?? p).filter((p: Product) => p.status !== 'brouillon');
  const go = useCallback((d: number) => setIdx((i) => (i + d + looks.length) % looks.length), [looks.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go]);

  // Précharge les photos voisines pour une transition instantanée
  useEffect(() => {
    [1, 2, -1].forEach((d) => {
      const l = looks[(idx + d + looks.length) % looks.length];
      if (l) new Image().src = lookPhoto(l);
    });
  }, [idx, looks]);

  const tryIn3D = (l: Look) => {
    const av = AVATARS.find((a) => a.id === l.avatar) ?? AVATARS.find((a) => a.shape === l.shape)!;
    setAvatar(av.id);
    setOutfit(lookProducts(l));
    onTry();
  };

  const share = async () => {
    const img = new Image();
    img.src = lookPhoto(look);
    await img.decode();
    const total = items.reduce((n, p) => n + effectivePrice(p), 0);
    const blob = await composeLookImage(img, `${t('rw.look', { n: pad(idx + 1) })} · ${look.name}`, `${t('common.pieces', { n: items.length })} · ${price(total)} · Optique Virtuelle`, '#eef1f4');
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
        </header>

        <div className="rw-queue" aria-hidden>
          {queue.map((l, i) => (
            <img key={l.id + i} src={lookPhoto(l)} alt="" style={{ '--d': i } as React.CSSProperties} className="rw-ghost" onClick={() => go(i + 1)} />
          ))}
        </div>

        <figure className="rw-main" key={look.id}>
          <div className="rw-shadow" />
          <img src={lookPhoto(look)} alt={`${t('rw.look', { n: pad(idx + 1) })} : ${look.name}`} />
        </figure>

        <button className="look-nav prev" onClick={() => go(-1)} aria-label={t('rw.prev')}>
          <ChevronLeft size={22} />
        </button>
        <button className="look-nav next" onClick={() => go(1)} aria-label={t('rw.next')}>
          <ChevronRight size={22} />
        </button>

        <footer className="rw-foot">
          <h1>{t('rw.look', { n: pad(idx + 1) })}</h1>
          <p>{look.name}</p>
          <div className="rw-actions">
            <button className="btn small rw-try" onClick={() => tryIn3D(look)}>
              <Box size={16} /> {t('rw.try3d')}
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
            <button className={liked[p.key] ? 'rw-like on' : 'rw-like'} aria-label={t('rw.like')} onClick={() => setLiked((l) => ({ ...l, [p.key]: !l[p.key] }))}>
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
    </section>
  );
}
