import { useMemo, useState } from 'react';
import { waDigits } from '../lib/lien';
import {
  ArrowDown, ArrowUp, Check, Copy, Download, ExternalLink, MapPin, Plus, RotateCcw, Save, Trash2, Truck,
} from 'lucide-react';
import { useT, type TKey } from '../i18n';
import { price } from '../lib/format';
import {
  applySettings, BOUTIQUE, checkSettings, hasLocalSettings, PUBLISHED, resetSettings, settingsFile,
  type Boutique, type PromoCode, type Zone,
} from '../data/boutique';

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
/** Moyens de paiement proposés d'un clic (Gabon). */
const PAY_SUGGEST = ['Airtel Money', 'Mobicash', 'Espèces à la livraison'];
const ABROAD_SUGGEST = ['Carte bancaire (lien de paiement envoyé sur WhatsApp)', 'Transfert d’argent international'];
/** Page GitHub du fichier à remplacer (crayon pour le modifier en ligne). */
const GITHUB_FILE = 'https://github.com/gheobechoco/optique-virtuelle/edit/main/src/data/boutique.json';

const same = (a: Boutique, b: Boutique) => settingsFile(a) === settingsFile(b);

/**
 * Réglages de la boutique : coordonnées, livraison et points relais, paiements, retours, codes promo, parrainage.
 * « Enregistrer » applique tout de suite sur cet appareil ; « Publier » produit le fichier boutique.json
 * que le site lit pour tous les clients.
 */
import { SocialIcon } from '../components/ui/Brand';

export default function SettingsPanel({ notify }: { notify: (m: string) => void }) {
  const { t } = useT();
  const [d, setD] = useState<Boutique>(() => clone(BOUTIQUE));
  const [local, setLocal] = useState(hasLocalSettings);
  const [copied, setCopied] = useState(false);
  const errors = useMemo(() => checkSettings(d), [d]);
  const dirty = !same(d, BOUTIQUE);
  const unpublished = !same(BOUTIQUE, PUBLISHED);

  const set = <K extends keyof Boutique>(k: K, v: Boutique[K]) => setD((x) => ({ ...x, [k]: v }));
  const setZone = (i: number, patch: Partial<Zone>) => set('livraison', d.livraison.map((z, j) => (j === i ? { ...z, ...patch } : z)));
  const moveZone = (i: number, by: number) => {
    const list = [...d.livraison];
    const [z] = list.splice(i, 1);
    list.splice(i + by, 0, z);
    set('livraison', list);
  };
  const setCode = (i: number, patch: Partial<PromoCode>) => set('codesPromo', d.codesPromo.map((c, j) => (j === i ? { ...c, ...patch } : c)));
  const num = (v: string) => Math.max(0, Math.round(Number(v) || 0));

  const save = () => {
    if (errors.length) return;
    const clean: Boutique = {
      ...d,
      whatsapp: waDigits(d.whatsapp),
      livraison: d.livraison.map((z) => {
        const out: Zone = { zone: z.zone.trim(), frais: z.frais, delai: z.delai.trim() };
        if (z.relais) {
          out.relais = true;
          if (z.lieu?.trim()) out.lieu = z.lieu.trim();
          if (z.horaires?.trim()) out.horaires = z.horaires.trim();
        }
        return out;
      }),
      codesPromo: d.codesPromo.map((c) => {
        const out: PromoCode = { ...c, code: c.code.trim().toUpperCase() };
        if (!out.expire) delete out.expire;
        return out;
      }),
    };
    applySettings(clean);
    setD(clone(clean));
    setLocal(true);
    notify(t('set.saved'));
  };
  const undo = () => {
    resetSettings();
    setD(clone(BOUTIQUE));
    setLocal(false);
    notify(t('set.reset'));
  };
  const download = () => {
    const blob = new Blob([settingsFile(BOUTIQUE)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'boutique.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(settingsFile(BOUTIQUE));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* presse-papiers indisponible */ }
  };

  const list = (k: 'paiements' | 'paiementsDiaspora', suggest: string[]) => {
    const items = d[k] ?? [];
    return (
      <div className="set-list">
        {items.map((m, i) => (
          <div key={i} className="set-row">
            <input value={m} onChange={(e) => set(k, items.map((x, j) => (j === i ? e.target.value : x)))} aria-label={t('set.payName')} />
            <button type="button" className="icon-btn mini" onClick={() => set(k, items.filter((_, j) => j !== i))} aria-label={t('set.remove')}><Trash2 size={14} /></button>
          </div>
        ))}
        <div className="adm-sizes">
          {suggest.filter((s) => !items.includes(s)).map((s) => (
            <button type="button" key={s} className="chip" onClick={() => set(k, [...items, s])}><Plus size={12} /> {s}</button>
          ))}
          <button type="button" className="chip" onClick={() => set(k, [...items, ''])}><Plus size={12} /> {t('set.other')}</button>
        </div>
      </div>
    );
  };

  return (
    <section className="set-panel">
      <div className={`set-status panel glass${unpublished ? ' warn' : ''}`}>
        <div>
          <strong>{unpublished ? t('set.st.local') : t('set.st.published')}</strong>
          <p className="small muted">{unpublished ? t('set.st.localText') : t('set.st.publishedText')}</p>
        </div>
        {unpublished && (
          <div className="set-publish">
            <button className="btn small primary" onClick={download}><Download size={15} /> {t('set.download')}</button>
            <button className="btn small" onClick={copy}>{copied ? <Check size={15} /> : <Copy size={15} />} {copied ? t('set.copied') : t('set.copy')}</button>
            <a className="btn small ghost" href={GITHUB_FILE} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} /> {t('set.github')}</a>
          </div>
        )}
        {unpublished && <ol className="small set-steps"><li>{t('set.step1')}</li><li>{t('set.step2')}</li><li>{t('set.step3')}</li></ol>}
      </div>

      {/* Coordonnées */}
      <div className="adm-form-fields">
        <h3>{t('set.contact')}</h3>
        <label className="adm-field"><span>{t('set.name')}</span><input value={d.nom} onChange={(e) => set('nom', e.target.value)} /></label>
        <label className="adm-field">
          <span>{t('set.whatsapp')}</span>
          <input value={d.whatsapp} onChange={(e) => set('whatsapp', e.target.value)} inputMode="tel" placeholder="24177000000" />
          <small>{waDigits(d.whatsapp) ? <a href={`https://wa.me/${waDigits(d.whatsapp)}`} target="_blank" rel="noopener noreferrer">{t('set.waTest')}</a> : t('set.waHint')}</small>
        </label>
        <label className="adm-field"><span>{t('set.phone')}</span><input value={d.telephone} onChange={(e) => set('telephone', e.target.value)} inputMode="tel" /></label>
        <label className="adm-field"><span>{t('set.email')}</span><input value={d.email} onChange={(e) => set('email', e.target.value)} type="email" /></label>
        <label className="adm-field"><span>{t('set.city')}</span><input value={d.ville} onChange={(e) => set('ville', e.target.value)} placeholder="Libreville" /></label>
        <label className="adm-field"><span>{t('set.hours')}</span><input value={d.horaires} onChange={(e) => set('horaires', e.target.value)} /></label>
        <label className="adm-field"><span>{t('set.avisEmail')}</span><input type="email" value={d.avisEmail ?? ''} onChange={(e) => set('avisEmail', e.target.value || undefined)} placeholder={d.email || 'avis@…'} /><small>{t('set.avisHint')}</small></label>
        <label className="adm-field full"><span>{t('set.address')}</span><input value={d.adresse} onChange={(e) => set('adresse', e.target.value)} /></label>
        <label className="adm-field full"><span>{t('set.videoMesures')}</span><input type="url" value={d.videoMesures ?? ''} placeholder="https://…" onChange={(e) => set('videoMesures', e.target.value.trim() || undefined)} /></label>
        {(['facebook', 'instagram', 'tiktok', 'linkedin'] as const).map((r) => (
          <label key={r} className="adm-field">
            <span className="brand-label"><SocialIcon name={r} size={16} /> {r === 'tiktok' ? 'TikTok' : r === 'linkedin' ? 'LinkedIn' : r[0].toUpperCase() + r.slice(1)}</span>
            <input type="url" value={d.reseaux?.[r] ?? ''} placeholder="https://…" onChange={(e) => set('reseaux', { ...d.reseaux, [r]: e.target.value.trim() || undefined })} />
          </label>
        ))}
      </div>

      {/* Livraison et points relais */}
      <div className="adm-form-fields">
        <h3>{t('set.delivery')}</h3>
        <p className="small muted full">{t('set.deliveryHint')}</p>
        {d.livraison.map((z, i) => (
          <fieldset key={i} className={`set-zone full${z.relais ? ' relais' : ''}`}>
            <legend>{z.relais ? <MapPin size={14} /> : <Truck size={14} />} {z.zone || t('set.zoneNew')}</legend>
            <label className="adm-field"><span>{t('set.zoneName')}</span><input value={z.zone} onChange={(e) => setZone(i, { zone: e.target.value })} /></label>
            <label className="adm-field"><span>{t('set.zoneFee')}</span><input type="number" min={0} step={500} value={z.frais} onChange={(e) => setZone(i, { frais: num(e.target.value) })} /></label>
            <label className="adm-field"><span>{t('set.zoneDelay')}</span><input value={z.delai} onChange={(e) => setZone(i, { delai: e.target.value })} placeholder="24 h" /></label>
            <label className="check full"><input type="checkbox" checked={!!z.relais} onChange={(e) => setZone(i, { relais: e.target.checked })} /> {t('set.zoneRelay')}</label>
            {z.relais && (
              <>
                <label className="adm-field full"><span>{t('set.zonePlace')}</span><input value={z.lieu ?? ''} onChange={(e) => setZone(i, { lieu: e.target.value })} placeholder={t('set.zonePlaceHint')} /></label>
                <label className="adm-field"><span>{t('set.zoneHours')}</span><input value={z.horaires ?? ''} onChange={(e) => setZone(i, { horaires: e.target.value })} placeholder="8 h – 20 h" /></label>
              </>
            )}
            <div className="set-zone-actions full">
              <button type="button" className="icon-btn mini" disabled={i === 0} onClick={() => moveZone(i, -1)} aria-label={t('set.up')}><ArrowUp size={14} /></button>
              <button type="button" className="icon-btn mini" disabled={i === d.livraison.length - 1} onClick={() => moveZone(i, 1)} aria-label={t('set.down')}><ArrowDown size={14} /></button>
              <button type="button" className="btn tiny ghost" onClick={() => set('livraison', d.livraison.filter((_, j) => j !== i))}><Trash2 size={13} /> {t('set.remove')}</button>
            </div>
          </fieldset>
        ))}
        <div className="adm-sizes full">
          <button type="button" className="chip" onClick={() => set('livraison', [...d.livraison, { zone: '', frais: 1500, delai: '24 h' }])}><Truck size={13} /> {t('set.addZone')}</button>
          <button type="button" className="chip" onClick={() => set('livraison', [...d.livraison, { zone: '', frais: 500, delai: '24 à 48 h', relais: true, lieu: '' }])}><MapPin size={13} /> {t('set.addRelay')}</button>
        </div>
        <label className="adm-field">
          <span>{t('set.freeFrom')}</span>
          <input type="number" min={0} step={1000} value={d.livraisonGratuiteDes} onChange={(e) => set('livraisonGratuiteDes', num(e.target.value))} />
          <small>{d.livraisonGratuiteDes ? t('set.freeFromHint', { n: price(d.livraisonGratuiteDes) }) : t('set.freeNever')}</small>
        </label>
        <label className="check"><input type="checkbox" checked={!!d.essayageLivraison} onChange={(e) => set('essayageLivraison', e.target.checked)} /> {t('set.tryFirst')}</label>
      </div>

      {/* Paiement */}
      <div className="adm-form-fields">
        <h3>{t('set.payments')}</h3>
        <div className="adm-field full"><span>{t('set.payLocal')}</span>{list('paiements', PAY_SUGGEST)}</div>
        <fieldset className="set-zone full">
          <legend>{t('set.split')}</legend>
          <label className="check full"><input type="checkbox" checked={!!d.paiement3fois?.actif} onChange={(e) => set('paiement3fois', { minimum: 15000, intervalle: 14, ...d.paiement3fois, actif: e.target.checked })} /> {t('set.splitOn')}</label>
          {d.paiement3fois?.actif && (
            <>
              <label className="adm-field"><span>{t('set.splitMin')}</span><input type="number" min={3000} step={1000} value={d.paiement3fois.minimum} onChange={(e) => set('paiement3fois', { ...d.paiement3fois!, minimum: num(e.target.value) })} /></label>
              <label className="adm-field"><span>{t('set.splitGap')}</span><input type="number" min={1} max={60} value={d.paiement3fois.intervalle} onChange={(e) => set('paiement3fois', { ...d.paiement3fois!, intervalle: Math.min(60, Math.max(1, num(e.target.value))) })} /></label>
            </>
          )}
          <p className="small muted full">{t('set.splitHint')}</p>
        </fieldset>
        <div className="adm-field full"><span>{t('set.payAbroad')}</span><small>{t('set.payAbroadHint')}</small>{list('paiementsDiaspora', ABROAD_SUGGEST)}</div>
      </div>

      {/* Retours, codes promo, parrainage */}
      <div className="adm-form-fields">
        <h3>{t('set.rules')}</h3>
        <label className="adm-field full"><span>{t('set.returns')}</span><textarea rows={3} value={d.retours} onChange={(e) => set('retours', e.target.value)} /></label>
        <p className="small muted full">{t('set.codesHint')}</p>
        {d.codesPromo.map((c, i) => (
          <fieldset key={i} className="set-zone full">
            <legend>{c.code || t('set.codeNew')}</legend>
            <label className="adm-field"><span>{t('set.code')}</span><input value={c.code} onChange={(e) => setCode(i, { code: e.target.value.toUpperCase().replace(/\s/g, '') })} /></label>
            <label className="adm-field"><span>{t('set.codeType')}</span>
              <select value={c.type} onChange={(e) => setCode(i, { type: e.target.value as PromoCode['type'] })}>
                <option value="pourcent">{t('set.codePercent')}</option>
                <option value="montant">{t('set.codeAmount')}</option>
              </select>
            </label>
            <label className="adm-field"><span>{c.type === 'pourcent' ? t('set.codeValuePct') : t('set.codeValueAmt')}</span><input type="number" min={0} value={c.valeur} onChange={(e) => setCode(i, { valeur: num(e.target.value) })} /></label>
            <label className="adm-field"><span>{t('set.codeMin')}</span><input type="number" min={0} step={1000} value={c.minimum} onChange={(e) => setCode(i, { minimum: num(e.target.value) })} /></label>
            <label className="adm-field"><span>{t('set.codeEnd')}</span><input type="date" value={c.expire ?? ''} onChange={(e) => setCode(i, { expire: e.target.value || undefined })} /></label>
            <label className="adm-field full"><span>{t('set.codeDesc')}</span><input value={c.description} onChange={(e) => setCode(i, { description: e.target.value })} /></label>
            <div className="set-zone-actions full">
              <button type="button" className="btn tiny ghost" onClick={() => set('codesPromo', d.codesPromo.filter((_, j) => j !== i))}><Trash2 size={13} /> {t('set.remove')}</button>
            </div>
          </fieldset>
        ))}
        <div className="adm-sizes full">
          <button type="button" className="chip" onClick={() => set('codesPromo', [...d.codesPromo, { code: '', type: 'pourcent', valeur: 10, minimum: 0, description: '' }])}><Plus size={12} /> {t('set.addCode')}</button>
        </div>
        {d.parrainage && (
          <>
            <label className="adm-field"><span>{t('set.refGift')}</span><input type="number" min={0} step={500} value={d.parrainage.filleul} onChange={(e) => set('parrainage', { ...d.parrainage!, filleul: num(e.target.value) })} /></label>
            <label className="adm-field"><span>{t('set.refReward')}</span><input type="number" min={0} step={500} value={d.parrainage.parrain} onChange={(e) => set('parrainage', { ...d.parrainage!, parrain: num(e.target.value) })} /></label>
            <label className="adm-field"><span>{t('set.refMin')}</span><input type="number" min={0} step={1000} value={d.parrainage.minimum} onChange={(e) => set('parrainage', { ...d.parrainage!, minimum: num(e.target.value) })} /></label>
          </>
        )}
        {d.fidelite && (
          <>
            <label className="adm-field full"><span><input type="checkbox" checked={d.fidelite.actif} onChange={(e) => set('fidelite', { ...d.fidelite!, actif: e.target.checked })} /> {t('set.fidOn')}</span></label>
            {(['fcfaParPoint', 'valeurPoint', 'minimum', 'plafond', 'delaiJours', 'bonusAvis', 'bonusCarnet'] as const).map((k) => (
              <label key={k} className="adm-field"><span>{t(`set.fid.${k}`)}</span><input type="number" min={0} value={d.fidelite![k]} onChange={(e) => set('fidelite', { ...d.fidelite!, [k]: num(e.target.value) })} /></label>
            ))}
          </>
        )}
      </div>

      {errors.length > 0 && (
        <ul className="error set-errors">{errors.map((e, i) => <li key={i}>{t(e.key as TKey, { n: e.n ?? '' })}</li>)}</ul>
      )}
      <div className="adm-actions set-actions">
        {local && <button className="btn ghost" onClick={undo}><RotateCcw size={16} /> {t('set.undo')}</button>}
        {dirty && <button className="btn ghost" onClick={() => setD(clone(BOUTIQUE))}>{t('adm.cancel')}</button>}
        <button className="btn primary" onClick={save} disabled={!dirty || errors.length > 0}><Save size={16} /> {t('set.save')}</button>
      </div>
    </section>
  );
}
