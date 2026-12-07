import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Box, Camera, Heart, Rotate3d, Search, ShoppingBag, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { AVATARS, CATEGORIES, effectivePrice, productImage, type Category, type Product, type Shape } from '../../data/wardrobe';
import { useShop } from '../../state/shop';
import { useStoreCatalog } from '../../state/catalog';
import { LOW_STOCK } from '../../admin/storageService';
import { useT, type TKey } from '../../i18n';
import { price } from '../../lib/format';
import type { Mode } from '../../App';
import CoachBanner from '../coach/CoachBanner';
import ProductSheet from './ProductSheet';
import { zonesInTime } from '../../data/boutique';
import { FABRICS, OCCASIONS, fabricOf, occasionsOf, type Fabric, type Occasion } from '../../lib/style';
import { isCovering } from '../../lib/couvrant';

type Sort = 'relevance' | 'priceAsc' | 'priceDesc' | 'new';
const normalize = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const GlbPreview = lazy(() => import('../../admin/GlbPreview'));

export default function Catalog({ onTry }: { onTry: (mode: Mode) => void }) {
  const { avatar, setAvatar, wear, select, addToCart, setOutfit, favorites, toggleFavorite, recent } = useShop();
  const [favOnly, setFavOnly] = useState(false);
  const { products, looks } = useStoreCatalog();
  const { t } = useT();
  const [shape, setShape] = useState<Shape>(avatar.shape);
  const [filter, setFilter] = useState<Category | 'all'>('all');
  const [view3d, setView3d] = useState<Product | null>(null);
  // Fiche article ouverte (lien partagé « #p/<clé> » à l'ouverture)
  const [sheet, setSheet] = useState<Product | null>(null);
  useEffect(() => {
    const m = location.hash.match(/^#p\/(.+)$/);
    const p = m && products.find((x) => x.key === decodeURIComponent(m[1]));
    if (p) {
      setShape(p.shape);
      setSheet(p);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const openSheet = (p: Product | null) => {
    setSheet(p);
    history.replaceState(null, '', p ? `#p/${p.key}` : '#shop');
  };

  // Recherche et filtres
  const [query, setQuery] = useState('');
  const [panel, setPanel] = useState(false);
  const [size, setSize] = useState<string | null>(null);
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [fabric, setFabric] = useState<Fabric | ''>('');
  const [occasion, setOccasion] = useState<Occasion | ''>('');
  const [promo, setPromo] = useState(false);
  // « Pour mon événement le… » : seulement les articles en stock, livrables à temps
  const [eventDate, setEventDate] = useState(() => {
    // Date transmise par le calendrier des fêtes du Styliste
    try {
      const d = sessionStorage.getItem('ov-event-date') ?? '';
      sessionStorage.removeItem('ov-event-date');
      return d;
    } catch {
      return '';
    }
  });
  const [covered, setCovered] = useState(false);
  const inTime = eventDate ? zonesInTime(eventDate) : null;
  const [sort, setSort] = useState<Sort>('relevance');
  const ofShape = products.filter((p) => p.shape === shape);
  const ceiling = Math.max(1000, ...ofShape.map(effectivePrice));
  const activeFilters = [size, maxPrice, fabric, occasion, promo || null, eventDate || null, covered || null].filter(Boolean).length;
  const items = useMemo(() => {
    const q = normalize(query.trim());
    const list = ofShape.filter((p) =>
      (filter === 'all' || p.category === filter) &&
      (!q || normalize(`${p.name} ${p.description} ${p.composition ?? ''}`).includes(q)) &&
      (!size || p.sizes?.includes(size)) &&
      (!maxPrice || effectivePrice(p) <= maxPrice) &&
      (!fabric || fabricOf(p) === fabric) &&
      (!occasion || occasionsOf(p).includes(occasion)) &&
      (!promo || !!p.promoPrice) &&
      (!eventDate || p.status !== 'rupture') &&
      (!covered || isCovering(p) === true) &&
      (!favOnly || favorites.includes(p.key)));
    if (sort === 'priceAsc') list.sort((a, b) => effectivePrice(a) - effectivePrice(b));
    if (sort === 'priceDesc') list.sort((a, b) => effectivePrice(b) - effectivePrice(a));
    if (sort === 'new') list.sort((a, b) => Number(b.origin === 'admin') - Number(a.origin === 'admin'));
    return list;
  }, [ofShape, filter, query, size, maxPrice, fabric, occasion, promo, sort, favOnly, favorites, eventDate, covered]);
  const resetFilters = () => { setEventDate(''); setCovered(false); setSize(null); setMaxPrice(null); setFabric(''); setOccasion(''); setPromo(false); setQuery(''); setFavOnly(false); };
  const seen = recent.map((k) => products.find((p) => p.key === k)).filter((p): p is Product => !!p && p.shape === shape).slice(0, 8);
  const shopLooks = looks.filter((l) => l.products.length > 0 && l.products[0].shape === shape);

  const tryIn = (p: Product, mode: Mode, real?: boolean) => {
    if (mode === 'cabine') {
      try {
        localStorage.setItem('ov-cabine-mode', real ? 'real' : '3d'); // mode de la cabine demandé
      } catch {
        /* ignore */
      }
    }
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

      <div className="shop-search">
        <label className="search-box">
          <Search size={16} />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('shop.search')} aria-label={t('shop.search')} />
        </label>
        <button className={panel || activeFilters ? 'chip active' : 'chip'} onClick={() => setPanel((x) => !x)} aria-expanded={panel}>
          <SlidersHorizontal size={14} /> {t('shop.filters')}{activeFilters ? ` (${activeFilters})` : ''}
        </button>
        {favorites.length > 0 && (
          <button className={favOnly ? 'chip active' : 'chip'} onClick={() => setFavOnly((x) => !x)} aria-pressed={favOnly}>
            <Heart size={14} /> {t('fav.filter')} ({favorites.filter((k) => ofShape.some((p) => p.key === k)).length})
          </button>
        )}
        <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label={t('shop.sort')}>
          <option value="relevance">{t('shop.sort.relevance')}</option>
          <option value="priceAsc">{t('shop.sort.priceAsc')}</option>
          <option value="priceDesc">{t('shop.sort.priceDesc')}</option>
          <option value="new">{t('shop.sort.new')}</option>
        </select>
      </div>
      {panel && (
        <div className="filter-panel glass">
          <div>
            <span>{t('cart.size')}</span>
            <div className="cart-sizes">
              {['XS', 'S', 'M', 'L', 'XL'].map((s) => (
                <button key={s} className={size === s ? 'active' : ''} aria-pressed={size === s} onClick={() => setSize(size === s ? null : s)}>{s}</button>
              ))}
            </div>
          </div>
          <label>
            <span>{t('shop.maxPrice')} : {price(maxPrice ?? ceiling)}</span>
            <input type="range" min={5000} max={ceiling} step={500} value={maxPrice ?? ceiling} onChange={(e) => setMaxPrice(+e.target.value >= ceiling ? null : +e.target.value)} />
          </label>
          <label>
            <span>{t('adm.fabric')}</span>
            <select value={fabric} onChange={(e) => setFabric(e.target.value as Fabric | '')}>
              <option value="">{t('cat.all')}</option>
              {FABRICS.map((f) => <option key={f} value={f}>{t(`fab.${f}`)}</option>)}
            </select>
          </label>
          <label>
            <span>{t('adm.occasions')}</span>
            <select value={occasion} onChange={(e) => setOccasion(e.target.value as Occasion | '')}>
              <option value="">{t('cat.all')}</option>
              {OCCASIONS.map((o) => <option key={o} value={o}>{t(`occ.${o}`)}</option>)}
            </select>
          </label>
          <label>
            <span>{t('shop.eventDate')}</span>
            <input type="date" value={eventDate} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setEventDate(e.target.value)} />
          </label>
          <label className="check">
            <input type="checkbox" checked={covered} onChange={(e) => setCovered(e.target.checked)} /> {t('shop.covered')}
          </label>
          <label className="check">
            <input type="checkbox" checked={promo} onChange={(e) => setPromo(e.target.checked)} /> {t('shop.promoOnly')}
          </label>
          <button className="btn ghost small" onClick={resetFilters}>{t('shop.reset')}</button>
        </div>
      )}
      {(query || activeFilters > 0) && (
        <p className="muted small results-count">{t('shop.results', { n: items.length })}</p>
      )}
      {inTime && (
        <p className={inTime.length ? 'small event-note' : 'small event-note late'}>
          {inTime.length ? t('shop.eventZones', { list: inTime.map((z) => z.zone).join(', ') }) : t('shop.eventLate')}
        </p>
      )}

      {seen.length > 0 && !query && !activeFilters && !favOnly && filter === 'all' && (
        <div className="recent-row">
          <p className="eyebrow">{t('shop.recent')}</p>
          <div>
            {seen.map((p) => (
              <button key={p.key} onClick={() => openSheet(p)} title={p.name}>
                <img src={productImage(p)} alt={p.name} loading="lazy" />
              </button>
            ))}
          </div>
        </div>
      )}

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
              <button className={favorites.includes(p.key) ? 'card-fav on' : 'card-fav'} onClick={() => toggleFavorite(p.key)} aria-pressed={favorites.includes(p.key)} aria-label={favorites.includes(p.key) ? t('fav.remove') : t('fav.add')}>
                <Heart size={16} />
              </button>
              <button className={p.catalogImage ? 'card-media photo' : 'card-media'} onClick={() => openSheet(p)} aria-label={t('ps.open', { name: p.name })}>
                <img src={productImage(p)} alt={p.name} loading="lazy" />
                {out && <span className="badge-status out">{t('common.outOfStock')}</span>}
                {!out && p.promoPrice && <span className="badge-status promo">{t('common.promo')}</span>}
                {!out && !p.promoPrice && p.origin === 'admin' && <span className="badge-status new">{t('shop.new')}</span>}
              </button>
              <div className="card-body">
                <div className="card-title">
                  <h3><button className="link-title" onClick={() => openSheet(p)}>{p.name}</button></h3>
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
                      {p.origin !== 'photo' && (
                        <button className="btn tiny" onClick={() => tryIn(p, 'ar')} title={t('nav.ar')}>
                          <Camera size={15} /> AR
                        </button>
                      )}
                      <button className="btn tiny" onClick={() => tryIn(p, 'ai')} title={t('nav.ai')}>
                        <Sparkles size={15} /> IA
                      </button>
                    </>
                  )}
                  <button className="btn tiny dark" onClick={() => (p.sizes?.length ? openSheet(p) : addToCart(p.key))} disabled={out} aria-label={t('common.addToCart', { name: p.name })}>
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
      {items.length === 0 && (
        <p className="muted empty-results">{t('shop.noResults')} <button className="link-btn" onClick={resetFilters}>{t('shop.reset')}</button></p>
      )}
      {sheet && <ProductSheet product={sheet} onClose={() => openSheet(null)} onSelect={openSheet} onTry={(p, m, real) => { openSheet(null); tryIn(p, m, real); }} />}
    </section>
  );
}
