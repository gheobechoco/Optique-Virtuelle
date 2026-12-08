import { useEffect, useMemo, useState } from 'react';
import { Camera, Check, ImagePlus, Scissors, Send, X } from 'lucide-react';
import Hint from '../ui/Hint';
import { measuresText } from '../../lib/mesuresTexte';
import { useT } from '../../i18n';
import { BOUTIQUE, whatsappNumber } from '../../data/boutique';
import { codeLink, hasMeasures } from '../../lib/codeMesures';
import { decodeData, loadJson, saveJson, waLink } from '../../lib/lien';
import { loadMeasures } from '../../lib/sizing';
import { OCCASIONS, type Occasion } from '../../lib/style';
import { sfx } from '../../lib/fx';
import { WhatsAppIcon } from '../ui/Brand'

/** Atelier destinataire, porté par le lien (affiche QR de l'atelier) : « #fais/<données> ». */
export interface AtelierCible { k: 'at'; nom: string; tel: string }
type Tissu = 'mien' | 'atelier' | 'conseil';
const ME = 'ov-fais-moi';

/**
 * « Fais-moi la même » : la cliente a vu une tenue (Instagram, mariage…) et veut la même.
 * Elle joint la photo, l'occasion, la date, le tissu et ses mesures ; tout part en un message WhatsApp
 * vers l'atelier (lien de son affiche) ou la boutique. L'atelier répond par un bon de commande.
 */
export default function FaisMoi({ data }: { data: string }) {
  const { t } = useT();
  const cible = useMemo(() => {
    const d = data ? decodeData<AtelierCible>(data) : null;
    return d && d.k === 'at' && d.tel ? d : whatsappNumber ? { k: 'at' as const, nom: BOUTIQUE.nom, tel: whatsappNumber } : null;
  }, [data]);
  const saved = loadJson<{ nom: string }>(ME, { nom: '' });
  const [nom, setNom] = useState(saved.nom);
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [occasion, setOccasion] = useState<Occasion | ''>('');
  const [date, setDate] = useState('');
  const [tissu, setTissu] = useState<Tissu>('mien');
  const [budget, setBudget] = useState('');
  const [details, setDetails] = useState('');
  const measures = loadMeasures();
  const canMeasures = hasMeasures(measures);
  const [withMes, setWithMes] = useState(canMeasures);
  const [sent, setSent] = useState(false);
  const shareFiles = !!photo && typeof navigator.canShare === 'function' && navigator.canShare({ files: [photo] });

  // Arrivée depuis la cabine (« Mon tissu » → « Faire coudre ce modèle ») : aperçu 3D et description pré-remplis
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('ov-fais-prefill');
      if (!raw) return;
      sessionStorage.removeItem('ov-fais-prefill');
      const { img, details: d } = JSON.parse(raw) as { img: string; details: string };
      fetch(img).then((r) => r.blob()).then((b) => setPhoto(new File([b], 'mon-modele.jpg', { type: 'image/jpeg' })));
      setDetails(d);
      setTissu('mien');
    } catch { /* rien à pré-remplir */ }
  }, []);

  useEffect(() => {
    if (!photo) return setPreview('');
    const u = URL.createObjectURL(photo);
    setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [photo]);

  const build = (photoJointe: boolean) => [
    t('fm.msgHello', { shop: cible?.nom ?? '' }),
    t('fm.msgWant'),
    '',
    ...(occasion ? [`• ${t('fm.occasion')} : ${t(`occ.${occasion}`)}`] : []),
    ...(date ? [`• ${t('fm.msgDate', { date: new Date(date).toLocaleDateString() })}`] : []),
    `• ${t('fm.fabric')} : ${t(`fm.t.${tissu}`)}`,
    ...(budget ? [`• ${t('fm.budget')} : ${budget} FCFA`] : []),
    ...(details.trim() ? [`• ${t('fm.details')} : ${details.trim()}`] : []),
    ...(withMes && canMeasures ? ['', measuresText(measures, t), `👉 ${codeLink(measures, nom)}`] : []),
    '',
    photoJointe ? t('fm.msgPhoto') : t('fm.msgPhotoNext'),
    t('fm.msgSign', { name: nom || '—' }),
  ].join('\n');

  const done = () => {
    saveJson(ME, { nom });
    setSent(true);
    sfx('success');
  };
  // Partage natif : la photo et le texte partent ensemble (la cliente choisit l'atelier dans WhatsApp)
  const shareWithPhoto = async () => {
    if (!photo) return;
    try {
      await navigator.share({ files: [photo], text: build(true) });
      done();
    } catch {
      /* partage annulé */
    }
  };

  if (!cible) {
    return (
      <section className="fais-moi">
        <div className="hero"><h1>{t('fm.title')}</h1><p className="muted">{t('fm.noTarget')}</p></div>
      </section>
    );
  }

  return (
    <section className="fais-moi">
      <div className="hero">
        <p className="eyebrow"><Scissors size={14} /> {cible.nom}</p>
        <h1>{t('fm.title')} <Hint>{t('fm.hint')}</Hint></h1>
        <p className="muted">{t('fm.lead')}</p>
      </div>

      <article className="panel glass fm-form">
        <div className="fm-photo">
          {preview ? (
            <figure>
              <img loading="lazy" decoding="async" src={preview} alt={t('fm.photo')} />
              <button className="icon-btn mini" onClick={() => setPhoto(null)} aria-label={t('fm.removePhoto')}><X size={14} /></button>
            </figure>
          ) : (
            <label className="fm-drop">
              <ImagePlus size={28} />
              <strong>{t('fm.addPhoto')}</strong>
              <small className="muted">{t('fm.addPhotoHint')}</small>
              <input type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
            </label>
          )}
        </div>

        <div className="fm-fields">
          <label><span>{t('order.name')}</span><input value={nom} onChange={(e) => setNom(e.target.value)} autoComplete="given-name" /></label>
          <div className="nt-row">
            <label><span>{t('fm.occasion')}</span>
              <select value={occasion} onChange={(e) => setOccasion(e.target.value as Occasion | '')}>
                <option value="">—</option>
                {OCCASIONS.filter((o) => o !== 'sport').map((o) => <option key={o} value={o}>{t(`occ.${o}`)}</option>)}
              </select>
            </label>
            <label><span>{t('fm.date')}</span><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
          </div>
          <fieldset className="fm-tissu">
            <legend>{t('fm.fabric')}</legend>
            {(['mien', 'atelier', 'conseil'] as const).map((x) => (
              <label key={x} className={tissu === x ? 'chip active' : 'chip'}>
                <input type="radio" name="tissu" checked={tissu === x} onChange={() => setTissu(x)} /> {t(`fm.t.${x}`)}
              </label>
            ))}
          </fieldset>
          <label><span>{t('fm.budget')} <small className="muted">({t('order.optional')})</small></span>
            <input type="number" inputMode="numeric" min={0} step={1000} value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="35000" />
          </label>
          <label><span>{t('fm.details')} <small className="muted">({t('order.optional')})</small></span>
            <textarea rows={3} value={details} onChange={(e) => setDetails(e.target.value)} placeholder={t('fm.detailsPh')} />
          </label>
          {canMeasures ? (
            <label className="check"><input type="checkbox" checked={withMes} onChange={(e) => setWithMes(e.target.checked)} /> {t('fm.withMeasures')}</label>
          ) : (
            <p className="muted small">{t('fm.noMeasures')} <a href="#espace">{t('fm.noMeasuresLink')}</a></p>
          )}
        </div>

        <div className="mb-actions fm-send">
          {shareFiles && (
            <button className="btn primary" onClick={shareWithPhoto} disabled={!nom.trim()}><Send size={15} /> {t('fm.sendPhoto')}</button>
          )}
          <a className={shareFiles ? 'btn ghost' : 'btn primary'} href={nom.trim() ? waLink(cible.tel, build(false)) : undefined} aria-disabled={!nom.trim()}
            target="_blank" rel="noopener noreferrer" onClick={(e) => (nom.trim() ? done() : e.preventDefault())}>
            <WhatsAppIcon size={15} /> {t('fm.sendText')}
          </a>
        </div>
        {!nom.trim() && <p className="muted small">{t('fm.needName')}</p>}
        {photo && !shareFiles && <p className="fm-tip"><Camera size={14} /> {t('fm.attachTip')}</p>}
        {sent && <p className="at-notice"><Check size={14} /> {t('fm.sent', { shop: cible.nom })}</p>}
      </article>
    </section>
  );
}
