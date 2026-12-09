import Hint from '../ui/Hint';
import { useState } from 'react';
import { Calculator, Download, Heart, History, Link2, MapPin, Ruler, Scissors, ShieldCheck, Shirt, Trash2, UserRound, Users } from 'lucide-react';
import MeasureBook from './MeasureBook';
import Parrainage from './Parrainage';
import Fidelite from './Fidelite';
import GardeRobe from './GardeRobe';
import FabricCalc from './FabricCalc';
import GroupeOrga from '../groupe/GroupeOrga';
import { loadSuivis, oublierSuivi } from '../../lib/surmesure';
import { statutsCommandes } from '../../lib/livraison';
import type { TKey } from '../../i18n';
import { effectivePrice, productImage } from '../../data/wardrobe';
import { pastOrders, whatsappNumber } from '../../data/boutique';
import { useShop } from '../../state/shop';
import { useStoreCatalog } from '../../state/catalog';
import { price } from '../../lib/format';
import { useT } from '../../i18n';
import { useArmoire } from '../../lib/armoire';
import { WhatsAppIcon } from '../ui/Brand'

/** Toutes les données que l'application garde sur l'appareil (clés « ov-… »). */
const localKeys = () => {
  try {
    return Object.keys(localStorage).filter((k) => k.startsWith('ov-'));
  } catch {
    return [];
  }
};

/**
 * Mon espace : carnet de mesures, commandes, favoris, calculateur de tissu et mes données.
 * Tout reste sur ce téléphone pour l'instant ; avec le compte (numéro + code), ces données
 * seront transférées dans l'espace en ligne pour les retrouver sur un autre appareil.
 */
export default function Espace() {
  const { t } = useT();
  const armoireCount = useArmoire().items.length;
  const { favorites, recent } = useShop();
  const { productByKey } = useStoreCatalog();
  const orders = pastOrders();
  const [confirm, setConfirm] = useState(false);
  const [suivis, setSuivis] = useState(loadSuivis);
  const [statuts] = useState(statutsCommandes);
  const favs = favorites.map(productByKey).filter((p) => !!p);
  const seen = recent.map(productByKey).filter((p) => !!p).slice(0, 8);
  const open = (key: string) => { location.hash = `p/${key}`; };

  const exportData = () => {
    const data = Object.fromEntries(localKeys().map((k) => [k, localStorage.getItem(k)]));
    const url = URL.createObjectURL(new Blob([JSON.stringify({ exporte: new Date().toISOString(), donnees: data }, null, 2)], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: 'mes-donnees-tissoir.json' });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const eraseAll = async () => {
    localKeys().forEach((k) => localStorage.removeItem(k));
    sessionStorage.clear();
    // photos de l'armoire, photo « moi » et essayages IA : supprimés aussi (promesse de la page Confidentialité)
    await Promise.allSettled([
      new Promise<void>((done) => {
        try {
          const r = indexedDB.deleteDatabase('ov-armoire');
          r.onsuccess = r.onerror = r.onblocked = () => done();
        } catch { done(); }
      }),
      'caches' in window ? caches.delete('ov-essayages-v1') : Promise.resolve(),
    ]);
    location.hash = '';
    location.reload();
  };

  return (
    <section className="espace">
      <div className="hero">
        <p className="eyebrow">{t('esp.eyebrow')}</p>
        <h1>{t('esp.title')} <Hint>{t('esp.intro')}</Hint></h1>
      </div>

      <p className="esp-account-note small muted">
        <UserRound size={15} /> {t('esp.localNote')} <Hint>{t('esp.accountText')}</Hint>
      </p>

      <article className="panel glass" id="mesures">
        <h2><Ruler size={18} /> {t('esp.measures')}</h2>
        <MeasureBook />
      </article>

      <a className="fm-banner" href="#fais">
        <Scissors size={20} />
        <span><strong>{t('fm.entry')}</strong><small>{t('fm.entryHint')}</small></span>
      </a>

      <a className="fm-banner" href="#couturiers">
        <MapPin size={20} />
        <span><strong>{t('ct.entry')}</strong><small>{t('ct.entryHint')}</small></span>
      </a>

      <a className="fm-banner arm-banner" href="#armoire">
        <Shirt size={20} />
        <span><strong>{t('esp.armoire')}</strong><small>{t('esp.armoireText')}</small></span>
        <em>{t('esp.armoireGo', { n: armoireCount })}</em>
      </a>

      <GardeRobe />

      <Fidelite />

      <Parrainage />

      <article className="panel glass" id="commandes">
        <h2><History size={18} /> {t('orders.title')}</h2>
        {orders.length === 0 ? <p className="muted small">{t('esp.noOrders')}</p> : (
          <ul className="orders-list">
            {orders.map((o) => (
              <li key={o.ref}>
                <div>
                  <strong>{o.ref} {statuts[o.ref] ? <a className={`lv-badge ${statuts[o.ref].etape}`} href={statuts[o.ref].lien}>{t(`lv.e.${statuts[o.ref].etape}` as TKey)}</a> : <span className="lv-badge">{t('lv.sent')}</span>}</strong>
                  <small className="muted">{new Date(o.date).toLocaleDateString()} · {price(o.total)}{o.forDate ? ` · ${t('esp.forDate', { date: new Date(o.forDate).toLocaleDateString() })}` : ''}</small>
                  <small>{o.lines.map((l) => `${l.qty} × ${l.name}${l.size ? ` (${l.size})` : ''}`).join(', ')}</small>
                </div>
                {whatsappNumber && (
                  <a className="btn tiny ghost" href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(o.message)}`} target="_blank" rel="noopener noreferrer">
                    <WhatsAppIcon size={13} /> WhatsApp
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
        <p className="fineprint-row">{t('ux.more')} <Hint>{t('esp.trackSoon')}</Hint></p>
      </article>

      <article className="panel glass" id="suivis">
        <h2><Link2 size={18} /> {t('esp.suivis')}</h2>
        {suivis.length === 0 ? <p className="muted small">{t('esp.noSuivis')}</p> : (
          <ul className="orders-list">
            {suivis.map((s) => (
              <li key={s.id}>
                <div><strong>{s.titre}</strong><small className="muted">{new Date(s.maj).toLocaleDateString()}</small></div>
                <div className="orders-actions">
                  <a className="btn tiny" href={s.lien}>{t('esp.open')}</a>
                  <button className="btn tiny ghost" onClick={() => { oublierSuivi(s.id); setSuivis(loadSuivis()); }}>{t('esp.forget')}</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </article>

      <article className="panel glass" id="groupes">
        <h2><Users size={18} /> {t('esp.groups')}</h2>
        <GroupeOrga />
      </article>

      <article className="panel glass" id="favoris">
        <h2><Heart size={18} /> {t('esp.favs')}</h2>
        {favs.length === 0 ? <p className="muted small">{t('esp.noFavs')}</p> : (
          <div className="esp-thumbs">
            {favs.map((p) => (
              <button key={p!.key} onClick={() => open(p!.key)} title={p!.name}>
                <img src={productImage(p!)} alt={p!.name} loading="lazy" />
                <small>{price(effectivePrice(p!))}</small>
              </button>
            ))}
          </div>
        )}
        {seen.length > 0 && (
          <>
            <p className="eyebrow">{t('shop.recent')}</p>
            <div className="esp-thumbs">
              {seen.map((p) => (
                <button key={p!.key} onClick={() => open(p!.key)} title={p!.name}>
                  <img src={productImage(p!)} alt={p!.name} loading="lazy" />
                </button>
              ))}
            </div>
          </>
        )}
      </article>

      <article className="panel glass" id="tissu">
        <h2><Calculator size={18} /> {t('fc.title')}</h2>
        <FabricCalc />
      </article>

      <article className="panel glass esp-account" id="pro">
        <Scissors size={22} />
        <div>
          <strong>{t('esp.pro')} <Hint>{t('esp.proText')}</Hint></strong>
          <div className="mb-actions">
            <a className="btn small" href="#atelier">{t('esp.proOpen')}</a>
            <a className="btn small ghost" href="#partenaire">{t('pa.link')}</a>
          </div>
        </div>
      </article>

      <article className="panel glass" id="donnees">
        <h2><ShieldCheck size={18} /> {t('esp.data')} <Hint>{t('esp.dataText')}</Hint></h2>
        <div className="mb-actions">
          <button className="btn" onClick={exportData}><Download size={15} /> {t('esp.export')}</button>
          {confirm ? (
            <>
              <button className="btn danger" onClick={eraseAll}><Trash2 size={15} /> {t('esp.eraseConfirm')}</button>
              <button className="btn ghost" onClick={() => setConfirm(false)}>{t('esp.cancel')}</button>
            </>
          ) : (
            <button className="btn ghost" onClick={() => setConfirm(true)}><Trash2 size={15} /> {t('esp.erase')}</button>
          )}
        </div>
      </article>
    </section>
  );
}
