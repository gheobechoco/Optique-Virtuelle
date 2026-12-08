import { useState } from 'react';
import { Camera, Ruler, X } from 'lucide-react';
import { lazy, Suspense } from 'react';
const BodyScan = lazy(() => import('./BodyScan'));
import { advise, loadMeasures, saveMeasures, type Advice, type Measures } from '../../lib/sizing';
import { useT, type TKey } from '../../i18n';

const FIELDS: { key: keyof Measures; label: TKey; unit: string; min: number; max: number }[] = [
  { key: 'height', label: 'size.height', unit: 'cm', min: 130, max: 215 },
  { key: 'weight', label: 'size.weight', unit: 'kg', min: 35, max: 180 },
  { key: 'chest', label: 'size.chest', unit: 'cm', min: 60, max: 160 },
  { key: 'waist', label: 'size.waist', unit: 'cm', min: 50, max: 160 },
  { key: 'hips', label: 'size.hips', unit: 'cm', min: 60, max: 170 },
];

/** Conseiller de taille : mensurations → taille de haut et de bas recommandées. */
export default function SizeAdvisor({ gender, onClose, onAdvice }: {
  gender: 'female' | 'male';
  onClose: () => void;
  onAdvice: (a: Advice | null) => void;
}) {
  const { t } = useT();
  const [m, setM] = useState<Measures>(loadMeasures);
  const [scan, setScan] = useState(false);
  const result = advise(m, gender);

  const set = (k: keyof Measures, v: string) => {
    const n = parseFloat(v.replace(',', '.'));
    setM((cur) => ({ ...cur, [k]: Number.isFinite(n) ? n : undefined }));
  };

  const confirm = () => {
    saveMeasures(m);
    onAdvice(result);
    onClose();
  };

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={t('size.title')}>
      <div className="modal-card size-advisor">
        <button className="icon-btn close" onClick={onClose} aria-label={t('common.close')} data-close>
          <X size={20} />
        </button>
        <h3><Ruler size={18} /> {t('size.title')}</h3>
        <p className="muted small">{t('size.intro')}</p>
        <div className="size-fields">
          {FIELDS.map((f) => (
            <label key={f.key}>
              <span>{t(f.label)}</span>
              <span className="size-input">
                <input type="number" inputMode="decimal" min={f.min} max={f.max} value={m[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)} />
                <small>{f.unit}</small>
              </span>
            </label>
          ))}
        </div>
        <button className="btn small" onClick={() => setScan(true)} disabled={!m.height} title={m.height ? '' : t('scan.needHeight')}>
          <Camera size={15} /> {t('scan.open')}
        </button>
        {!m.height && <p className="muted small">{t('scan.needHeight')}</p>}
        {result ? (
          <div className="size-result">
            <div><span>{t('size.top')}</span><strong>{result.top}</strong></div>
            <div><span>{t('size.bottom')}</span><strong>{result.bottom}</strong></div>
            <p className="muted small">{t(result.note)}</p>
          </div>
        ) : (
          <p className="muted small">{t('size.need')}</p>
        )}
        <button className="btn primary wide" onClick={confirm} disabled={!result}>
          {t('size.use')}
        </button>
        <p className="fineprint">{t('size.private')}</p>
      </div>
      {scan && m.height && (
        <Suspense fallback={null}><BodyScan gender={gender} height={m.height} onClose={() => setScan(false)} onResult={(r) => setM((cur) => ({ ...cur, ...r }))} /></Suspense>
      )}
    </div>
  );
}
