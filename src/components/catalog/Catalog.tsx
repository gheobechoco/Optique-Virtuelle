import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Box, ChevronRight, Baby, Gift, Heart, Scissors, Search, ShoppingBag, SlidersHorizontal, X } from 'lucide-react';
import { AVATARS, CATEGORIES, effectivePrice, productImage, type Category, type Product, type Shape } from '../../data/wardrobe';
import { useShop } from '../../state/shop';
import { useStoreCatalog } from '../../state/catalog';
import { useT, type TKey } from '../../i18n';
import { price } from '../../lib/format';
import type { Mode } from '../../App';
import CoachBanner from '../coach/CoachBanner';
import ProductSheet from './ProductSheet';
import ProductCard from './ProductCard';
import Hint from '../ui/Hint';
import Tour from '../ui/Tour';
import Segmented from '../ui/Segmented';
import { confetti, flyToCart } from '../../lib/fx';
import { PARRAINAGE, sponsor } from '../../lib/parrainage';
import { whatsappNumber, zonesInTime } from '../../data/boutique';
import { KID_SIZES } from '../../admin/storageService';
import { WhatsAppIcon } from '../ui/Brand';
import { FABRICS, OCCASIONS, fabricOf, occasionsOf, type Fabric, type Occasion } from '../../lib/style';
import { isCovering } from '../../lib/couvrant';
import CreationsBanner from '../createurs/CreationsBanner';

type Sort = 'relevance' | 'priceAsc' | 'priceDesc' | 'new';
const normalize = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const GlbPreview = lazy(() => import('../../admin/GlbPreview'));

export default function Catalog({ onTry }: { onTry: (mode: Mode) => void }) {
  const { avatar, setAvatar, wear, select, addToCart, setOutfit, favorites, recent } = useShop();
  const [favOnly, setFavOnly] = useState(false);
  const { products, looks, productByKey } = useStoreCatalog();
  const { t } = useT();
  const [shape, setShape] = useState<Shape>(avatar.shape);
  const [filter, setFilter] = useState<Category | 'all'>('all');
  // Collection jeunes et enfants : onglet à part (tailles par âge)
  const [kids, setKids] = useState(false);
  const [view3d, setView3d] = useState<Product | null>(null);
  // Fiche article ouverte (lien partagé « #p/<clé> » à l'ouverture)
  const [sheet, setSheet] = useState<Product | null>(null);
  useEffect(() => {
    const m = location.hash.match(/^#p\/(.+)$/);
    const p = m && products.find((x) => x.key === decodeURIComponent(m[1]));
    if (p) {
      setShape(p.shape);
      setKids(!!p.enfant);
      setSheet(p);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Toujours la version à jour de l'article (stock du serveur arrivé après l'ouverture)
  const sheetLive = sheet && (productByKey(sheet.key) ?? sheet);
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
  const ofShape = products.filter((p) => (kids ? !!p.enfant : p.shape === shape && !p.enfant));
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
  const shopLooks = kids ? [] : looks.filter((l) => l.products.length > 0 && l.products[0].shape === shape);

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

  // Vue « Tout » sans recherche : une rangée par catégorie qui défile à l'horizontale (moins de défilement vertical)
  const browsing = !query && !activeFilters && !favOnly && filter === 'all';
  const shelves = CATEGORIES.map((c) => ({ id: c.id, list: items.filter((p) => p.category === c.id) })).filter((g) => g.list.length > 0);
  const counts = (c: Category | 'all') => ofShape.filter((p) => c === 'all' || p.category === c).length;
  const anchor = useRef<HTMLDivElement>(null);
  const toTop = () => {
    const y = (anchor.current?.getBoundingClientRect().top ?? 0) + window.scrollY - 70;
    if (window.scrollY > y) window.scrollTo({ top: y, behavior: 'smooth' });
  };
  const pick = (c: Category | 'all') => { setFilter(c); toTop(); };
  // La barre de recherche se range quand on descend, revient dès qu'on remonte
  const [tucked, setTucked] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    const on = () => {
      const y = window.scrollY;
      const top = (anchor.current?.getBoundingClientRect().top ?? 0) + y;
      if (Math.abs(y - last) < 8) return;
      setTucked(y > top + 160 && y > last);
      last = y;
    };
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  const card = (p: Product, i: number) => (
    <ProductCard key={p.key} p={p} index={i} onOpen={openSheet} onTry={tryIn} onView3d={setView3d} />
  );

  return (
    <section className="shop">
      <div className="hero compact">
        <p className="eyebrow">{t('shop.eyebrow')}</p>
        <h1>{t('shop.title')} <Hint>{t('shop.intro')}</Hint></h1>
        <CoachBanner onOpen={() => onTry('coach')} />
      </div>
      <CreationsBanner />
      {PARRAINAGE && sponsor() && (
        <p className="ref-banner"><Gift size={16} /> {t('ref.banner', { gift: price(PARRAINAGE.filleul), min: price(PARRAINAGE.minimum) })}</p>
      )}

      <div ref={anchor} />
      <div className={tucked && !panel ? 'shop-bar tucked' : 'shop-bar'}>
        <div className="shop-bar-row">
          <div data-tour="gender">
            <Segmented<Shape | 'kids'> label={t('shop.gender')} value={kids ? 'kids' : shape} onChange={(s) => { if (s === 'kids') setKids(true); else { setKids(false); setShape(s); } setSize(null); toTop(); }}
              options={[{ id: 'female', label: t('gender.female') }, { id: 'male', label: t('gender.male') }, { id: 'kids', label: t('kid.tab') }]} />
          </div>
          <div className="cat-scroller" data-tour="cats">
            {[{ id: 'all' as const }, ...CATEGORIES].map((c) => {
              const n = counts(c.id);
              return n ? (
                <button key={c.id} className={filter === c.id ? 'chip active' : 'chip'} onClick={() => pick(c.id)} aria-pressed={filter === c.id}>
                  {c.id === 'all' ? t('cat.all') : t(`cat.${c.id}.pl` as TKey)}
                  <small>{n}</small>
                </button>
              ) : null;
            })}
          </div>
        </div>
        <div className="shop-search">
          <label className="search-box">
            <Search size={16} />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('shop.search')} aria-label={t('shop.search')} />
          </label>
          <button className={panel || activeFilters ? 'chip active' : 'chip'} onClick={() => setPanel((x) => !x)} aria-expanded={panel}>
            <SlidersHorizontal size={14} /> <span className="lbl">{t('shop.filters')}</span>{activeFilters ? ` (${activeFilters})` : ''}
          </button>
          {favorites.length > 0 && (
            <button className={favOnly ? 'chip active' : 'chip'} onClick={() => setFavOnly((x) => !x)} aria-pressed={favOnly} aria-label={t('fav.filter')}>
              <Heart size={14} /> {favorites.filter((k) => ofShape.some((p) => p.key === k)).length}
            </button>
          )}
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label={t('shop.sort')}>
            <option value="relevance">{t('shop.sort.relevance')}</option>
            <option value="priceAsc">{t('shop.sort.priceAsc')}</option>
            <option value="priceDesc">{t('shop.sort.priceDesc')}</option>
            <option value="new">{t('shop.sort.new')}</option>
          </select>
        </div>
      </div>
      {panel && (
        <div className="filter-panel glass">
          <div>
            <span>{t('cart.size')}</span>
            <div className="cart-sizes">
              {(kids ? KID_SIZES : ['XS', 'S', 'M', 'L', 'XL']).map((s) => (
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
            <span>{t('shop.eventDate')} <Hint>{t('ux.eventHint')}</Hint></span>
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

      {seen.length > 0 && browsing && (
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
      {shopLooks.length > 0 && browsing && (
        <div className="shop-looks">
          <h2>{t('shop.looks')}</h2>
          <div className="shop-looks-row">
            {shopLooks.map((l) => {
              const total = l.products.reduce((n, p) => n + effectivePrice(p), 0);
              const all3d = l.products.every((p) => p.model);
              return (
                <article key={l.id} className="look-card glass">
                  <div className="look-collage">{l.products.slice(0, 4).map((p) => <img loading="lazy" decoding="async" key={p.key} src={productImage(p)} alt="" />)}</div>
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
                    <button className="btn tiny dark" onClick={(e) => {
                      const r = e.currentTarget.getBoundingClientRect();
                      flyToCart(e.currentTarget.closest('.look-card')?.querySelector('img'));
                      l.products.filter((p) => p.status !== 'rupture').forEach((p) => addToCart(p.key));
                      confetti(0.35, { x: r.left + r.width / 2, y: r.top });
                    }}>
                      <ShoppingBag size={14} /> {t('shop.addLook')}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {browsing ? (
        shelves.map((g) => (
          <div className="shelf" key={`${shape}-${g.id}`}>
            <div className="shelf-head">
              <h2>{t(`cat.${g.id}.pl` as TKey)} <small>{g.list.length}</small></h2>
              {g.list.length > 2 && <button className="link-btn" onClick={() => pick(g.id)}>{t('cat.allSee')} <ChevronRight size={14} /></button>}
            </div>
            <div className="shelf-row">{g.list.map(card)}</div>
          </div>
        ))
      ) : (
        <div className="grid" key={`${shape}-${filter}`}>{items.map(card)}</div>
      )}
      {kids && ofShape.length === 0 && (
        <div className="kids-empty panel glass">
          <Baby size={28} />
          <h2>{t('kid.soonTitle')}</h2>
          <p className="muted">{t('kid.soon')}</p>
          {whatsappNumber && (
            <a className="btn primary" href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(t('kid.notifyMsg'))}`} target="_blank" rel="noopener noreferrer"><WhatsAppIcon size={15} /> {t('kid.notify')}</a>
          )}
        </div>
      )}

      <a className="fm-banner" href="#fais">
        <Scissors size={20} />
        <span><strong>{t('fm.entry')}</strong><small>{t('fm.entryHint')}</small></span>
        <ChevronRight size={18} />
      </a>
      <p className="fineprint-row">{t('ux.about')} <Hint>{t('shop.photoNote')} {t('shop.fineprint')}</Hint></p>
      <Tour id="shop" steps={[
        { target: '[data-tour="gender"]', text: 'tour.shop.gender' },
        { target: '[data-tour="cats"]', text: 'tour.shop.cats' },
        { target: '[data-tour="try-ai"]', text: 'tour.shop.try' },
        { target: '.card-fav', text: 'tour.shop.fav' },
        { target: '.cart-btn', text: 'tour.shop.cart' },
      ]} />

      {view3d?.glbUrl && (
        <div className="modal" role="dialog" aria-modal="true" aria-label={view3d.name} onClick={() => setView3d(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <button className="icon-btn close" onClick={() => setView3d(null)} aria-label={t('common.close')} data-close><X size={20} /></button>
            <h3>{view3d.name}</h3>
            <Suspense fallback={<div className="glb-preview" />}>
              <GlbPreview url={view3d.glbUrl} />
            </Suspense>
          </div>
        </div>
      )}
      {items.length === 0 && !(kids && ofShape.length === 0) && (
        <p className="muted empty-results">{t('shop.noResults')} <button className="link-btn" onClick={resetFilters}>{t('shop.reset')}</button></p>
      )}
      {sheetLive && <ProductSheet product={sheetLive} onClose={() => openSheet(null)} onSelect={openSheet} onTry={(p, m, real) => { openSheet(null); tryIn(p, m, real); }} />}
    </section>
  );
}
