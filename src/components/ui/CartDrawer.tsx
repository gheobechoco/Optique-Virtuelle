import Hint from './Hint';
import { firstSource } from '../../lib/affiche';
import { sponsor, sponsorDiscount } from '../../lib/parrainage';
import { balance, FID, fidActive, recordOrder, redeemable, useFidelite } from '../../lib/fidelite';
import { cine, confetti } from '../../lib/fx';
import HoldButton from './HoldButton';
import Ticket from './Ticket';
import { useMemo, useState, type FormEvent } from 'react';
import { ArrowLeft, CalendarClock, Copy, Gift, History, Info, MapPin, Minus, Plane, Plus, RotateCcw, Shirt, Star, Tag, X } from 'lucide-react';
import { asset, effectivePrice, productImage } from '../../data/wardrobe';
import { useShop } from '../../state/shop';
import { useStoreCatalog } from '../../state/catalog';
import { useT, type TKey } from '../../i18n';
import { price } from '../../lib/format';
import { markOrderAsked, openAvis, orderAsked } from '../../lib/avis';
import { apiOn, isStockError, lienSuivi, passerCommande, refreshStock } from '../../lib/api';
import { applyPromo, BOUTIQUE, canSplit, deliveryFee, deposit, installmentDates, installments, toEuro, pastOrders, paymentLogo, saveOrder, whatsappNumber, zonesInTime } from '../../data/boutique';
import { filledCount, loadMeasures } from '../../lib/sizing';
import { measuresText } from '../../lib/mesuresTexte';
import { dataLink, waLink } from '../../lib/lien';
import type { Cadeau } from '../../lib/surmesure';
import { WhatsAppIcon } from './Brand'

const CLIENT_KEY = 'ov-client';
interface Client {
  name: string;
  phone: string;
  zone: string;
  address: string;
  note: string;
}
const loadClient = (): Client => {
  const base = { name: '', phone: '', zone: BOUTIQUE.livraison[0]?.zone ?? '', address: '', note: '' };
  try {
    return { ...base, ...JSON.parse(localStorage.getItem(CLIENT_KEY) ?? '{}'), note: '' };
  } catch {
    return base;
  }
};

/** Référence lisible de la commande : TIS-AAMMJJ-XXXXXX. */
const orderRef = () => {
  const d = new Date();
  const ymd = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  // 6 caractères tirés au hasard (crypto) : collision quasi impossible entre commandes du même jour
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return `TIS-${ymd}-${Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) => A[n % A.length]).join('')}`;
};

/**
 * Panier et commande par WhatsApp (sans paiement en ligne) : le client choisit ses tailles,
 * sa zone de livraison, puis envoie un message prérempli à la boutique.
 */
export default function CartDrawer({ onClose, onInfo }: { onClose: () => void; onInfo?: () => void }) {
  const { cart, addToCart, removeFromCart, setLineSize, clearCart, cartTotal } = useShop();
  const { productByKey } = useStoreCatalog();
  const { t } = useT();
  const [step, setStep] = useState<'cart' | 'form' | 'done' | 'orders'>('cart');
  // Code promo (gardé pour la session)
  const [promoInput, setPromoInput] = useState(() => sessionStorage.getItem('ov-promo') ?? '');
  const [promoCode, setPromoCode] = useState(() => sessionStorage.getItem('ov-promo') ?? '');
  const [promoError, setPromoError] = useState('');
  const [client, setClient] = useState<Client>(loadClient);
  const [copied, setCopied] = useState(false);
  const [missingSize, setMissingSize] = useState(false);
  const [ref, setRef] = useState(orderRef);
  // Serveur branché : lien de suivi de la commande enregistrée, envoi en cours, stock refusé
  const [suivi, setSuivi] = useState('');
  const [sending, setSending] = useState(false);
  const [srvError, setSrvError] = useState('');
  const [source] = useState(() => { const s = firstSource(); return s && ['statut', 'affiche', 'etiquette', 'parrain', 'sondage'].includes(s) ? s : null; });
  // Commande structurée : date de l'événement, mode de paiement choisi, mesures jointes
  const [forDate, setForDate] = useState('');
  const [payment, setPayment] = useState(BOUTIQUE.paiements[0] ?? '');
  const hasMeasures = filledCount(loadMeasures()) > 0;
  const [withMeasures, setWithMeasures] = useState(hasMeasures);
  // Commande offerte : la personne qui reçoit suit la livraison par un lien, sans voir le prix
  const [gift, setGift] = useState(false);
  const [giftTo, setGiftTo] = useState({ name: '', phone: '', msg: '' });
  // Commande depuis l'étranger (diaspora) pour un proche au pays : paiement à distance, livraison au proche
  const [abroad, setAbroad] = useState(false);
  const recipient = gift || abroad;
  const lateZone = forDate && !zonesInTime(forDate).some((z) => z.zone === client.zone);
  const zone = BOUTIQUE.livraison.find((z) => z.zone === client.zone);
  const fee = deliveryFee(zone, cartTotal);
  // Essayer avant de payer : seule la course est payée d'avance (pas pour la diaspora, qui paie à distance)
  const [tryFirst, setTryFirst] = useState(true);
  const promo = promoCode ? applyPromo(promoCode, cartTotal) : null;
  // Remise de parrainage (1re commande), non cumulable avec un code promo
  const sponsorCode = sponsor();
  const welcome = promo?.ok ? 0 : sponsorDiscount(cartTotal);
  const discount = promo?.ok ? promo.discount : welcome;
  // Points fidélité : remise sur demande, plafonnée (vérifiée par la boutique avant confirmation)
  const mvts = useFidelite();
  const ptsMax = fidActive() ? redeemable(balance(mvts).dispo, cartTotal - discount, FID()!) : 0;
  const [usePts, setUsePts] = useState(false);
  const pts = usePts ? ptsMax : 0;
  const loyalty = pts * (FID()?.valeurPoint ?? 0);
  const grand = cartTotal - discount - loyalty + fee;
  // Paiement en 3 fois (pas pour la diaspora) : remplace « essayer avant de payer », hors espèces
  const [splitWanted, setSplit] = useState(false);
  const splitOk = !abroad && canSplit(grand);
  const split = splitOk && splitWanted;
  const parts = useMemo(() => installments(grand), [grand]);
  const [today] = useState(() => new Date());
  const dates = useMemo(() => installmentDates(today, BOUTIQUE.paiement3fois?.intervalle ?? 14), [today]);
  const dep = BOUTIQUE.essayageLivraison && !abroad && !split && tryFirst ? deposit(zone) : 0;
  const baseList = abroad && BOUTIQUE.paiementsDiaspora?.length ? BOUTIQUE.paiementsDiaspora : BOUTIQUE.paiements;
  const remote = baseList.filter((m) => !/esp[eè]ces|\bcash\b/i.test(m)); // « Mobicash » reste un paiement à distance
  const payList = split && remote.length ? remote : baseList;
  const pay = payList.includes(payment) ? payment : payList[0] ?? '';
  const day = (d: Date) => d.toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
  const applyCode = () => {
    const r = applyPromo(promoInput, cartTotal);
    if (r.ok) {
      setPromoCode(r.code.code);
      setPromoError('');
      sessionStorage.setItem('ov-promo', r.code.code);
    } else {
      setPromoError(r.reason === 'minimum' ? t('promo.minimum', { n: price(r.minimum!) }) : r.reason === 'expired' ? t('promo.expired') : t('promo.unknown'));
    }
  };
  const removeCode = () => {
    setPromoCode('');
    setPromoInput('');
    sessionStorage.removeItem('ov-promo');
  };
  const lines = cart.map((l) => ({ l, p: productByKey(l.key) })).filter((x) => !!x.p);
  const needSize = lines.some(({ l, p }) => p!.sizes?.length && !l.size);

  const message = useMemo(() => {
    const items = lines.map(({ l, p }) => `• ${l.qty} × ${p!.name}${l.size ? ` (${t('cart.size')} ${l.size})` : ''} — ${price(effectivePrice(p!) * l.qty)}`);
    return [
      t('order.hello', { shop: BOUTIQUE.nom }),
      '',
      ...items,
      '',
      `${t('cart.subtotal')} : ${price(cartTotal)}`,
      ...(promo?.ok ? [`${t('promo.code')} ${promo.code.code} : −${price(discount)}`] : []),
      ...(welcome > 0 ? [`${t('ref.orderLine', { code: sponsorCode ?? '' })} : −${price(welcome)}`] : []),
      ...(pts > 0 ? [`${t('fid.orderLine', { n: pts })} : −${price(loyalty)}`] : []),
      `${t('order.delivery')} (${client.zone}) : ${fee ? price(fee) : t('order.free')}`,
      `${t('cart.total')} : ${price(grand)}${abroad ? ` (≈ ${toEuro(grand)} €)` : ''}`,
      ...(dep ? ['', t('try.orderLine', { dep: price(dep), rest: price(grand - dep) }), fee ? t('try.orderKeep') : t('try.orderDeduct')] : []),
      ...(split ? ['', t('split.orderLine'), t('split.l1', { n: price(parts[0]), d: day(dates[0]) }), t('split.l2', { n: price(parts[1]), d: day(dates[1]) }), t('split.l3', { n: price(parts[2]) })] : []),
      ...(zone?.relais ? [t('relay.orderLine', { zone: zone.zone })] : []),
      '',
      `${t('order.name')} : ${client.name}`,
      `${t('order.phone')} : ${client.phone}`,
      ...(client.address ? [`${t('order.address')} : ${client.address}`] : []),
      ...(forDate ? [`${t('order.forDate')} : ${new Date(forDate).toLocaleDateString()}`] : []),
      ...(pay ? [`${t('order.payment')} : ${pay}`] : []),
      ...(abroad ? ['', t('abroad.orderLine', { name: giftTo.name, phone: giftTo.phone })] : []),
      ...(client.note ? [`${t('order.note')} : ${client.note}`] : []),
      ...(gift && !abroad ? ['', t('gift.orderLine', { name: giftTo.name, phone: giftTo.phone })] : []),
      ...(gift ? [...(giftTo.msg ? [`« ${giftTo.msg} »`] : []), t('gift.orderNoPrice')] : []),
      ...(withMeasures && hasMeasures ? ['', measuresText(loadMeasures(), t)] : []),
      '',
      `${t('order.ref')} ${ref}`,
      ...(suivi ? [`${t('order.track')} : ${suivi}`] : []),
      ...(source ? [`${t('order.source')} : ${t(`src.${source}` as TKey)}`] : []),
    ].join('\n');
  }, [lines, client, cartTotal, fee, t, ref, promo, discount, welcome, sponsorCode, pts, loyalty, grand, forDate, pay, withMeasures, hasMeasures, gift, giftTo, source, abroad, dep, zone, split, parts, dates, suivi]);

  const goForm = () => {
    if (needSize) {
      setMissingSize(true);
      return;
    }
    setStep('form');
  };

  /** Enregistre la commande sur le téléphone, ouvre WhatsApp avec le message, puis l'écran de fin. */
  const finish = (r: string, msg: string, w: Window | null) => {
    saveOrder({
      ref: r, date: Date.now(), total: grand, message: msg, forDate: forDate || undefined, payment: pay,
      lines: lines.map(({ l, p }) => ({ key: l.key, qty: l.qty, size: l.size, name: p!.name })),
    });
    recordOrder(r, cartTotal - discount - loyalty, pts);
    if (whatsappNumber) {
      const url = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(msg)}`;
      if (w) w.location.href = url;
      else window.open(url, '_blank', 'noopener');
    }
    setStep('done');
    // Commande envoyée : le moment de fête
    setTimeout(() => { confetti(1); cine('finale'); }, 450);
  };

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (sending) return;
    try {
      localStorage.setItem(CLIENT_KEY, JSON.stringify({ ...client, note: '' }));
    } catch {
      /* ignore */
    }
    if (!apiOn) return finish(ref, message, null);
    // Serveur branché : la commande est d'abord enregistrée (prix, stock et code promo vérifiés par le serveur).
    // L'onglet WhatsApp est ouvert tout de suite (sinon le navigateur le bloque après l'attente), puis rempli.
    const w = whatsappNumber ? window.open('', '_blank') : null;
    if (w) w.opener = null;
    setSending(true);
    setSrvError('');
    try {
      const c = await passerCommande({
        nom: client.name, telephone: client.phone, zone: client.zone, adresse: client.address,
        note: [client.note, forDate && `${t('order.forDate')} : ${forDate}`, pay && `${t('order.payment')} : ${pay}`].filter(Boolean).join(' · '),
        codePromo: promo?.ok ? promo.code.code : undefined,
        retrait: !!zone?.relais || /retrait/i.test(zone?.zone ?? ''),
        lignes: lines.map(({ l }) => ({ cle: l.key, taille: l.size, quantite: l.qty })),
      });
      const lien = lienSuivi(c.jeton_suivi);
      const msg = message.replace(`${t('order.ref')} ${ref}`, `${t('order.ref')} ${c.reference}\n${t('order.track')} : ${lien}`);
      setRef(c.reference);
      setSuivi(lien);
      refreshStock();
      finish(c.reference, msg, w);
    } catch (err) {
      if (isStockError(err)) {
        // Stock épuisé entre-temps : la cliente doit changer de taille ou d'article
        w?.close();
        setSrvError(t('order.srvStock', { msg: (err as Error).message }));
        refreshStock();
        return;
      }
      // Serveur absent ou article inconnu de la base (ajouté dans l'admin du téléphone) : commande sans serveur
      console.warn('Commande non enregistrée sur le serveur :', err);
      finish(ref, message, w);
    } finally {
      setSending(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  };

  const set = (k: keyof Client, v: string) => setClient((c) => ({ ...c, [k]: v }));
  const giftLink = recipient && giftTo.phone
    ? dataLink('suivi', {
        k: 'cadeau', ref, de: client.name, pour: giftTo.name, msg: giftTo.msg || undefined,
        articles: lines.map(({ l, p }) => `${l.qty} × ${p!.name}${l.size ? ` (${l.size})` : ''}`),
        date: forDate || undefined, boutique: { nom: BOUTIQUE.nom, tel: whatsappNumber },
      } satisfies Cadeau)
    : '';

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()} aria-label={t('cart.title')}>
        <header>
          {step !== 'cart' && (
            <button className="icon-btn" onClick={() => setStep(step === 'done' ? 'form' : 'cart')} aria-label={t('order.back')}>
              <ArrowLeft size={18} />
            </button>
          )}
          <h2>{step === 'cart' ? t('cart.title') : step === 'form' ? t('order.title') : step === 'orders' ? t('orders.title') : t('order.sentTitle')}</h2>
          {step === 'cart' && pastOrders().length > 0 && (
            <button className="icon-btn" onClick={() => setStep('orders')} aria-label={t('orders.title')} title={t('orders.title')}>
              <History size={18} />
            </button>
          )}
          <button className="icon-btn" onClick={onClose} aria-label={t('common.close')} data-close>
            <X size={20} />
          </button>
        </header>

        {step === 'cart' && (lines.length === 0 ? (
          <p className="muted">{t('cart.empty')}</p>
        ) : (
          <ul className="cart-list">
            {lines.map(({ l, p }) => {
              const g = p!;
              return (
                <li key={`${l.key}|${l.size ?? ''}`} className={missingSize && g.sizes?.length && !l.size ? 'need-size' : ''}>
                  <img loading="lazy" decoding="async" src={productImage(g)} alt="" />
                  <div>
                    <strong>{g.name}</strong>
                    <span className="muted small">
                      {g.promoPrice ? <><s>{price(g.price)}</s> {price(effectivePrice(g))}</> : price(g.price)}
                    </span>
                    {!!g.sizes?.length && (
                      <div className="cart-sizes" role="radiogroup" aria-label={t('cart.size')}>
                        {g.sizes.map((s) => (
                          <button key={s} role="radio" aria-checked={l.size === s} className={l.size === s ? 'active' : ''} onClick={() => { setLineSize(l.key, l.size, s); setMissingSize(false); }}>
                            {s}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="qty">
                    <button onClick={() => removeFromCart(l.key, l.size)} aria-label={t('cart.removeOne')}>
                      <Minus size={14} />
                    </button>
                    <span>{l.qty}</span>
                    <button onClick={() => addToCart(l.key, l.size)} aria-label={t('cart.addOne')} disabled={g.status === 'rupture'}>
                      <Plus size={14} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        ))}

        {step === 'form' && (
          <form id="order-form" className="order-form" onSubmit={send}>
            <label>
              <span>{t('order.name')}</span>
              <input value={client.name} onChange={(e) => set('name', e.target.value)} required autoComplete="name" />
            </label>
            <label>
              <span>{t('order.phone')}</span>
              <input value={client.phone} onChange={(e) => set('phone', e.target.value)} required type="tel" inputMode="tel" autoComplete="tel" placeholder={abroad ? '+33 6 00 00 00 00' : '+241 77 00 00 00'} />
            </label>
            <label>
              <span>{t('order.zone')}</span>
              <select value={client.zone} onChange={(e) => set('zone', e.target.value)}>
                {([[t('relay.home'), BOUTIQUE.livraison.filter((z) => !z.relais)], [t('relay.group'), BOUTIQUE.livraison.filter((z) => z.relais)]] as const)
                  .filter(([, list]) => list.length)
                  .map(([label, list]) => (
                    <optgroup key={label} label={label}>
                      {list.map((z) => (
                        <option key={z.zone} value={z.zone}>{z.zone} — {z.frais ? price(z.frais) : t('order.free')} · {z.delai}</option>
                      ))}
                    </optgroup>
                  ))}
              </select>
            </label>
            {zone?.relais && (
              <p className="relay-note small"><MapPin size={14} /> <span>{zone.lieu || t('relay.where')}{zone.horaires ? ` · ${zone.horaires}` : ''}<br />{t('relay.explain')}</span></p>
            )}
            {zone && zone.frais > 0 && !zone.relais && (
              <label>
                <span>{t('order.address')}</span>
                <input value={client.address} onChange={(e) => set('address', e.target.value)} required autoComplete="street-address" placeholder={t('order.addressHint')} />
              </label>
            )}
            <label>
              <span>{t('order.forDate')} <small className="muted">({t('order.optional')})</small></span>
              <input type="date" value={forDate} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setForDate(e.target.value)} />
            </label>
            {lateZone && <p className="error small">{t('order.late', { zone: client.zone })}</p>}
            {BOUTIQUE.paiementsDiaspora?.length ? (
              <label className="check">
                <input type="checkbox" checked={abroad} onChange={(e) => setAbroad(e.target.checked)} /> <Plane size={14} /> {t('abroad.check')}
              </label>
            ) : null}
            {splitOk && (
              <div className={split ? 'try-box on' : 'try-box'}>
                <label className="check">
                  <input type="checkbox" checked={split} onChange={(e) => setSplit(e.target.checked)} /> <CalendarClock size={14} /> <strong>{t('split.check', { n: price(parts[0]) })}</strong>
                </label>
                {split && (
                  <>
                    <ol className="split-plan small">
                      <li><b>{price(parts[0])}</b> {t('split.p1', { d: day(dates[0]) })}</li>
                      <li><b>{price(parts[1])}</b> {t('split.p2', { d: day(dates[1]) })}</li>
                      <li><b>{price(parts[2])}</b> {t('split.p3')}</li>
                    </ol>
                    <p className="fineprint-row">{t('ux.more')} <Hint>{t('split.explain')}</Hint></p>
                  </>
                )}
              </div>
            )}
            {BOUTIQUE.essayageLivraison && !abroad && !split && deposit(zone) > 0 && (
              <div className={tryFirst ? 'try-box on' : 'try-box'}>
                <label className="check">
                  <input type="checkbox" checked={tryFirst} onChange={(e) => setTryFirst(e.target.checked)} /> <Shirt size={14} /> <strong>{t('try.check')}</strong>
                </label>
                {tryFirst && <p className="small">{t('try.explain', { dep: price(deposit(zone)) })} {fee ? '' : t('try.deduct')}</p>}
              </div>
            )}
            {payList.length > 1 && (
              <fieldset className="pay-choice">
                <legend>{t('order.payment')}</legend>
                {payList.map((m) => {
                  const logo = paymentLogo(m);
                  return (
                    <label key={m} className={pay === m ? 'pay-opt on' : 'pay-opt'}>
                      <input type="radio" name="payment" value={m} checked={pay === m} onChange={() => setPayment(m)} />
                      {logo && <img loading="lazy" decoding="async" src={asset(logo)} alt="" width={60} height={24} />}
                      <span>{m}</span>
                    </label>
                  );
                })}
              </fieldset>
            )}
            {hasMeasures && (
              <label className="check">
                <input type="checkbox" checked={withMeasures} onChange={(e) => setWithMeasures(e.target.checked)} /> {t('order.withMeasures')}
              </label>
            )}
            <label className="check">
              <input type="checkbox" checked={gift} onChange={(e) => setGift(e.target.checked)} /> <Gift size={14} /> {t('gift.check')}
            </label>
            {recipient && (
              <div className="gift-box">
                {abroad && <p className="small"><strong>{t('abroad.who')}</strong></p>}
                <label><span>{t('gift.toName')}</span><input value={giftTo.name} onChange={(e) => setGiftTo({ ...giftTo, name: e.target.value })} required /></label>
                <label><span>{t('gift.toPhone')}</span><input type="tel" inputMode="tel" value={giftTo.phone} onChange={(e) => setGiftTo({ ...giftTo, phone: e.target.value })} required /></label>
                {gift && <label><span>{t('gift.message')} <small className="muted">({t('order.optional')})</small></span><input value={giftTo.msg} onChange={(e) => setGiftTo({ ...giftTo, msg: e.target.value })} maxLength={140} /></label>}
                <p className="muted small">{abroad ? t('abroad.explain') : t('gift.explain')}</p>
              </div>
            )}
            <label>
              <span>{t('order.note')}</span>
              <textarea rows={2} value={client.note} onChange={(e) => set('note', e.target.value)} />
            </label>
            <p className="muted small">{t('order.payments', { list: payList.join(' · ') })}</p>
            {BOUTIQUE.retours && <p className="muted small">{t('order.returns')} {BOUTIQUE.retours}</p>}
          </form>
        )}

        {step === 'orders' && (
          <ul className="orders-list">
            {pastOrders().map((o) => (
              <li key={o.ref}>
                <div>
                  <strong>{o.ref}</strong>
                  <small className="muted">{new Date(o.date).toLocaleDateString()} · {price(o.total)}</small>
                  <small>{o.lines.map((l) => `${l.qty} × ${l.name}${l.size ? ` (${l.size})` : ''}`).join(', ')}</small>
                </div>
                <div className="orders-actions">
                  <button className="btn tiny" onClick={() => { o.lines.forEach((l) => { for (let i = 0; i < l.qty; i++) if (productByKey(l.key)) addToCart(l.key, l.size); }); setStep('cart'); }}>
                    <RotateCcw size={13} /> {t('orders.again')}
                  </button>
                  {whatsappNumber && (
                    <a className="btn tiny ghost" href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(o.message)}`} target="_blank" rel="noopener noreferrer">
                      <WhatsAppIcon size={13} /> WhatsApp
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}

        {step === 'done' && (
          <div className="order-done">
            <Ticket
              reference={ref}
              name={client.name}
              total={grand}
              lines={lines.map(({ l, p }) => `${l.qty} × ${p!.name}${l.size ? ` (${l.size})` : ''}`)}
              suivi={suivi || undefined}
            />
            {whatsappNumber ? <p>{t('order.sentText')}</p> : <p>{t('order.noWhatsapp')}</p>}
            <pre>{message}</pre>
            <button className="btn" onClick={copy}><Copy size={16} /> {copied ? t('order.copied') : t('order.copy')}</button>
            {giftLink && (
              <a className="btn" href={waLink(giftTo.phone, t('gift.notify', { from: client.name, link: giftLink }))} target="_blank" rel="noopener noreferrer">
                <Gift size={16} /> {t('gift.notifyBtn', { name: giftTo.name })}
              </a>
            )}
            {whatsappNumber && (
              <a className="btn ghost" href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer">
                <WhatsAppIcon size={16} /> {t('order.reopen')}
              </a>
            )}
            {!orderAsked() && (
              <div className="avis-order">
                <p className="small"><strong>{t('avis.orderQ')}</strong></p>
                <div>
                  {['😞', '😐', '😍'].map((f, i) => (
                    <button key={f} type="button" aria-label={t(`avis.order${i}` as TKey)} onClick={() => { markOrderAsked(); openAvis(i === 2 ? 'idee' : 'commande'); }}>{f}</button>
                  ))}
                </div>
              </div>
            )}
            <button className="btn primary" onClick={() => { clearCart(); onClose(); }}>{t('order.clear')}</button>
          </div>
        )}

        {(step === 'cart' || step === 'form') && (
          <footer>
            {step === 'cart' && lines.length > 0 && BOUTIQUE.codesPromo?.length > 0 && (
              promo?.ok ? (
                <div className="promo-applied">
                  <Tag size={14} /> <span>{promo.code.code} · {promo.code.description}</span>
                  <button className="icon-btn mini" onClick={removeCode} aria-label={t('promo.remove')}><X size={13} /></button>
                </div>
              ) : (
                <form className="promo-form" onSubmit={(e) => { e.preventDefault(); applyCode(); }}>
                  <input value={promoInput} onChange={(e) => { setPromoInput(e.target.value); setPromoError(''); }} placeholder={t('promo.placeholder')} aria-label={t('promo.code')} />
                  <button className="btn small" type="submit" disabled={!promoInput.trim()}>{t('promo.apply')}</button>
                </form>
              )
            )}
            {promoError && <p className="error small">{promoError}</p>}
            <div className="total small-line">
              <span>{t('cart.subtotal')}</span>
              <span>{price(cartTotal)}</span>
            </div>
            {discount > 0 && (
              <div className="total small-line discount">
                <span>{promo?.ok ? `${t('promo.code')} ${promo.code.code}` : t('ref.welcome')}</span>
                <span>−{price(discount)}</span>
              </div>
            )}
            {ptsMax > 0 && (
              <label className="fid-use small">
                <input type="checkbox" checked={usePts} onChange={(e) => setUsePts(e.target.checked)} />
                <Star size={14} /> {t('fid.use', { n: ptsMax, v: price(ptsMax * (FID()?.valeurPoint ?? 0)) })}
              </label>
            )}
            {loyalty > 0 && (
              <div className="total small-line discount">
                <span>{t('fid.points')}</span>
                <span>−{price(loyalty)}</span>
              </div>
            )}
            {step === 'form' && (
              <div className="total small-line">
                <span>{t('order.delivery')}</span>
                <span>{fee ? price(fee) : t('order.free')}</span>
              </div>
            )}
            <div className="total">
              <span>{t('cart.total')}</span>
              <strong>{price(cartTotal - discount - loyalty + (step === 'form' ? fee : 0))}</strong>
            </div>
            {step === 'form' && abroad && <p className="muted small euro">≈ {toEuro(grand).toLocaleString(undefined, { minimumFractionDigits: 2 })} €</p>}
            {step === 'form' && split && (
              <div className="pay-split small">
                <span>{t('split.now')} <b>{price(parts[0])}</b></span>
                <span>{t('split.then')} <b>{price(parts[1])} + {price(parts[2])}</b></span>
              </div>
            )}
            {step === 'form' && dep > 0 && (
              <div className="pay-split small">
                <span>{t('try.now')} <b>{price(dep)}</b></span>
                <span>{t('try.later')} <b>{price(grand - dep)}</b></span>
              </div>
            )}
            {step === 'cart' && BOUTIQUE.livraisonGratuiteDes > 0 && cartTotal > 0 && cartTotal < BOUTIQUE.livraisonGratuiteDes && (
              <p className="muted small">{t('order.freeFrom', { n: price(BOUTIQUE.livraisonGratuiteDes - cartTotal) })}</p>
            )}
            {missingSize && <p className="error small">{t('cart.pickSizes')}</p>}
            {step === 'cart' ? (
              <button className="btn primary wide" disabled={lines.length === 0} onClick={goForm}>
                {t('cart.checkout')}
              </button>
            ) : (
              <>
                {srvError && <p className="error small" role="alert">{srvError}</p>}
                <HoldButton className="btn primary wide whatsapp" form="order-form" disabled={sending}>
                  <WhatsAppIcon size={18} /> {sending ? t('order.sending') : whatsappNumber ? t('order.sendWhatsapp') : t('order.prepare')}
                </HoldButton>
              </>
            )}
            {onInfo && (
              <button className="btn ghost small" onClick={onInfo}><Info size={14} /> {t('info.link')}</button>
            )}
          </footer>
        )}
      </aside>
    </div>
  );
}
