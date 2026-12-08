import Hint from '../ui/Hint';
import { confetti, sfx } from '../../lib/fx';
import { useState } from 'react';
import { Check, Download, LocateFixed, Save } from 'lucide-react';
import { useT, type TKey } from '../../i18n';
import { loadJson, saveJson, waLink } from '../../lib/lien';
import { BOUTIQUE, whatsappNumber } from '../../data/boutique';
import { WhatsAppIcon } from '../ui/Brand'

const KEY = 'ov-inscription-atelier';
const SPECIALITES = ['robes', 'costumes', 'traditionnel', 'enfants', 'retouches', 'broderie', 'mariage', 'uniformes'] as const;
const SERVICES = ['surmesure', 'retouches', 'mesures', 'domicile'] as const;
const JOURS = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'] as const;

interface Inscription {
  nom: string; tel: string; whatsapp: string;
  atelier: string; ville: string; quartier: string; repere: string;
  lat?: number; lng?: number;
  lieu: 'local' | 'domicile' | 'ambulant'; rayon?: number;
  jours: string[]; heures: string;
  specialites: string[]; services: string[]; prixMesures?: number;
  prix: string;
  capacite?: number; delai?: number; acompte: number; retrait: number;
  equipe: string;
  reversement: string;
  rccm: string; nif: string;
  conditions: boolean;
}
const EMPTY: Inscription = {
  nom: '', tel: '', whatsapp: '', atelier: '', ville: '', quartier: '', repere: '', lieu: 'local', jours: ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam'],
  heures: '8 h – 18 h', specialites: [], services: ['surmesure'], prix: '', acompte: 50, retrait: 30, equipe: '', reversement: '', rccm: '', nif: '', conditions: false,
};

/**
 * « Devenir atelier partenaire » : l'inscription complète prévue (15 étapes regroupées en 6 blocs),
 * gardée en brouillon sur ce téléphone puis envoyée à la plateforme par WhatsApp.
 * Les photos (pièce d'identité, façade, réalisations) sont envoyées à part, jamais stockées ici.
 */
export default function Partenaire() {
  const { t } = useT();
  const [f, setF] = useState<Inscription>(() => ({ ...EMPTY, ...loadJson<Partial<Inscription>>(KEY, {}) }));
  const [saved, setSaved] = useState(false);
  const [geo, setGeo] = useState('');
  const set = (p: Partial<Inscription>) => { setF({ ...f, ...p }); setSaved(false); };
  const toggle = (k: 'jours' | 'specialites' | 'services', v: string) => set({ [k]: f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v] });
  const save = () => { saveJson(KEY, f); setSaved(true); };
  const locate = () => {
    if (!navigator.geolocation) return setGeo(t('pa.geoNo'));
    setGeo(t('pa.geoWait'));
    navigator.geolocation.getCurrentPosition(
      (p) => { set({ lat: +p.coords.latitude.toFixed(5), lng: +p.coords.longitude.toFixed(5) }); setGeo(t('pa.geoOk')); },
      () => setGeo(t('pa.geoNo')),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };
  const required = [f.nom, f.tel, f.atelier, f.ville, f.quartier, f.reversement].every((x) => x.trim()) && f.specialites.length > 0 && f.conditions;
  const summary = [
    t('pa.msgHead'),
    `${t('pa.f.nom')} : ${f.nom} · ${f.tel}${f.whatsapp ? ` (WhatsApp ${f.whatsapp})` : ''}`,
    `${t('pa.f.atelier')} : ${f.atelier}`,
    `${t('pa.f.lieu')} : ${t(`pa.lieu.${f.lieu}` as TKey)}${f.lieu === 'ambulant' && f.rayon ? ` (${f.rayon} km)` : ''}`,
    `${t('pa.f.adresse')} : ${f.ville}, ${f.quartier}${f.repere ? ` — ${f.repere}` : ''}`,
    ...(f.lat ? [`${t('pa.f.point')} : https://maps.google.com/?q=${f.lat},${f.lng}`] : []),
    `${t('pa.f.horaires')} : ${f.jours.map((j) => t(`pa.j.${j}` as TKey)).join(', ')} · ${f.heures}`,
    `${t('pa.f.specialites')} : ${f.specialites.map((s) => t(`pa.s.${s}` as TKey)).join(', ')}`,
    `${t('pa.f.services')} : ${f.services.map((s) => t(`pa.sv.${s}` as TKey)).join(', ')}${f.prixMesures ? ` · ${t('pa.f.prixMesures')} ${f.prixMesures} FCFA` : ''}`,
    ...(f.prix ? [`${t('pa.f.prix')} : ${f.prix}`] : []),
    `${t('pa.f.capacite')} : ${f.capacite ?? '—'} · ${t('pa.f.delai')} : ${f.delai ?? '—'} j · ${t('pa.f.acompte')} : ${f.acompte} % · ${t('pa.f.retrait')} : ${f.retrait} j`,
    ...(f.equipe ? [`${t('pa.f.equipe')} : ${f.equipe}`] : []),
    `${t('pa.f.reversement')} : ${f.reversement}`,
    ...(f.rccm || f.nif ? [`RCCM : ${f.rccm || '—'} · NIF : ${f.nif || '—'}`] : []),
    '',
    t('pa.msgPhotos'),
  ].join('\n');
  const exportJson = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(f, null, 2)], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: 'inscription-atelier.json' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const field = (k: keyof Inscription, type = 'text', ph = '') => (
    <label>
      <span>{t(`pa.f.${k}` as TKey)}</span>
      <input type={type} inputMode={type === 'tel' ? 'tel' : type === 'number' ? 'numeric' : undefined} value={(f[k] as string | number | undefined) ?? ''} placeholder={ph}
        onChange={(e) => set({ [k]: type === 'number' ? (e.target.value ? +e.target.value : undefined) : e.target.value } as Partial<Inscription>)} />
    </label>
  );

  return (
    <section className="partenaire">
      <div className="hero">
        <p className="eyebrow">{t('pa.eyebrow')}</p>
        <h1>{t('pa.title')} <Hint>{t('pa.intro')}</Hint></h1>
      </div>

      <article className="panel glass">
        <h2>1. {t('pa.b1')} <Hint>{t('pa.idNote')}</Hint></h2>
        <div className="nt-row">{field('nom')}{field('tel', 'tel')}{field('whatsapp', 'tel')}</div>
      </article>

      <article className="panel glass">
        <h2>2. {t('pa.b2')} <Hint>{t('pa.moveNote')}</Hint></h2>
        <div className="nt-row">{field('atelier')}{field('ville')}{field('quartier')}{field('repere', 'text', t('pa.repereHint'))}</div>
        <div className="mb-actions">
          <button className="btn small" onClick={locate}><LocateFixed size={14} /> {t('pa.geo')}</button>
          {f.lat && <a className="btn small ghost" href={`https://www.openstreetmap.org/?mlat=${f.lat}&mlon=${f.lng}#map=18/${f.lat}/${f.lng}`} target="_blank" rel="noopener noreferrer">{f.lat}, {f.lng}</a>}
        </div>
        {geo && <p className="muted small">{geo}</p>}
        <div className="chips">
          {(['local', 'domicile', 'ambulant'] as const).map((l) => (
            <button key={l} className={f.lieu === l ? 'chip active' : 'chip'} onClick={() => set({ lieu: l })}>{t(`pa.lieu.${l}` as TKey)}</button>
          ))}
        </div>
        {f.lieu === 'domicile' && <p className="muted small">{t('pa.homeNote')}</p>}
        {f.lieu === 'ambulant' && <div className="nt-row">{field('rayon', 'number')}</div>}
      </article>

      <article className="panel glass">
        <h2>3. {t('pa.b3')}</h2>
        <div className="chips">
          {JOURS.map((j) => <button key={j} className={f.jours.includes(j) ? 'chip active' : 'chip'} onClick={() => toggle('jours', j)}>{t(`pa.j.${j}` as TKey)}</button>)}
        </div>
        <div className="nt-row">{field('heures')}</div>
      </article>

      <article className="panel glass">
        <h2>4. {t('pa.b4')}</h2>
        <p className="small">{t('pa.f.specialites')}</p>
        <div className="chips">
          {SPECIALITES.map((s) => <button key={s} className={f.specialites.includes(s) ? 'chip active' : 'chip'} onClick={() => toggle('specialites', s)}>{t(`pa.s.${s}` as TKey)}</button>)}
        </div>
        <p className="small">{t('pa.f.services')}</p>
        <div className="chips">
          {SERVICES.map((s) => <button key={s} className={f.services.includes(s) ? 'chip active' : 'chip'} onClick={() => toggle('services', s)}>{t(`pa.sv.${s}` as TKey)}</button>)}
        </div>
        <div className="nt-row">
          {f.services.includes('mesures') && field('prixMesures', 'number', '1000')}
          {field('prix', 'text', t('pa.prixHint'))}
        </div>
      </article>

      <article className="panel glass">
        <h2>5. {t('pa.b5')}</h2>
        <div className="nt-row">
          {field('capacite', 'number', '5')}
          {field('delai', 'number', '10')}
          <label><span>{t('pa.f.acompte')}</span>
            <select value={f.acompte} onChange={(e) => set({ acompte: +e.target.value })}>{[30, 50, 70, 100].map((p) => <option key={p} value={p}>{p} %</option>)}</select>
          </label>
          <label><span>{t('pa.f.retrait')}</span>
            <select value={f.retrait} onChange={(e) => set({ retrait: +e.target.value })}>{[15, 30, 60].map((p) => <option key={p} value={p}>{p} j</option>)}</select>
          </label>
          {field('equipe', 'text', t('pa.equipeHint'))}
        </div>
      </article>

      <article className="panel glass">
        <h2>6. {t('pa.b6')} <Hint>{t('pa.legalNote')} {t('pa.portfolio')}</Hint></h2>
        <div className="nt-row">{field('reversement', 'tel', '+241 …')}{field('rccm')}{field('nif')}</div>
        <label className="check"><input type="checkbox" checked={f.conditions} onChange={(e) => set({ conditions: e.target.checked })} /> {t('pa.conditions')} <a href="#infos">{t('pa.conditionsLink')}</a></label>
      </article>

      <div className="mb-actions">
        <button className="btn" onClick={save}>{saved ? <Check size={15} /> : <Save size={15} />} {saved ? t('mb.saved') : t('pa.draft')}</button>
        {whatsappNumber && (
          <a className={required ? 'btn primary' : 'btn primary disabled'} aria-disabled={!required} href={required ? waLink(whatsappNumber, summary) : undefined} target="_blank" rel="noopener noreferrer" onClick={() => { save(); if (required) { confetti(0.8); sfx('success'); } }}>
            <WhatsAppIcon size={15} /> {t('pa.send', { shop: BOUTIQUE.nom })}
          </a>
        )}
        <button className="btn ghost" onClick={exportJson}><Download size={15} /> {t('esp.export')}</button>
      </div>
      {!required && <p className="muted small">{t('pa.required')}</p>}
      {!whatsappNumber && <p className="muted small">{t('pa.noWhatsapp')}</p>}
      <p className="fineprint-row">{t('ux.more')} <Hint>{t('pa.privacy')}</Hint></p>
    </section>
  );
}
