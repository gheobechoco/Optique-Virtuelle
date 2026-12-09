import { confetti, sfx } from '../../lib/fx';
import { useEffect, useState } from 'react';
import { AlertTriangle, BookmarkPlus, Check, Gift, MapPin, Package, Pencil, Phone, Ruler, Scissors } from 'lucide-react';
import { ETAPES_LIV, noterStatut, rangLiv, type Livraison } from '../../lib/livraison';
import { useT, type TKey } from '../../i18n';
import { price } from '../../lib/format';
import { decodeData, waLink } from '../../lib/lien';
import { loadMeasures, MEASURE_KEYS, saveMeasures } from '../../lib/sizing';
import { acompte, acomptePaye, ETAPES, garderSuivi, reste, total, type Bon, type Cadeau } from '../../lib/surmesure';
import { WhatsAppIcon } from '../ui/Brand'
import { suiviCommande, type SuiviServeur } from '../../lib/api';
import { BOUTIQUE, whatsappNumber } from '../../data/boutique';

/**
 * Page ouverte par le lien reçu sur WhatsApp : bon de commande à valider, suivi des étapes,
 * ou suivi d'un cadeau (sans le prix). Aucun compte n'est demandé.
 */
export default function Suivi({ data }: { data: string }) {
  const { t } = useT();
  const d = decodeData<Bon | Cadeau | Livraison>(data);
  const [kept, setKept] = useState(false);
  const [savedMes, setSavedMes] = useState(false);
  // Commande de la boutique : on note le dernier état connu (affiché dans Mon espace › Mes commandes)
  useEffect(() => {
    if (d?.k === 'liv' && d.ref) noterStatut(d.ref, { etape: d.etape, lien: location.href, maj: d.maj });
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!d || (d.k !== 'bon' && d.k !== 'cadeau' && d.k !== 'liv')) {
    return (
      <section className="suivi">
        <div className="hero"><h1>{t('sv.invalid')}</h1><p className="muted">{t('sv.invalidText')}</p></div>
      </section>
    );
  }

  const keep = (titre: string, id: string) => {
    garderSuivi({ id, titre, lien: location.href, maj: new Date().toISOString() });
    setKept(true);
  };

  if (d.k === 'cadeau') {
    const locate = () => {
      const send = (where: string) => window.open(waLink(d.boutique.tel, t('gift.positionMsg', { ref: d.ref, where })), '_blank', 'noopener');
      if (!navigator.geolocation) return send('');
      navigator.geolocation.getCurrentPosition(
        (p) => send(`https://maps.google.com/?q=${p.coords.latitude.toFixed(5)},${p.coords.longitude.toFixed(5)}`),
        () => send(''),
        { enableHighAccuracy: true, timeout: 10000 },
      );
    };
    return (
      <section className="suivi">
        <div className="hero">
          <p className="eyebrow"><Gift size={14} /> {d.boutique.nom}</p>
          <h1>{t('gift.title', { from: d.de })}</h1>
          {d.msg && <p className="gift-msg">« {d.msg} »</p>}
        </div>
        <article className="panel glass">
          <h2>{t('gift.items')}</h2>
          <ul className="sv-list">{d.articles.map((a) => <li key={a}>{a}</li>)}</ul>
          {d.date && <p>{t('gift.date', { date: new Date(d.date).toLocaleDateString() })}</p>}
          <p className="muted small">{t('gift.noPrice')}</p>
          <div className="mb-actions">
            {d.boutique.tel && <button className="btn primary" onClick={locate}><MapPin size={15} /> {t('gift.position')}</button>}
            {d.boutique.tel && <a className="btn ghost" href={waLink(d.boutique.tel, t('gift.hello', { ref: d.ref }))} target="_blank" rel="noopener noreferrer"><WhatsAppIcon size={15} /> {t('sv.write')}</a>}
            <button className="btn ghost" onClick={() => keep(t('gift.keepTitle', { from: d.de }), d.ref)} disabled={kept}>{kept ? <Check size={15} /> : <BookmarkPlus size={15} />} {kept ? t('sv.kept') : t('sv.keep')}</button>
          </div>
          <p className="fineprint">{t('gift.privacy')}</p>
        </article>
      </section>
    );
  }

  if (d.k === 'liv') return <SuiviLivraison l={d} kept={kept} onKeep={() => keep(`${d.boutique.nom} · ${d.ref}`, d.ref)} />;

  const b = d;
  const toValidate = b.etape === 'envoyee';
  const mesures = MEASURE_KEYS.filter((k) => b.mes[k]);
  const saveToBook = () => {
    saveMeasures({ ...loadMeasures(), ...b.mes, source: 'tailleur', by: b.at.nom, date: new Date().toISOString().slice(0, 10) });
    setSavedMes(true);
  };
  return (
    <section className="suivi">
      <div className="hero">
        <p className="eyebrow"><Scissors size={14} /> {b.at.nom}</p>
        <h1>{t('sv.order', { n: b.n })}</h1>
        <p className="muted">{b.cl.nom}</p>
      </div>

      <article className="panel glass">
        <h2>{t('at.model')}</h2>
        <p>{b.mod}</p>
        {b.tissu.apporte && <p className="small">{t('sv.fabric', { m: b.tissu.metres ? `${b.tissu.metres} m` : '—' })}</p>}
        {mesures.length > 0 && (
          <>
            <h3>{t('at.measures')}</h3>
            <p className="small">{mesures.map((k) => `${t(`mb.${k}` as TKey)} ${b.mes[k]}`).join(' · ')}</p>
            <button className="btn tiny ghost" onClick={saveToBook} disabled={savedMes}>{savedMes ? <Check size={13} /> : <Ruler size={13} />} {savedMes ? t('sv.mesSaved') : t('sv.mesSave')}</button>
          </>
        )}
        <h3>{t('at.price')}</h3>
        <ul className="sv-lines">
          {b.lignes.map(([l, m], i) => <li key={i}><span>{l}</span><span>{price(m)}</span></li>)}
          <li className="sum"><span>{t('sv.total')}</span><strong>{price(total(b))}</strong></li>
          <li><span>{t('sv.deposit')} ({b.acPct} %)</span><span>{price(acompte(b))} {acomptePaye(b) ? '✔' : ''}</span></li>
          <li><span>{t('sv.paid')}</span><span>{price(b.paye)}</span></li>
          <li><span>{t('sv.left')}</span><strong>{price(reste(b))}</strong></li>
        </ul>
        {(b.essai || b.prete) && (
          <p className="small">
            {b.essai && <>{t('at.fitting')} : <strong>{new Date(b.essai).toLocaleDateString()}</strong> · </>}
            {b.prete && <>{t('at.ready')} : <strong>{new Date(b.prete).toLocaleDateString()}</strong></>}
          </p>
        )}
        {toValidate && <p className="sv-warn"><AlertTriangle size={15} /> {t('sv.warnCut')}</p>}
      </article>

      <article className="panel glass">
        <h2>{t('sv.progress')}</h2>
        {b.etape === 'annulee' ? <p className="error">{t('sv.e.annulee')}</p> : (
          <ol className="sv-steps">
            {ETAPES.map((e) => {
              const h = [...b.hist].reverse().find(([x]) => x === e);
              const done = ETAPES.indexOf(e) <= ETAPES.indexOf(b.etape as (typeof ETAPES)[number]);
              return <li key={e} className={done ? (e === b.etape ? 'done current' : 'done') : ''}><span>{t(`sv.e.${e}` as TKey)}</span>{h && done && <small>{new Date(h[1]).toLocaleDateString()}</small>}</li>;
            })}
          </ol>
        )}
        <div className="mb-actions">
          {toValidate && (
            <a className="btn primary" href={waLink(b.at.tel, t('sv.validateMsg', { n: b.n, v: b.ver, amount: price(acompte(b)) }))} target="_blank" rel="noopener noreferrer" onClick={() => { confetti(0.6); sfx('success'); }}>
              <Check size={15} /> {t('sv.validate')}
            </a>
          )}
          {toValidate && (
            <a className="btn" href={waLink(b.at.tel, t('sv.changeMsg', { n: b.n }))} target="_blank" rel="noopener noreferrer"><Pencil size={15} /> {t('sv.change')}</a>
          )}
          {!toValidate && <a className="btn ghost" href={waLink(b.at.tel, t('sv.hello', { n: b.n }))} target="_blank" rel="noopener noreferrer"><WhatsAppIcon size={15} /> {t('sv.write')}</a>}
          <button className="btn ghost" onClick={() => keep(`${b.at.nom} · n° ${b.n}`, `${b.at.tel}-${b.n}`)} disabled={kept}>{kept ? <Check size={15} /> : <BookmarkPlus size={15} />} {kept ? t('sv.kept') : t('sv.keep')}</button>
        </div>
        <p className="fineprint">{t('sv.note', { date: new Date(b.maj).toLocaleString() })}</p>
      </article>
    </section>
  );
}

/** Suivi d'une commande de la boutique : étapes, créneau, livreur, partage de position. */
function SuiviLivraison({ l, kept, onKeep }: { l: Livraison; kept: boolean; onKeep: () => void }) {
  const { t } = useT();
  const [sent, setSent] = useState(false);
  const steps = l.retrait ? (['confirmee', 'preparee', 'livree'] as const) : ETAPES_LIV;
  const label = (e: string) => t((l.retrait && e === 'livree' ? 'lv.e.retiree' : `lv.e.${e}`) as TKey);
  const locate = () => {
    const send = (where: string) => { window.open(waLink(l.livreur?.tel || l.boutique.tel, t('lv.positionMsg', { ref: l.ref, where })), '_blank', 'noopener'); setSent(true); };
    if (!navigator.geolocation) return send('');
    navigator.geolocation.getCurrentPosition(
      (p) => send(`https://maps.google.com/?q=${p.coords.latitude.toFixed(5)},${p.coords.longitude.toFixed(5)}`),
      () => send(''),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };
  return (
    <section className="suivi">
      <div className="hero">
        <p className="eyebrow"><Package size={14} /> {l.boutique.nom}</p>
        <h1>{label(l.etape === 'annulee' ? 'annulee' : l.etape)}</h1>
        <p className="muted">{t('lv.order', { ref: l.ref })}{l.cl.nom ? ` · ${l.cl.nom}` : ''}</p>
      </div>
      <article className="panel glass">
        <h2>{t('sv.progress')}</h2>
        {l.etape === 'annulee' ? <p className="error">{t('lv.e.annulee')}</p> : (
          <ol className="sv-steps">
            {steps.map((e) => {
              const h = [...l.hist].reverse().find(([x]) => x === e);
              const done = rangLiv(e) <= rangLiv(l.etape);
              return <li key={e} className={done ? (e === l.etape ? 'done current' : 'done') : ''}><span>{label(e)}</span>{h && done && <small>{new Date(h[1]).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</small>}</li>;
            })}
          </ol>
        )}
        {l.creneau && l.etape !== 'livree' && <p>{t('lv.slot')} : <strong>{l.creneau}</strong></p>}
        {l.livreur?.nom && l.etape === 'en_route' && (
          <p className="lv-driver">
            {t('lv.driver', { name: l.livreur.nom })}
            {l.livreur.tel && <a className="btn tiny ghost" href={`tel:${l.livreur.tel.replace(/\s/g, '')}`}><Phone size={13} /> {t('lv.call')}</a>}
          </p>
        )}
        <div className="mb-actions">
          {l.etape === 'en_route' && !l.retrait && <button className="btn primary" onClick={locate}><MapPin size={15} /> {sent ? t('lv.positionSent') : t('lv.position')}</button>}
          {l.boutique.tel && <a className="btn ghost" href={waLink(l.boutique.tel, t('lv.hello', { ref: l.ref }))} target="_blank" rel="noopener noreferrer"><WhatsAppIcon size={15} /> {t('sv.write')}</a>}
          <button className="btn ghost" onClick={onKeep} disabled={kept}>{kept ? <Check size={15} /> : <BookmarkPlus size={15} />} {kept ? t('sv.kept') : t('sv.keep')}</button>
        </div>
      </article>
      <article className="panel glass">
        <h2>{t('gift.items')}</h2>
        <ul className="sv-list">{l.articles.map((a, i) => <li key={i}>{a}</li>)}</ul>
        {(l.adresse || l.zone) && <p className="small muted">{[l.zone, l.adresse].filter(Boolean).join(' · ')}</p>}
        <p className="fineprint">{t('lv.note', { date: new Date(l.maj).toLocaleString() })}</p>
      </article>
    </section>
  );
}

/**
 * Suivi d'une commande enregistrée sur le serveur (lien « #cmd/<jeton> » envoyé avec la commande).
 * L'état est lu à chaque ouverture : la cliente voit toujours la dernière étape, sans nouveau lien.
 */
export function SuiviCommande({ jeton }: { jeton: string }) {
  const { t } = useT();
  const [s, setS] = useState<SuiviServeur | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [kept, setKept] = useState(false);
  useEffect(() => {
    let live = true;
    suiviCommande(jeton).then((r) => live && setS(r)).catch(() => live && setFailed(true));
    return () => { live = false; };
  }, [jeton]);
  const l: Livraison | null = s ? {
    k: 'liv', id: jeton, ref: s.reference, cl: { nom: s.client, tel: '' },
    articles: (s.articles ?? []).map((a) => `${a.quantite} × ${a.nom}${a.taille !== 'unique' ? ` (${a.taille})` : ''}`),
    creneau: s.creneau || undefined, livreur: s.livreur ?? undefined, retrait: s.retrait,
    etape: s.statut === 'expediee' ? 'en_route' : s.statut,
    hist: Object.entries(s.etapes ?? {}).map(([e, d]) => [(e === 'expediee' ? 'en_route' : e) as Livraison['etape'], d]),
    boutique: { nom: BOUTIQUE.nom, tel: whatsappNumber }, maj: s.maj,
  } : null;
  useEffect(() => {
    if (l) noterStatut(l.ref, { etape: l.etape, lien: location.href, maj: l.maj });
  }, [s]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!l) {
    return (
      <section className="suivi">
        <div className="hero">
          <h1>{s === undefined && !failed ? t('sv.loading') : failed ? t('sv.offline') : t('sv.invalid')}</h1>
          {(failed || s === null) && <p className="muted">{failed ? t('sv.offlineText') : t('sv.invalidText')}</p>}
        </div>
      </section>
    );
  }
  return <SuiviLivraison l={l} kept={kept} onKeep={() => { garderSuivi({ id: l.ref, titre: `${l.boutique.nom} · ${l.ref}`, lien: location.href, maj: new Date().toISOString() }); setKept(true); }} />;
}
