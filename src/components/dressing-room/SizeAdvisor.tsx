import { useState } from 'react';
import { Ruler, X } from 'lucide-react';
import { advise, loadMeasures, saveMeasures, type Advice, type Measures } from '../../lib/sizing';

const FIELDS: { key: keyof Measures; label: string; unit: string; min: number; max: number }[] = [
  { key: 'height', label: 'Taille', unit: 'cm', min: 130, max: 215 },
  { key: 'weight', label: 'Poids', unit: 'kg', min: 35, max: 180 },
  { key: 'chest', label: 'Tour de poitrine', unit: 'cm', min: 60, max: 160 },
  { key: 'waist', label: 'Tour de taille', unit: 'cm', min: 50, max: 160 },
  { key: 'hips', label: 'Tour de hanches', unit: 'cm', min: 60, max: 170 },
];

/** Conseiller de taille : mensurations → taille de haut et de bas recommandées. */
export default function SizeAdvisor({ gender, onClose, onAdvice }: {
  gender: 'female' | 'male';
  onClose: () => void;
  onAdvice: (a: Advice | null) => void;
}) {
  const [m, setM] = useState<Measures>(loadMeasures);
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
    <div className="modal" role="dialog" aria-label="Ma taille">
      <div className="modal-card size-advisor">
        <button className="icon-btn close" onClick={onClose} aria-label="Fermer">
          <X size={20} />
        </button>
        <h3><Ruler size={18} /> Trouver ma taille</h3>
        <p className="muted small">Taille et poids suffisent pour une estimation ; ajoutez vos tours pour plus de précision.</p>
        <div className="size-fields">
          {FIELDS.map((f) => (
            <label key={f.key}>
              <span>{f.label}</span>
              <span className="size-input">
                <input type="number" inputMode="decimal" min={f.min} max={f.max} value={m[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)} />
                <small>{f.unit}</small>
              </span>
            </label>
          ))}
        </div>
        {result ? (
          <div className="size-result">
            <div><span>Haut</span><strong>{result.top}</strong></div>
            <div><span>Bas</span><strong>{result.bottom}</strong></div>
            <p className="muted small">{result.note}</p>
          </div>
        ) : (
          <p className="muted small">Renseignez au moins votre taille et votre poids.</p>
        )}
        <button className="btn primary wide" onClick={confirm} disabled={!result}>
          Utiliser ce conseil
        </button>
        <p className="fineprint">Vos mesures restent sur cet appareil.</p>
      </div>
    </div>
  );
}
