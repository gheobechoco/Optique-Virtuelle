import { lazy, Suspense, useState } from 'react';
import { Box, Camera, Rotate3d, ShoppingBag, Sparkles, X } from 'lucide-react';
import { AVATARS, CATEGORIES, effectivePrice, productImage, type Category, type Product, type Shape } from '../../data/wardrobe';
import { useShop } from '../../state/shop';
import { useStoreCatalog } from '../../state/catalog';
import { LOW_STOCK } from '../../admin/storageService';
import { useT, type TKey } from '../../i18n';
import { price } from '../../lib/format';
import type { Mode } from '../../App';
import CoachBanner from '../coach/CoachBanner';

const GlbPreview = lazy(() => import('../../admin/GlbPreview'));

export default function Catalog({ onTry }: { onTry: (mode: Mode) => void }) {
  const { avatar, setAvatar, wear, select, addToCart, setOutfit } = useShop();
  const { products, looks } = useStoreCatalog();
  const { t } = useT();
  const [shape, setShape] = useState<Shape>(avatar.shape);
  const [filter, setFilter] = useState<Category | 'all'>('all');
  const [view3d, setView3d] = useState<Product | null>(null);
  const items = products.filter((p) => p.shape === shape && (filter === 'all' || p.category === filter));
  const shopLooks = looks.filter((l) => l.products.length > 0 && l.products[0].shape === shape);

  const tryIn = (p: Product, mode: Mode) => {
    if (avatar.shape !== p.shape) setAvatar(AVATARS.find((a) => a.shape === p.shape)!.id);
    if (p.model) wear(p); // pièce 3D : enfilée sur le mannequin
    select(p.key);
    onTry(mode);
  };

  return (
    <section>
      <div className="hero">
        <p className="eyebrow">{t('shop.eyebrow')}</p>
        <h1>{t('shop.title')}</h1>
        <p className="muted">{t('shop.intro')}</p>
        <CoachBanner onOpen={() => onTry('coach')} />
      </div>

      <div className="chips" role="tablist">
        {(['female', 'male'] as Shape[]).map((s) => (
          <button key={s} role="tab" aria-selected={shape === s} className={shape === s ? 'chip active' : 'chip'} onClick={() => setShape(s)}>
            {t(`gender.${s}`)}
          </button>
        ))}
        <span className="chip-sep" aria-hidden />
        {[{ id: 'all' as const }, ...CATEGORIES].map((c) =>
          products.some((p) => p.shape === shape && (c.id === 'all' || p.category === c.id)) ? (
            <button key={c.id} className={filter === c.id ? 'chip active' : 'chip'} onClick={() => setFilter(c.id)}>
              {c.id === 'all' ? t('cat.all') : t(`cat.${c.id}.pl` as TKey)}
            </button>
          ) : null,
        )}
      </div>

      {/* Looks composés dans l'espace administrateur */}
      {shopLooks.length > 0 && filter === 'all' && (
        <div className="shop-looks">
          <h2>{t('shop.looks')}</h2>
          <div className="shop-looks-row">
            {shopLooks.map((l) => {
              const total = l.products.reduce((n, p) => n + effectivePrice(p), 0);
              const all3d = l.products.every((p) => p.model);
              return (
                <article key={l.id} className="look-card glass">
                  <div className="look-collage">{l.products.slice(0, 4).map((p) => <img key={p.key} src={productImage(p)} alt="" />)}</div>
                  <div className="look-card-info">
                    <strong>{l.name}</strong>
                    <small className="muted">{t('common.pieces', { n: l.products.length })} · {price(total)}</small>
                  </div>
                  <div className="look-card-actions">
                    {all3d && (
                      <button className="btn tiny" onClick={() => { setAvatar(AVATARS.find((a) => a.shape === shape)!.id); setOutfit(l.products); onTry('cabine'); }}>
                        <Box size={14} /> 3D
                      </button>
                    )}
                    <button className="btn tiny dark" onClick={() => l.products.filter((p) => p.status !== 'rupture').forEach((p) => addToCart(p.key))}>
                      <ShoppingBag size={14} /> {t('shop.addLook')}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid">
        {items.map((p) => {
          const out = p.status === 'rupture';
          const low = !out && p.stock !== undefined && p.stock > 0 && p.stock < LOW_STOCK;
          return (
            <article key={p.key} className={out ? 'card is-out' : 'card'}>
              <button className={p.catalogImage ? 'card-media photo' : 'card-media'} onClick={() => (p.model ? tryIn(p, 'cabine') : p.glbUrl ? setView3d(p) : tryIn(p, 'ai'))} aria-label={t('shop.try3d', { name: p.name })}>
                <img src={productImage(p)} alt={p.name} loading="lazy" />
                {out && <span className="badge-status out">{t('common.outOfStock')}</span>}
                {!out && p.promoPrice && <span className="badge-status promo">{t('common.promo')}</span>}
                {!out && !p.promoPrice && p.origin === 'admin' && <span className="badge-status new">{t('shop.new')}</span>}
              </button>
              <div className="card-body">
                <div className="card-title">
                  <h3>{p.name}</h3>
                  <span className="price-tag">
                    {p.promoPrice ? <><s>{price(p.price)}</s> {price(p.promoPrice)}</> : price(p.price)}
                  </span>
                </div>
                <p className="muted small">{p.description}</p>
                {(p.sizes?.length || low) && (
                  <div className="size-chips">
                    {p.sizes?.map((s) => <span key={s}>{s}</span>)}
                    {low && <em className="low">{t('common.lowStock', { n: p.stock! })}</em>}
                  </div>
                )}
                <div className="card-actions">
                  {p.model && (
                    <button className="btn tiny" onClick={() => tryIn(p, 'cabine')} title={t('nav.cabine')}>
                      <Box size={15} /> 3D
                    </button>
                  )}
                  {!p.model && p.glbUrl && (
                    <button className="btn tiny" onClick={() => setView3d(p)} title={t('shop.view3d')}>
                      <Rotate3d size={15} /> 3D
                    </button>
                  )}
                  {p.category !== 'shoes' && p.category !== 'accessory' && (
                    <>
                      <button className="btn tiny" onClick={() => tryIn(p, 'ar')} title={t('nav.ar')}>
                        <Camera size={15} /> AR
                      </button>
                      <button className="btn tiny" onClick={() => tryIn(p, 'ai')} title={t('nav.ai')}>
                        <Sparkles size={15} /> IA
                      </button>
                    </>
                  )}
                  <button className="btn tiny dark" onClick={() => addToCart(p.key)} disabled={out} aria-label={t('common.addToCart', { name: p.name })}>
                    <ShoppingBag size={15} />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <p className="fineprint">{t('shop.fineprint')}</p>

      {view3d?.glbUrl && (
        <div className="modal" role="dialog" aria-label={view3d.name} onClick={() => setView3d(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <button className="icon-btn close" onClick={() => setView3d(null)} aria-label={t('common.close')}><X size={20} /></button>
            <h3>{view3d.name}</h3>
            <Suspense fallback={<div className="glb-preview" />}>
              <GlbPreview url={view3d.glbUrl} />
            </Suspense>
          </div>
        </div>
      )}
    </section>
  );
}
