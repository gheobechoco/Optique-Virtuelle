import { useState } from 'react';
import { ArrowRight, ClipboardPaste, Plus, Trash2, X } from 'lucide-react';
import { useT, type TKey } from '../i18n';
import { BOUTIQUE, whatsappNumber } from '../data/boutique';
import { dataLink, waLink } from '../lib/lien';
import {
  avancerLiv, ETAPES_LIV, nouvelleLivraison, parseOrder, removeLivraison, suivanteLiv, upsertLivraison, useLivraisons, type Livraison,
} from '../lib/livraison';
import { WhatsAppIcon } from '../components/ui/Brand';

/**
 * Onglet « Livraisons » : la boutique colle le message de commande reçu sur WhatsApp, fait avancer la
 * commande (confirmée → préparée → en route → livrée) et envoie à chaque étape le lien de suivi à la cliente.
 * Les fiches restent sur ce téléphone.
 */
export default function LivraisonsAdmin({ notify }: { notify: (m: string) => void }) {
  const { t } = useT();
  const list = useLivraisons();
  const [paste, setPaste] = useState('');
  const [showDone, setShowDone] = useState(false);
  const boutique = { nom: BOUTIQUE.nom, tel: whatsappNumber };

  const create = () => {
    const o = parseOrder(paste);
    upsertLivraison(nouvelleLivraison({
      ref: o.ref || `TIS-${Date.now().toString(36).toUpperCase()}`, cl: { nom: o.nom, tel: o.tel }, articles: o.articles,
      zone: o.zone || undefined, adresse: o.adresse || undefined, boutique,
    }));
    setPaste('');
    notify(o.ref ? t('lva.created') : t('lva.createdNoRef'));
  };
  const lien = (l: Livraison) => dataLink('suivi', l);
  const send = (l: Livraison) => window.open(waLink(l.cl.tel, t(`lva.msg.${l.retrait && l.etape === 'livree' ? 'retiree' : l.etape}` as TKey, { ref: l.ref, shop: l.boutique.nom, slot: l.creneau ?? '', link: lien(l) })), '_blank', 'noopener');
  const patch = (l: Livraison, p: Partial<Livraison>) => upsertLivraison({ ...l, ...p, maj: new Date().toISOString() });

  const active = list.filter((l) => l.etape !== 'livree' && l.etape !== 'annulee');
  const done = list.filter((l) => l.etape === 'livree' || l.etape === 'annulee');

  const card = (l: Livraison) => {
    const next = suivanteLiv(l);
    return (
      <li key={l.id} className="cra-item lva-item">
        <div className="cra-body">
          <strong>{l.cl.nom || '—'} · <small>{l.ref}</small></strong>
          <small className="muted">{[l.zone, l.adresse].filter(Boolean).join(' · ')}</small>
          <small>{l.articles.join(', ')}</small>
          <div className="lva-steps" aria-label={t('sv.progress')}>
            {ETAPES_LIV.map((e) => <span key={e} className={ETAPES_LIV.indexOf(e) <= ETAPES_LIV.indexOf(l.etape as (typeof ETAPES_LIV)[number]) ? 'on' : ''}>{t(`lv.e.${e}` as TKey)}</span>)}
            {l.etape === 'annulee' && <span className="off">{t('lv.e.annulee')}</span>}
          </div>
          {l.etape !== 'livree' && l.etape !== 'annulee' && (
            <div className="lva-fields">
              <input placeholder={t('lva.tel')} value={l.cl.tel} onChange={(e) => patch(l, { cl: { ...l.cl, tel: e.target.value } })} inputMode="tel" />
              <input placeholder={t('lva.slot')} value={l.creneau ?? ''} onChange={(e) => patch(l, { creneau: e.target.value || undefined })} />
              <input placeholder={t('lva.driver')} value={l.livreur?.nom ?? ''} onChange={(e) => patch(l, { livreur: { tel: l.livreur?.tel ?? '', nom: e.target.value } })} />
              <input placeholder={t('lva.driverTel')} value={l.livreur?.tel ?? ''} onChange={(e) => patch(l, { livreur: { nom: l.livreur?.nom ?? '', tel: e.target.value } })} inputMode="tel" />
              <label className="small"><input type="checkbox" checked={!!l.retrait} onChange={(e) => patch(l, { retrait: e.target.checked })} /> {t('lva.pickup')}</label>
            </div>
          )}
          <div className="cra-actions">
            {next && !(l.retrait && next === 'en_route') && (
              <button className="btn small primary" onClick={() => { const n = avancerLiv(l, next); upsertLivraison(n); if (n.cl.tel) send(n); }}>
                <ArrowRight size={14} /> {t(`lva.to.${next}` as TKey)}
              </button>
            )}
            {l.retrait && next === 'en_route' && (
              <button className="btn small primary" onClick={() => { const n = avancerLiv(l, 'livree'); upsertLivraison(n); if (n.cl.tel) send(n); }}><ArrowRight size={14} /> {t('lva.to.retiree')}</button>
            )}
            {l.cl.tel && <button className="btn small ghost" onClick={() => send(l)}><WhatsAppIcon size={14} /> {t('lva.send')}</button>}
            {l.etape === 'en_route' && l.livreur?.tel && (
              <a className="btn small ghost" href={waLink(l.livreur.tel, t('lva.driverMsg', { ref: l.ref, name: l.cl.nom, tel: l.cl.tel, where: [l.zone, l.adresse].filter(Boolean).join(' · '), items: l.articles.join(', ') }))} target="_blank" rel="noopener noreferrer">
                <WhatsAppIcon size={14} /> {t('lva.toDriver')}
              </a>
            )}
            {l.etape !== 'livree' && l.etape !== 'annulee' && <button className="btn small ghost" onClick={() => { upsertLivraison(avancerLiv(l, 'annulee')); }}><X size={14} /> {t('lva.cancel')}</button>}
            {(l.etape === 'livree' || l.etape === 'annulee') && <button className="icon-btn" onClick={() => removeLivraison(l.id)} aria-label={t('rva.remove')}><Trash2 size={15} /></button>}
          </div>
          {!l.cl.tel && <small className="error">{t('lva.noTel')}</small>}
        </div>
      </li>
    );
  };

  return (
    <div className="cra">
      <section className="panel glass">
        <h2><Plus size={16} /> {t('lva.new')}</h2>
        <p className="muted small">{t('lva.howto')}</p>
        <textarea rows={5} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={t('lva.pastePh')} />
        <div className="mb-actions">
          <button className="btn small primary" onClick={create} disabled={!paste.trim()}><ClipboardPaste size={14} /> {t('lva.create')}</button>
        </div>
      </section>
      <section className="panel glass">
        <h2>{t('lva.active')} <span className="badge-inline">{active.length}</span></h2>
        {active.length === 0 ? <p className="muted small">{t('lva.none')}</p> : <ul className="cra-list">{active.map(card)}</ul>}
      </section>
      {done.length > 0 && (
        <section className="panel glass">
          <h2>
            <button className="btn small ghost" onClick={() => setShowDone(!showDone)}>{t('lva.done')} ({done.length})</button>
          </h2>
          {showDone && <ul className="cra-list compact">{done.map(card)}</ul>}
        </section>
      )}
      <p className="muted small">{t('lva.limit')}</p>
    </div>
  );
}
