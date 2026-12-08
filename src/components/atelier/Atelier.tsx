import Hint from '../ui/Hint';
import { confetti, sfx } from '../../lib/fx';
import { useEffect, useRef, useState } from 'react';
import Dettes from './Dettes';
import MesCreations from '../createurs/MesCreations';
import PosterButton from '../ui/PosterButton';
import { sourcedLink } from '../../lib/affiche';
import { encodeData } from '../../lib/lien';
import { Ban, Check, ChevronRight, Copy, Plus, Save, Scissors, Store, Trash2, Wallet } from 'lucide-react';
import { useT, type TKey } from '../../i18n';
import { price } from '../../lib/format';
import { dataLink, waLink } from '../../lib/lien';
import { MEASURE_KEYS, type MeasureKey } from '../../lib/sizing';
import {
  acompte, acomptePaye, avancer, ETAPES, fige, loadBons, loadProfil, marquerValide, modifier, nouveauBon, reste,
  putPrefill, saveBons, saveProfil, suivante, takePrefill, total, type Bon,
} from '../../lib/surmesure';
import { WhatsAppIcon } from '../ui/Brand'

const UNIT: Partial<Record<MeasureKey, string>> = { weight: 'kg' };

/** Message WhatsApp envoyé à la cliente avec le lien du bon (ou de son suivi). */
export function messageClient(b: Bon, t: ReturnType<typeof useT>['t']) {
  const link = dataLink('suivi', b);
  const head = b.etape === 'envoyee' ? t('at.msgValidate', { n: b.n }) : t('at.msgUpdate', { n: b.n, step: t(`sv.e.${b.etape}` as TKey) });
  return [`✂️ ${b.at.nom}`, head, `${b.mod}`, `${t('sv.total')} : ${price(total(b))} · ${t('sv.paid')} : ${price(b.paye)}`, '', `👉 ${link}`].join('\n');
}

/**
 * Espace atelier (démonstration sans serveur) : le tailleur crée le bon de commande devant la cliente,
 * l'envoie par WhatsApp, puis fait avancer les étapes. Les bons restent sur ce téléphone ;
 * le lien envoyé porte toutes les informations, la cliente n'a besoin ni de compte ni d'application.
 */
export default function Atelier() {
  const { t } = useT();
  const [profil, setProfil] = useState(loadProfil);
  const [bons, setBons] = useState<Bon[]>(loadBons);
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Bon | null>(null);
  const [notice, setNotice] = useState('');
  const [payInput, setPayInput] = useState('');
  const [linkCopied, setLinkCopied] = useState(false);
  const bon = bons.find((b) => b.id === openId) ?? null;
  const detail = useRef<HTMLElement>(null);

  // Arrivée depuis un « code mesures » scanné : nouveau bon déjà rempli (nom et mesures de la cliente)
  useEffect(() => {
    const p = takePrefill();
    if (!p) return;
    const name = p.nom || '—';
    if (!profil.nom || !profil.tel) {
      setNotice(t('at.prefillNeedProfile', { name }));
      putPrefill(p); // gardé pour « Nouveau bon » une fois le profil rempli
      return;
    }
    const num = bons.reduce((m, b) => Math.max(m, +b.n || 0), 0) + 1;
    const b = nouveauBon(profil, num);
    setDraft({ ...b, cl: { ...b.cl, nom: p.nom }, mes: p.mes });
    setNotice(t('at.prefilled', { name }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const persist = (list: Bon[]) => {
    setBons(list);
    saveBons(list);
  };
  const put = (b: Bon) => persist([b, ...bons.filter((x) => x.id !== b.id)]);
  const create = () => {
    const num = bons.reduce((m, b) => Math.max(m, +b.n || 0), 0) + 1;
    const p = takePrefill(); // mesures reçues avant que le profil soit rempli
    const b = nouveauBon(profil, num);
    setDraft(p ? { ...b, cl: { ...b.cl, nom: p.nom }, mes: p.mes } : b);
    setOpenId(null);
    setNotice('');
  };
  const saveDraft = () => {
    if (!draft) return;
    const existing = bons.find((b) => b.id === draft.id);
    if (existing) {
      const m = modifier(existing, draft);
      if (!m) return setNotice(t('at.locked'));
      put(m);
      setNotice(existing.etape !== 'envoyee' ? t('at.revalidate') : t('at.saved'));
    } else {
      put(draft);
      setNotice(t('at.saved'));
    }
    setOpenId(draft.id);
    setDraft(null);
  };
  const next = (b: Bon) => {
    const r = suivante(b);
    if (!r.ok) return setNotice(t(`at.refus.${r.raison}` as TKey));
    put(avancer(b, r.etape));
    // Tenue retirée : la commande est bouclée
    if (r.etape === 'retiree') { confetti(0.7); sfx('success'); } else sfx('soft');
    setNotice(t('at.stepDone', { step: t(`sv.e.${r.etape}` as TKey) }));
  };
  const pay = (b: Bon) => {
    const n = Math.round(parseFloat(payInput.replace(/\s/g, '').replace(',', '.')));
    if (!(n > 0)) return;
    put({ ...b, paye: Math.min(total(b), b.paye + n), maj: new Date().toISOString() });
    setPayInput('');
  };

  const openBon = (id: string) => {
    setOpenId(id);
    setNotice('');
    requestAnimationFrame(() => detail.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  const relancer = (b: Bon) => put({ ...b, relance: new Date().toISOString() });

  // ------------------------------------------------------------------ formulaire du bon
  if (draft) {
    const set = (patch: Partial<Bon>) => setDraft({ ...draft, ...patch });
    const setLine = (i: number, j: 0 | 1, v: string) =>
      set({ lignes: draft.lignes.map((l, k) => (k === i ? (j === 0 ? [v, l[1]] : [l[0], Math.max(0, +v || 0)]) : l)) as Bon['lignes'] });
    return (
      <section className="atelier">
        <div className="hero">
          <p className="eyebrow">{t('at.eyebrow')}</p>
          <h1>{t('at.newTitle', { n: draft.n })}</h1>
        </div>
        {notice && <p className="at-notice">{notice}</p>}
        <article className="panel glass at-form">
          <h2>{t('at.client')}</h2>
          <div className="nt-row">
            <label><span>{t('order.name')}</span><input value={draft.cl.nom} onChange={(e) => set({ cl: { ...draft.cl, nom: e.target.value } })} /></label>
            <label><span>{t('at.whatsapp')}</span><input type="tel" inputMode="tel" value={draft.cl.tel} onChange={(e) => set({ cl: { ...draft.cl, tel: e.target.value } })} placeholder="+241 07 00 00 00" /></label>
          </div>
          <h2>{t('at.model')}</h2>
          <label><span>{t('at.modelHint')}</span><textarea rows={3} value={draft.mod} onChange={(e) => set({ mod: e.target.value })} placeholder={t('at.modelPh')} /></label>
          <div className="nt-row">
            <label className="check"><input type="checkbox" checked={draft.tissu.apporte} onChange={(e) => set({ tissu: { ...draft.tissu, apporte: e.target.checked } })} /> {t('at.fabricBrought')}</label>
            {draft.tissu.apporte && (
              <label><span>{t('at.meters')}</span><input type="number" min={0} step={0.25} value={draft.tissu.metres ?? ''} onChange={(e) => set({ tissu: { ...draft.tissu, metres: +e.target.value || undefined } })} /></label>
            )}
          </div>
          <h2>{t('at.measures')}</h2>
          <div className="at-measures">
            {MEASURE_KEYS.map((k) => (
              <label key={k}>
                <span>{t(`mb.${k}` as TKey)}</span>
                <span className="size-input">
                  <input type="number" inputMode="decimal" min={1} value={draft.mes[k] ?? ''} onChange={(e) => set({ mes: { ...draft.mes, [k]: +e.target.value || undefined } })} />
                  <small>{UNIT[k] ?? 'cm'}</small>
                </span>
              </label>
            ))}
          </div>
          <h2>{t('at.price')}</h2>
          {draft.lignes.map(([l, m], i) => (
            <div key={i} className="at-line">
              <input value={l} onChange={(e) => setLine(i, 0, e.target.value)} aria-label={t('at.lineLabel')} />
              <input type="number" min={0} step={500} value={m || ''} onChange={(e) => setLine(i, 1, e.target.value)} aria-label={t('at.lineAmount')} />
              <button className="icon-btn mini" onClick={() => set({ lignes: draft.lignes.filter((_, k) => k !== i) })} aria-label={t('at.removeLine')}><Trash2 size={14} /></button>
            </div>
          ))}
          <button className="btn small ghost" onClick={() => set({ lignes: [...draft.lignes, ['', 0]] })}><Plus size={14} /> {t('at.addLine')}</button>
          <div className="nt-row">
            <label><span>{t('at.depositPct')}</span>
              <select value={draft.acPct} onChange={(e) => set({ acPct: +e.target.value })}>
                {[30, 50, 70, 100].map((p) => <option key={p} value={p}>{p} %</option>)}
              </select>
            </label>
            <label><span>{t('at.fitting')}</span><input type="date" value={draft.essai ?? ''} onChange={(e) => set({ essai: e.target.value || undefined })} /></label>
            <label><span>{t('at.ready')}</span><input type="date" value={draft.prete ?? ''} onChange={(e) => set({ prete: e.target.value || undefined })} /></label>
          </div>
          <p className="at-total">{t('sv.total')} : <strong>{price(total(draft))}</strong> · {t('sv.deposit')} : <strong>{price(acompte(draft))}</strong></p>
          <div className="mb-actions">
            <button className="btn primary" onClick={saveDraft} disabled={!draft.cl.nom || !draft.mod || total(draft) <= 0}><Save size={15} /> {t('at.save')}</button>
            <button className="btn ghost" onClick={() => setDraft(null)}>{t('esp.cancel')}</button>
          </div>
          <p className="fineprint-row">{t('ux.more')} <Hint>{t('at.photoNote')}</Hint></p>
        </article>
      </section>
    );
  }

  return (
    <section className="atelier">
      <div className="hero">
        <p className="eyebrow">{t('at.eyebrow')}</p>
        <h1>{t('at.title')} <Hint>{t('at.intro')}</Hint></h1>
      </div>

      <article className="panel glass">
        <h2><Store size={18} /> {t('at.profile')}</h2>
        <div className="nt-row">
          <label><span>{t('at.shopName')}</span><input value={profil.nom} onChange={(e) => setProfil({ ...profil, nom: e.target.value })} placeholder="Atelier Moussa Couture" /></label>
          <label><span>{t('at.whatsapp')}</span><input type="tel" inputMode="tel" value={profil.tel} onChange={(e) => setProfil({ ...profil, tel: e.target.value })} placeholder="+241 07 00 00 00" /></label>
        </div>
        <div className="mb-actions">
          <button className="btn small" onClick={() => saveProfil(profil)}><Save size={14} /> {t('at.save')}</button>
          <a className="btn small ghost" href="#partenaire">{t('pa.link')}</a>
        </div>
        {profil.nom && profil.tel && (() => {
          const target = `fais/${encodeData({ k: 'at', nom: profil.nom, tel: profil.tel })}`;
          const link = sourcedLink(target, 'statut');
          return (
            <div className="at-orderlink">
              <h3>{t('at.orderLink')} <Hint>{t('at.orderLinkHint')}</Hint></h3>
              <div className="mb-actions">
                <button className="btn small" onClick={async () => {
                  try { await navigator.clipboard.writeText(link); setLinkCopied(true); setTimeout(() => setLinkCopied(false), 1800); } catch { /* indisponible */ }
                }}>{linkCopied ? <Check size={14} /> : <Copy size={14} />} {linkCopied ? t('at.linkCopied') : t('at.copyLink')}</button>
                <a className="btn small ghost" href={`https://wa.me/?text=${encodeURIComponent(`${t('fm.entryHint')}\n${link}`)}`} target="_blank" rel="noopener noreferrer"><WhatsAppIcon size={14} /> WhatsApp</a>
                <PosterButton className="btn small ghost" title={t('poster.atTitle')} subtitle={t('poster.atSub')} steps={t('poster.atSteps').split('|')}
                  link={sourcedLink(target, 'affiche')} shop={profil.nom} contact={`WhatsApp ${profil.tel}`} file="affiche-atelier.png" />
              </div>
            </div>
          );
        })()}
      </article>

      {!bon && notice && <p className="at-notice">{notice}</p>}
      <Dettes bons={bons} onOpen={openBon} onRelance={relancer} />

      <article className="panel glass">
        <div className="at-head">
          <h2><Scissors size={18} /> {t('at.orders')}</h2>
          <button className="btn primary small" onClick={create} disabled={!profil.nom || !profil.tel}><Plus size={15} /> {t('at.new')}</button>
        </div>
        {(!profil.nom || !profil.tel) && <p className="muted small">{t('at.needProfile')}</p>}
        {bons.length === 0 ? <p className="muted small">{t('at.none')}</p> : (
          <ul className="at-list">
            {bons.map((b) => (
              <li key={b.id}>
                <button className={b.id === openId ? 'at-item on' : 'at-item'} onClick={() => { setOpenId(b.id === openId ? null : b.id); setNotice(''); }}>
                  <strong>n° {b.n} · {b.cl.nom}</strong>
                  <small className="muted">{b.mod.slice(0, 60)}</small>
                  <span className={`at-step s-${b.etape}`}>{t(`sv.e.${b.etape}` as TKey)}</span>
                  <small>{price(total(b))} · {t('sv.left')} {price(reste(b))}</small>
                </button>
              </li>
            ))}
          </ul>
        )}
      </article>

      <MesCreations hasProfile={!!profil.nom && !!profil.tel} />

      {bon && (
        <article className="panel glass at-detail" ref={detail}>
          <h2>n° {bon.n} — {bon.cl.nom}</h2>
          <ol className="sv-steps">
            {ETAPES.map((e) => {
              const h = [...bon.hist].reverse().find(([x]) => x === e);
              const done = bon.etape !== 'annulee' && ETAPES.indexOf(e) <= ETAPES.indexOf(bon.etape as (typeof ETAPES)[number]);
              return <li key={e} className={done ? 'done' : ''}><span>{t(`sv.e.${e}` as TKey)}</span>{h && done && <small>{new Date(h[1]).toLocaleDateString()}</small>}</li>;
            })}
          </ol>
          {bon.etape === 'annulee' && <p className="error">{t('sv.e.annulee')}</p>}
          <p className="small">{t('sv.total')} {price(total(bon))} · {t('sv.deposit')} {price(acompte(bon))} {acomptePaye(bon) ? '✔' : ''} · {t('sv.paid')} {price(bon.paye)} · {t('sv.left')} {price(reste(bon))}</p>

          <div className="mb-actions">
            <a className="btn primary" href={waLink(bon.cl.tel, messageClient(bon, t))} target="_blank" rel="noopener noreferrer">
              <WhatsAppIcon size={15} /> {bon.etape === 'envoyee' ? t('at.send') : t('at.notify')}
            </a>
            {bon.etape === 'envoyee' && <button className="btn" onClick={() => put(marquerValide(bon))}><Check size={15} /> {t('at.validated')}</button>}
            {bon.etape !== 'envoyee' && bon.etape !== 'annulee' && bon.etape !== 'retiree' && (
              <button className="btn" onClick={() => next(bon)}><ChevronRight size={15} /> {t('at.next')}</button>
            )}
            {!fige(bon) && bon.etape !== 'annulee' && <button className="btn ghost" onClick={() => setDraft(bon)}>{t('at.edit')}</button>}
          </div>

          {bon.tissu.apporte && bon.etape === 'validee' && (
            <label className="check"><input type="checkbox" checked={!!bon.photoTissu} onChange={(e) => put({ ...bon, photoTissu: e.target.checked })} /> {t('at.photoFabric')}</label>
          )}
          {reste(bon) > 0 && bon.etape !== 'annulee' && (
            <div className="at-pay">
              <input type="number" min={0} step={500} value={payInput} onChange={(e) => setPayInput(e.target.value)} placeholder={String(acomptePaye(bon) ? reste(bon) : acompte(bon) - bon.paye)} aria-label={t('at.payAmount')} />
              <button className="btn small" onClick={() => pay(bon)}><Wallet size={14} /> {t('at.payRecord')}</button>
            </div>
          )}
          {notice && <p className="at-notice">{notice}</p>}
          {!fige(bon) && bon.etape !== 'annulee' && (
            <button className="btn ghost small danger-text" onClick={() => { put({ ...avancer(bon, 'annulee') }); setNotice(t('at.cancelled')); }}><Ban size={14} /> {t('at.cancel')}</button>
          )}
          {fige(bon) && <p className="fineprint-row">{t('ux.more')} <Hint>{t('at.lockedInfo')}</Hint></p>}
        </article>
      )}
      <p className="fineprint-row">{t('ux.more')} <Hint>{t('at.demo')}</Hint></p>
    </section>
  );
}
