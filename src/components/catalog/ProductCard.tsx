import { useRef } from 'react';
import { Box, Camera, Heart, Rotate3d, ShoppingBag, Sparkles } from 'lucide-react';
import { productImage, type Product } from '../../data/wardrobe';
import { LOW_STOCK } from '../../admin/storageService';
import { useShop } from '../../state/shop';
import { useT } from '../../i18n';
import { price } from '../../lib/format';
import { flyToCart, heartBurst, sfx } from '../../lib/fx';
import type { Mode } from '../../App';

/** Carte article de la collection (grille et rangées horizontales). */
export default function ProductCard({
  p, index = 0, onOpen, onTry, onView3d,
}: {
  p: Product;
  index?: number;
  onOpen: (p: Product) => void;
  onTry: (p: Product, mode: Mode) => void;
  onView3d: (p: Product) => void;
}) {
  const { t } = useT();
  const { addToCart, favorites, toggleFavorite } = useShop();
  const media = useRef<HTMLButtonElement>(null);
  const out = p.status === 'rupture';
  const low = !out && p.stock !== undefined && p.stock > 0 && p.stock < LOW_STOCK;
  const fav = favorites.includes(p.key);
  const wearable = p.category !== 'shoes' && p.category !== 'accessory' && !p.enfant; // jamais d'essayage sur la photo d'un enfant
  return (
    <article className={out ? 'card is-out' : 'card'} style={{ ['--i' as string]: Math.min(index, 10) }}>
      <button className={fav ? 'card-fav on' : 'card-fav'} aria-pressed={fav} aria-label={fav ? t('fav.remove') : t('fav.add')}
        onClick={(e) => { if (!fav) { heartBurst(e.currentTarget); sfx('fav'); } toggleFavorite(p.key); }}>
        <Heart size={16} />
      </button>
      <button ref={media} className={p.catalogImage || p.image ? 'card-media photo' : 'card-media'} onClick={() => onOpen(p)} aria-label={t('ps.open', { name: p.name })}>
        <img src={productImage(p)} alt={p.name} loading="lazy" />
        {out && <span className="badge-status out">{t('common.outOfStock')}</span>}
        {!out && p.promoPrice && <span className="badge-status promo">{t('common.promo')}</span>}
        {!out && !p.promoPrice && p.origin === 'admin' && <span className="badge-status new">{t('shop.new')}</span>}
      </button>
      <div className="card-body">
        <div className="card-title">
          <h3><button className="link-title" onClick={() => onOpen(p)}>{p.name}</button></h3>
          <span className="price-tag">{p.promoPrice ? <><s>{price(p.price)}</s> {price(p.promoPrice)}</> : price(p.price)}</span>
        </div>
        <p className="muted small card-desc">{p.description}</p>
        {low && <em className="low small">{t('common.lowStock', { n: p.stock! })}</em>}
        <div className="card-actions">
          <div className="card-try">
            {p.model && (
              <button className="card-try-btn" onClick={() => onTry(p, 'cabine')} title={t('nav.cabine')}>
                <Box size={17} aria-hidden /> <span>{t('card.cabine')}</span>
              </button>
            )}
            {!p.model && p.glbUrl && (
              <button className="card-try-btn" onClick={() => onView3d(p)} title={t('shop.view3d')}>
                <Rotate3d size={17} aria-hidden /> <span>{t('card.view3d')}</span>
              </button>
            )}
            {wearable && p.origin !== 'photo' && (
              <button className="card-try-btn" onClick={() => onTry(p, 'ar')} title={t('nav.ar')} data-tour="try">
                <Camera size={17} aria-hidden /> <span>{t('card.ar')}</span>
              </button>
            )}
            {wearable && (
              <button className="card-try-btn" onClick={() => onTry(p, 'ai')} title={t('nav.ai')} data-tour="try-ai">
                <Sparkles size={17} aria-hidden /> <span>{t('card.ai')}</span>
              </button>
            )}
          </div>
          <button className="btn tiny dark card-add" disabled={out} aria-label={t('common.addToCart', { name: p.name })} data-tour="add"
            onClick={() => { if (p.sizes?.length) onOpen(p); else { flyToCart(media.current); addToCart(p.key); } }}>
            <ShoppingBag size={15} aria-hidden /> <span>{out ? t('card.out') : p.sizes?.length ? t('card.choose') : t('card.add')}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
