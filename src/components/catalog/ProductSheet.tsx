import Hint from '../ui/Hint';
import { flyToCart, heartBurst, sfx } from '../../lib/fx';
import { useEffect, useMemo, useState } from 'react';
import { Bell, Box, Camera, Check, Heart, Shirt, Image as ImageIcon, Palette, Ruler, Share2, ShoppingBag, Sparkles, UserRound, X } from 'lucide-react';
import { sourcedLink, statusImage } from '../../lib/affiche';
import { setOwned, useOwned } from '../../lib/garderobe';
import { shareImage } from '../../lib/share';
import { asset, completeTheLookFilled, dressing, effectivePrice, hasRealPhoto, productImage, type Product } from '../../data/wardrobe';
import { useStoreCatalog } from '../../state/catalog';
import { BOUTIQUE, canSplit, installments, whatsappNumber } from '../../data/boutique';
import { useShop } from '../../state/shop';
import { useT } from '../../i18n';
import { price } from '../../lib/format';
import { advise, CHART, loadMeasures, shiftSize, SIZES } from '../../lib/sizing';
import { factsOf } from '../../lib/tissu';
import { fabricOf, occasionsOf } from '../../lib/style';
import { LOW_STOCK } from '../../admin/storageService';
import essayages from '../../../public/mannequins/essayages/index.json';
import SizeAdvisor from '../dressing-room/SizeAdvisor';
import type { Mode } from '../../App';
import { WhatsAppIcon } from '../ui/Brand'
import Reviews, { ReviewSummary } from './Reviews';

const PREGEN = essayages as Record<string, Record<string, string>>;
/** Guide des tailles enfants : âge → stature (tailles européennes usuelles). */
const KID_CHART: [string, string][] = [['2', '86–92'], ['4', '98–104'], ['6', '110–116'], ['8', '122–128'], ['10', '134–140'], ['12', '146–152'], ['14', '158–164'], ['16', '170–176']];

/** Lien partageable vers la fiche (route « #p/<clé> »). */
export const productLink = (p: Product) => `${location.origin}${location.pathname}#p/${p.key}`;

/** Fiche article : photos, matière, tailles (avec guide et conseil), ajout au panier, essayages, partage. */
export default function ProductSheet({ product: p, onClose, onTry, onSelect }: {
  product: Product;
  onClose: () => void;
  onTry: (p: Product, mode: Mode, real?: boolean) => void;
  /** Ouvre la fiche d'un autre article (suggestions). */
  onSelect: (p: Product) => void;
}) {
  const { t } = useT();
  const { addToCart, favorites, toggleFavorite, markSeen } = useShop();
  const { products } = useStoreCatalog();
  const fav = favorites.includes(p.key);
  const own = useOwned().has(p.key);
  useEffect(() => markSeen(p.key), [p.key, markSeen]);
  // Suggestions : pièces qui complètent le look, puis même catégorie (même imprimé ou même matière d'abord)
  const complete = useMemo(() => (p.model ? completeTheLookFilled([p], 4) : []).filter((x) => x.status !== 'brouillon' && hasRealPhoto(x)), [p]);
  const similar = useMemo(() => products
    .filter((x) => x.shape === p.shape && x.category === p.category && x.key !== p.key && !complete.some((c) => c.key === x.key))
    .map((x) => ({ x, s: (x.print && x.print === p.print ? 2 : 0) + (fabricOf(x) === fabricOf(p) ? 1 : 0) + (x.print ? 0.5 : 0) }))
    .sort((a, b) => b.s - a.s)
    .slice(0, 4)
    .map(({ x }) => x), [products, p, complete]);
  const wa = (text: string) => `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(text)}`;
  const [size, setSize] = useState<string | null>(null);
  const [guide, setGuide] = useState(false);
  const [advisor, setAdvisor] = useState(false);
  const [added, setAdded] = useState(false);
  const [shared, setShared] = useState(false);
  const [statusBusy, setStatusBusy] = useState<'idle' | 'busy' | 'done'>('idle');
  const out = p.status === 'rupture';
  const low = !out && p.stock !== undefined && p.stock > 0 && p.stock < LOW_STOCK;
  const clothing = !['shoes', 'accessory'].includes(p.category);
  // Enfants : tailles par âge, pas de conseiller de taille adulte ni d'essayage sur photo
  const adultWear = clothing && !p.enfant;
  const sizeLabel = (s: string) => (/^\d+A$/.test(s) ? t('kid.size', { n: s.slice(0, -1) }) : s);
  const facts = factsOf(p);

  // Photos : photo de l'article, visuel 3D, puis la pièce portée par les mannequins réalistes
  const photos = useMemo(() => {
    const list = [productImage(p)];
    if ((p.catalogImage || p.image) && p.thumb) list.push(dressing(p.thumb));
    for (const who of Object.keys(PREGEN)) if (PREGEN[who][p.key]) list.push(asset(`mannequins/essayages/${PREGEN[who][p.key]}`));
    return [...new Set(list)];
  }, [p]);
  const [shown, setShown] = useState(0);

  // Taille conseillée d'après les mesures enregistrées (conseiller de taille)
  const advice = useMemo(() => advise(loadMeasures(), p.shape), [p.shape, advisor]); // eslint-disable-line react-hooks/exhaustive-deps
  const suggested = advice && adultWear ? shiftSize(p.category === 'bottom' ? advice.bottom : advice.top, p.coupe, p.sizes) : null;

  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);

  const add = () => {
    if (p.sizes?.length && !size) return;
    flyToCart(document.querySelector('.ps-gallery > img'));
    addToCart(p.key, size ?? undefined);
    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
  };

  const share = async () => {
    const url = productLink(p);
    try {
      if (navigator.share) await navigator.share({ title: p.name, text: `${p.name} — ${price(effectivePrice(p))}`, url });
      else {
        await navigator.clipboard.writeText(url);
        setShared(true);
        setTimeout(() => setShared(false), 1800);
      }
    } catch {
      /* partage annulé */
    }
  };

  // Image verticale prête pour un statut WhatsApp ou une story : photo, prix, QR vers cette fiche
  const statusShare = async () => {
    setStatusBusy('busy');
    try {
      const link = sourcedLink(`p/${p.key}`, 'statut');
      const blob = await statusImage({
        image: productImage(p), name: p.name, price: price(effectivePrice(p)), oldPrice: p.promoPrice ? price(p.price) : undefined,
        link, shop: BOUTIQUE.nom, scan: t('st.scan'),
      });
      const r = await shareImage(blob, `${p.id}-statut.jpg`, t('st.shareText', { name: p.name, price: price(effectivePrice(p)), link }));
      setStatusBusy(r === 'cancelled' ? 'idle' : 'done');
      if (r !== 'cancelled') setTimeout(() => setStatusBusy('idle'), 2000);
    } catch {
      setStatusBusy('idle');
    }
  };

  return (
    <div className="modal sheet-backdrop" role="dialog" aria-modal="true" aria-label={p.name} onClick={onClose}>
      <div className="modal-card product-sheet" onClick={(e) => e.stopPropagation()}>
        <button className="icon-btn close" onClick={onClose} aria-label={t('common.close')}><X size={20} /></button>
        <div className="ps-gallery">
          <img loading="lazy" decoding="async" src={photos[shown]} alt={p.name} className={photos[shown].includes('/essayages/') ? 'worn' : ''} />
          {p.photoCredit && shown === 0 && <p className="ps-credit">{t('ps.illustration', { credit: p.photoCredit })}</p>}
          {photos.length > 1 && (
            <div className="ps-thumbs">
              {photos.map((src, i) => (
                <button key={src} className={i === shown ? 'active' : ''} onClick={() => setShown(i)} aria-label={`${p.name} ${i + 1}`}>
                  <img loading="lazy" decoding="async" src={src} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="ps-info">
          <h2>{p.name}</h2>
          <button className={fav ? 'icon-btn ps-fav on' : 'icon-btn ps-fav'} onClick={(e) => { if (!fav) { heartBurst(e.currentTarget); sfx('fav'); } toggleFavorite(p.key); }} aria-pressed={fav} aria-label={fav ? t('fav.remove') : t('fav.add')}>
            <Heart size={18} />
          </button>
          <p className="ps-price">
            {p.promoPrice ? <><s>{price(p.price)}</s> <strong>{price(p.promoPrice)}</strong></> : <strong>{price(p.price)}</strong>}
            {out && <span className="badge-status out">{t('common.outOfStock')}</span>}
            {low && <em className="low">{t('common.lowStock', { n: p.stock! })}</em>}
          </p>
          <ReviewSummary product={p.key} />
          {!out && canSplit(effectivePrice(p)) && (
            <p className="ps-split small">{t('split.sheet', { n: price(installments(effectivePrice(p))[0]) })}</p>
          )}
          <p>{p.description}</p>
          {!!p.sizes?.length && (
            <div className="ps-sizes">
              <div className="ps-sizes-head">
                <span>{t('cart.size')}</span>
                {clothing && <button className="link-btn" onClick={() => setGuide((g) => !g)}>{t('ps.guide')}</button>}
                {adultWear && <button className="link-btn" onClick={() => setAdvisor(true)}><Ruler size={13} /> {t('size.title')}</button>}
              </div>
              <div className="cart-sizes" role="radiogroup" aria-label={t('cart.size')}>
                {p.sizes.map((s) => (
                  <button key={s} role="radio" aria-checked={size === s} className={`${size === s ? 'active' : ''}${s === suggested ? ' suggested' : ''}${p.soldOutSizes?.includes(s) ? ' soldout' : ''}`}
                    disabled={p.soldOutSizes?.includes(s)} title={p.soldOutSizes?.includes(s) ? t('ps.soldOutSize') : undefined} onClick={() => setSize(s)}>
                    {sizeLabel(s)}
                  </button>
                ))}
              </div>
              {p.coupe && p.coupe !== 'normal' && clothing && (
                <p className={`ps-coupe c-${p.coupe}`}><Ruler size={14} /> <span><strong>{t(`coupe.${p.coupe}`)}</strong> — {t(`coupe.tip.${p.coupe}`)}</span></p>
              )}
              {suggested && p.sizes.includes(suggested) && <p className="small muted">{t('ps.suggested', { size: suggested })}{p.coupe && p.coupe !== 'normal' ? ` ${t('coupe.adjusted')}` : ''}</p>}
              {guide && p.enfant && (
                <table className="info-table size-guide">
                  <thead><tr><th>{t('cart.size')}</th><th>{t('kid.height')}</th></tr></thead>
                  <tbody>{KID_CHART.map(([a, h]) => <tr key={a}><td>{t('kid.size', { n: a })}</td><td>{h} cm</td></tr>)}</tbody>
                </table>
              )}
              {guide && !p.enfant && (
                <table className="info-table size-guide">
                  <thead><tr><th>{t('cart.size')}</th><th>{t('size.chest')}</th><th>{t('size.waist')}</th><th>{t('size.hips')}</th></tr></thead>
                  <tbody>
                    {CHART[p.shape].map((r, i) => (
                      <tr key={SIZES[i]}><td>{SIZES[i]}</td><td>≤ {r[0]} cm</td><td>≤ {r[1]} cm</td><td>≤ {r[2]} cm</td></tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {out && whatsappNumber && (
            <a className="btn wide" href={wa(t('ps.notifyMsg', { name: p.name, size: size ? ` (${size})` : '' }))} target="_blank" rel="noopener noreferrer">
              <Bell size={16} /> {t('ps.notify')}
            </a>
          )}
          <button className="btn primary wide" onClick={add} disabled={out || (!!p.sizes?.length && !size)}>
            {added ? <Check size={18} /> : <ShoppingBag size={18} />}
            {added ? t('dr.added') : p.sizes?.length && !size ? t('ps.pickSize') : t('ps.add')}
          </button>
          {!out && whatsappNumber && (
            <a className="ps-haggle" target="_blank" rel="noopener noreferrer"
              href={wa(t('ps.haggleMsg', { name: p.name, price: price(effectivePrice(p)), size: size ? ` (${size})` : '', url: `${location.origin}${location.pathname}#p/${p.key}` }))}>
              <WhatsAppIcon size={14} /> {t('ps.haggle')}
            </a>
          )}

          {clothing && (
            <button className={own ? 'chip active own-chip' : 'chip own-chip'} aria-pressed={own} onClick={() => setOwned(p.key, !own)}>
              {own ? <Check size={13} /> : <Shirt size={13} />} {own ? t('gr.inMine') : t('gr.haveIt')}
            </button>
          )}
          {clothing && (
            <p className="ps-tags">
              <span>{t(`fab.${fabricOf(p)}`)}</span>
              {occasionsOf(p).map((o) => <span key={o}>{t(`occ.${o}`)}</span>)}
            </p>
          )}
          {p.composition && <p className="muted small">{p.composition}</p>}
          {facts && (
            <details className="ps-real">
              <summary>{t('tissu.title')}</summary>
              <ul>
                <li><span>{t('tissu.weight')}</span> {t(`tissu.w.${facts.weight}`)}</li>
                <li><span>{t('tissu.sheer')}</span> {t(`tissu.s.${facts.sheer}`)}</li>
                <li><span>{t('tissu.care')}</span> {t(facts.care)}</li>
              </ul>
              <p className="fineprint-row">{t('ux.more')} <Hint>{t('tissu.note')}</Hint></p>
            </details>
          )}
          <Reviews product={p.key} name={p.name} />
          {BOUTIQUE.retours && (
            <details className="ps-real">
              <summary>{t('info.returns')}</summary>
              <p className="small">{BOUTIQUE.retours}</p>
            </details>
          )}


          {p.enfant && clothing && <p className="fineprint-row small muted">{t('kid.noTry')} <Hint>{t('kid.noTryWhy')}</Hint></p>}
          <div className="ps-try">
            {p.model && p.category === 'top' && <button className="btn small" onClick={() => onTry(p, 'cabine', true)}><UserRound size={15} /> {t('dr.modeReal')}</button>}
            {p.model && <button className="btn small" onClick={() => onTry(p, 'cabine')}><Box size={15} /> 3D</button>}
            {p.model && adultWear && (
              <button className="btn small" onClick={() => { try { sessionStorage.setItem('ov-tissu-piece', p.key); } catch { /* ignore */ } onTry(p, 'cabine'); }}>
                <Palette size={15} /> {t('tis.inMine')}
              </button>
            )}
            {adultWear && <button className="btn small" onClick={() => onTry(p, 'ar')}><Camera size={15} /> AR</button>}
            {adultWear && <button className="btn small" onClick={() => onTry(p, 'ai')}><Sparkles size={15} /> IA</button>}
            <button className="btn small ghost" onClick={statusShare} disabled={statusBusy === 'busy'}>
              {statusBusy === 'done' ? <Check size={15} /> : <ImageIcon size={15} />} {statusBusy === 'done' ? t('st.statusMade') : t('st.status')}
            </button>
            <button className="btn small ghost" onClick={share}>{shared ? <Check size={15} /> : <Share2 size={15} />} {shared ? t('ps.linkCopied') : t('ps.share')}</button>
            {whatsappNumber && (
              <a className="btn small ghost" href={wa(t('ps.askMsg', { name: p.name, price: price(effectivePrice(p)) }))} target="_blank" rel="noopener noreferrer">
                <WhatsAppIcon size={15} /> {t('ps.ask')}
              </a>
            )}
          </div>
          {[[t('ps.completeLook'), complete], [t('ps.alsoLike'), similar]].map(([title, list]) =>
            (list as Product[]).length > 0 && (
              <div key={title as string} className="ps-suggest">
                <p className="eyebrow">{title as string}</p>
                <div>
                  {(list as Product[]).map((x) => (
                    <button key={x.key} onClick={() => onSelect(x)} title={x.name}>
                      <img src={productImage(x)} alt={x.name} loading="lazy" />
                      <small>{price(effectivePrice(x))}</small>
                    </button>
                  ))}
                </div>
              </div>
            ))}
        </div>
      </div>
      {advisor && <SizeAdvisor gender={p.shape} onClose={() => setAdvisor(false)} onAdvice={(a) => a && setSize(shiftSize(p.category === 'bottom' ? a.bottom : a.top, p.coupe, p.sizes))} />}
    </div>
  );
}
