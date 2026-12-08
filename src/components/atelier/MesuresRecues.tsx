import { useState } from 'react';
import { AlertTriangle, Check, Copy, Download, Ruler, Scissors } from 'lucide-react';
import Hint from '../ui/Hint';
import { measuresText } from '../../lib/mesuresTexte';
import { useT, type TKey } from '../../i18n';
import { isOld, readCode } from '../../lib/codeMesures';
import { MEASURE_KEYS, saveMeasures } from '../../lib/sizing';
import { putPrefill } from '../../lib/surmesure';

/**
 * Page ouverte en scannant le QR « Mon code mesures » : le tailleur voit toutes les mesures,
 * peut créer un bon déjà rempli ; la cliente peut les enregistrer dans son carnet sur un nouveau téléphone.
 */
export default function MesuresRecues({ data }: { data: string }) {
  const { t } = useT();
  const d = readCode(data);
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!d) {
    return (
      <section className="suivi">
        <div className="hero"><h1>{t('mr.invalid')}</h1><p className="muted">{t('mr.invalidText')}</p></div>
      </section>
    );
  }
  const { m } = d;
  const name = d.n ?? '';
  const unit = (k: string) => (k === 'weight' ? 'kg' : 'cm');
  const meta = [
    m.source && t(`mb.src.${m.source}` as TKey) + (m.by ? ` (${m.by})` : ''),
    m.date && t('mr.taken', { date: new Date(m.date).toLocaleDateString() }),
    m.fit && t(`mb.fit.${m.fit}` as TKey),
  ].filter(Boolean);

  const newOrder = () => {
    putPrefill({ nom: name, mes: Object.fromEntries(MEASURE_KEYS.filter((k) => m[k]).map((k) => [k, m[k]])) });
    location.hash = 'atelier';
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText((name ? `${name}\n` : '') + measuresText(m, t));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* presse-papiers indisponible */
    }
  };

  return (
    <section className="suivi mesures-recues">
      <div className="hero">
        <p className="eyebrow"><Ruler size={14} /> {t('mr.eyebrow')}</p>
        <h1>{name ? t('mr.title', { name }) : t('mr.titleAnon')}</h1>
        {meta.length > 0 && <p className="muted">{meta.join(' · ')}</p>}
      </div>
      <article className="panel glass">
        {isOld(m.date) && <p className="mr-old"><AlertTriangle size={15} /> {t('mr.old')}</p>}
        <dl className="mr-grid">
          {MEASURE_KEYS.filter((k) => m[k]).map((k) => (
            <div key={k}>
              <dt>{t(`mb.${k}` as TKey)}</dt>
              <dd>{m[k]} <small>{unit(k)}</small></dd>
            </div>
          ))}
        </dl>
        <div className="mb-actions">
          <button className="btn primary" onClick={newOrder}><Scissors size={15} /> {t('mr.newOrder')}</button>
          <button className="btn ghost" onClick={copy}>{copied ? <Check size={15} /> : <Copy size={15} />} {copied ? t('order.copied') : t('mr.copy')}</button>
          <Hint>{t('mr.newOrderHint')}</Hint>
        </div>
        <p className="mr-mine">
          <button className="btn small ghost" disabled={saved} onClick={() => { saveMeasures(m); setSaved(true); }}>
            {saved ? <Check size={14} /> : <Download size={14} />} {saved ? t('mr.saved') : t('mr.save')}
          </button>
          <small className="muted">{t('mr.saveHint')}</small>
        </p>
      </article>
    </section>
  );
}
