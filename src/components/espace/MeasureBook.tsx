import { useState } from 'react';
import { Camera, Check, Copy, HelpCircle, MessageCircle, QrCode, Ruler, Save } from 'lucide-react';
import BodyScan from '../dressing-room/BodyScan';
import MeasureGuide, { GUIDE_NUM } from './MeasureGuide';
import NoTape from './NoTape';
import MeasureCode from './MeasureCode';
import { advise, filledCount, loadMeasures, MEASURE_KEYS, saveMeasures, type MeasureKey, type Measures, type MeasureSource } from '../../lib/sizing';
import { useShop } from '../../state/shop';
import { useT, type T, type TKey } from '../../i18n';

const UNIT: Record<MeasureKey, string> = { height: 'cm', weight: 'kg' } as Record<MeasureKey, string>;
const SOURCES: MeasureSource[] = ['moi', 'tailleur', 'vetement', 'camera'];

/** Texte des mesures, prêt à envoyer à un tailleur (WhatsApp) ou à copier. */
export function measuresText(m: Measures, t: T): string {
  const lines = MEASURE_KEYS.filter((k) => m[k]).map((k) => `• ${t(`mb.${k}` as TKey)} : ${m[k]} ${UNIT[k] ?? 'cm'}`);
  if (!lines.length) return '';
  const meta = [
    m.source && t(`mb.src.${m.source}` as TKey) + (m.by ? ` (${m.by})` : ''),
    m.date && new Date(m.date).toLocaleDateString(),
    m.fit && t(`mb.fit.${m.fit}` as TKey),
  ].filter(Boolean);
  return [t('mb.shareTitle'), ...lines, ...(meta.length ? ['', meta.join(' · ')] : [])].join('\n');
}

/**
 * Carnet de mesures : saisi une seule fois, gardé sur l'appareil, réutilisé pour le conseil de taille
 * de chaque article, joint aux commandes et envoyé au tailleur en un message.
 */
export default function MeasureBook() {
  const { t } = useT();
  const { avatar } = useShop();
  const [m, setM] = useState<Measures>(loadMeasures);
  const [active, setActive] = useState<MeasureKey | null>(null);
  const [help, setHelp] = useState<MeasureKey | null>(null);
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [scan, setScan] = useState(false);
  const [noTape, setNoTape] = useState(false);
  const [code, setCode] = useState(false);
  const advice = advise(m, avatar.shape);
  const text = measuresText(m, t);

  const set = (k: MeasureKey, v: string) => {
    const n = parseFloat(v.replace(',', '.'));
    setM((cur) => ({ ...cur, [k]: Number.isFinite(n) && n > 0 ? n : undefined }));
    setSaved(false);
  };
  const save = () => {
    saveMeasures({ ...m, date: m.date ?? new Date().toISOString().slice(0, 10) });
    setM(loadMeasures());
    setSaved(true);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* presse-papiers indisponible */
    }
  };

  const field = (k: MeasureKey) => (
    <div key={k} className={active === k ? 'mb-field on' : 'mb-field'}>
      <label>
        {GUIDE_NUM[k] && <b className="mb-num">{GUIDE_NUM[k]}</b>}
        <span>{t(`mb.${k}` as TKey)}</span>
        <span className="size-input">
          <input
            type="number" inputMode="decimal" min={1} max={250} value={m[k] ?? ''}
            onFocus={() => setActive(k)} onChange={(e) => set(k, e.target.value)}
          />
          <small>{UNIT[k] ?? 'cm'}</small>
        </span>
      </label>
      {k !== 'height' && k !== 'weight' && (
        <button className="icon-btn mini" onClick={() => { setHelp(help === k ? null : k); setActive(k); }} aria-label={t('mb.how')} aria-expanded={help === k}>
          <HelpCircle size={15} />
        </button>
      )}
      {help === k && <p className="mb-help">{t(`mb.how.${k}` as TKey)}</p>}
    </div>
  );

  return (
    <div className="measure-book">
      <div className="mb-grid">
        <div>
          <p className="muted small">{t('mb.intro')}</p>
          <p className="mb-status">
            <Ruler size={15} /> {t('mb.count', { n: filledCount(m), total: MEASURE_KEYS.length - 2 })}
            {m.source === 'tailleur' && <span className="mb-pro"><Check size={13} /> {t('mb.pro')}</span>}
          </p>

          <h4>{t('mb.groupSize')}</h4>
          <div className="mb-fields">{MEASURE_KEYS.slice(0, 5).map(field)}</div>
          {advice && (
            <p className="small mb-advice">{t('mb.advice', { top: advice.top, bottom: advice.bottom })}{advice.estimated ? ` — ${t('size.note.estimated')}` : ''}</p>
          )}

          <h4>{t('mb.groupTailor')}</h4>
          <div className="mb-fields">{MEASURE_KEYS.slice(5).map(field)}</div>

          <div className="mb-meta">
            <label>
              <span>{t('mb.source')}</span>
              <select value={m.source ?? ''} onChange={(e) => setM({ ...m, source: (e.target.value || undefined) as MeasureSource | undefined })}>
                <option value="">—</option>
                {SOURCES.map((s) => <option key={s} value={s}>{t(`mb.src.${s}` as TKey)}</option>)}
              </select>
            </label>
            {m.source === 'tailleur' && (
              <label>
                <span>{t('mb.by')}</span>
                <input value={m.by ?? ''} onChange={(e) => setM({ ...m, by: e.target.value || undefined })} placeholder={t('mb.byHint')} />
              </label>
            )}
            <label>
              <span>{t('mb.date')}</span>
              <input type="date" value={m.date ?? ''} onChange={(e) => setM({ ...m, date: e.target.value || undefined })} />
            </label>
            <label>
              <span>{t('mb.fit')}</span>
              <select value={m.fit ?? ''} onChange={(e) => setM({ ...m, fit: (e.target.value || undefined) as Measures['fit'] })}>
                <option value="">—</option>
                <option value="pres">{t('mb.fit.pres')}</option>
                <option value="aisance">{t('mb.fit.aisance')}</option>
              </select>
            </label>
          </div>
        </div>
        <aside className="mb-aside">
          <MeasureGuide active={active} />
          <p className="muted small">{t('mb.tip')}</p>
        </aside>
      </div>

      <div className="mb-actions">
        <button className="btn primary" onClick={save}>{saved ? <Check size={16} /> : <Save size={16} />} {saved ? t('mb.saved') : t('mb.save')}</button>
        <button className="btn" onClick={() => setNoTape((x) => !x)} aria-expanded={noTape}>{t('mb.noTape')}</button>
        <button className="btn" onClick={() => { setScan(true); setM((c) => ({ ...c, source: c.source ?? 'camera' })); }} disabled={!m.height} title={m.height ? '' : t('scan.needHeight')}>
          <Camera size={15} /> {t('scan.open')}
        </button>
        {text && (
          <>
            <a className="btn ghost" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" onClick={save}>
              <MessageCircle size={15} /> {t('mb.send')}
            </a>
            <button className="btn" onClick={() => { if (!code) save(); setCode((c) => !c); }} aria-expanded={code}><QrCode size={15} /> {t('mc.open')}</button>
            <button className="btn ghost" onClick={copy}>{copied ? <Check size={15} /> : <Copy size={15} />} {copied ? t('order.copied') : t('mb.copy')}</button>
          </>
        )}
      </div>
      {code && text && <MeasureCode m={m} />}
      {noTape && <NoTape onUse={(k, v) => { setM((c) => ({ ...c, [k]: v, source: c.source ?? 'vetement' })); setActive(k); setSaved(false); }} />}
      <p className="fineprint">{t('size.private')} {t('mb.later')}</p>
      {scan && m.height && (
        <BodyScan gender={avatar.shape} height={m.height} onClose={() => setScan(false)} onResult={(r) => setM((cur) => ({ ...cur, ...r }))} />
      )}
    </div>
  );
}
