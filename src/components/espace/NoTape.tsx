import Hint from '../ui/Hint';
import { useState } from 'react';
import { MapPin, Scissors, Shirt, Spline } from 'lucide-react';
import type { MeasureKey } from '../../lib/sizing';
import { BOUTIQUE, whatsappNumber } from '../../data/boutique';
import { useT, type TKey } from '../../i18n';
import { WhatsAppIcon } from '../ui/Brand'

const A4 = 29.7; // longueur d'une feuille A4, en cm
const ROUNDS: MeasureKey[] = ['chest', 'waist', 'hips', 'neck', 'armRound'];
const FRACTIONS = [0, 0.25, 0.5, 0.75];
const GARMENT: { id: 'haut' | 'ceinture' | 'bassin'; key: MeasureKey }[] = [
  { id: 'haut', key: 'chest' },
  { id: 'ceinture', key: 'waist' },
  { id: 'bassin', key: 'hips' },
];

/**
 * « Je n'ai pas de mètre ruban » : trois solutions de remplacement.
 * 1. Une ficelle et une feuille A4 (29,7 cm) ; 2. un vêtement qui va bien, mesuré à plat ;
 * 3. se faire mesurer en boutique (la carte des ateliers proches viendra avec la base en ligne).
 */
export default function NoTape({ onUse }: { onUse: (k: MeasureKey, cm: number) => void }) {
  const { t } = useT();
  const [sheets, setSheets] = useState(3);
  const [frac, setFrac] = useState(0);
  const [target, setTarget] = useState<MeasureKey>('chest');
  const [garment, setGarment] = useState(GARMENT[0]);
  const [flat, setFlat] = useState('');
  const fromString = Math.round((sheets + frac) * A4);
  const flatCm = parseFloat(flat.replace(',', '.'));

  return (
    <div className="no-tape">
      <article>
        <h4><Spline size={16} /> {t('nt.string')}</h4>
        <p className="small muted">{t('nt.stringHow')}</p>
        <div className="nt-row">
          <label>
            <span>{t('nt.sheets')}</span>
            <input type="number" min={0} max={8} value={sheets} onChange={(e) => setSheets(Math.max(0, +e.target.value || 0))} />
          </label>
          <label>
            <span>{t('nt.rest')}</span>
            <select value={frac} onChange={(e) => setFrac(+e.target.value)}>
              {FRACTIONS.map((f) => <option key={f} value={f}>{t(`nt.frac.${f * 4}` as TKey)}</option>)}
            </select>
          </label>
          <label>
            <span>{t('nt.for')}</span>
            <select value={target} onChange={(e) => setTarget(e.target.value as MeasureKey)}>
              {ROUNDS.map((k) => <option key={k} value={k}>{t(`mb.${k}` as TKey)}</option>)}
            </select>
          </label>
        </div>
        <p className="nt-result">≈ <strong>{fromString} cm</strong> <button className="btn tiny" onClick={() => onUse(target, fromString)}>{t('nt.use')}</button></p>
      </article>

      <article>
        <h4><Shirt size={16} /> {t('nt.garment')}</h4>
        <p className="small muted">{t('nt.garmentHow')}</p>
        <div className="nt-row">
          <label>
            <span>{t('nt.where')}</span>
            <select value={garment.id} onChange={(e) => setGarment(GARMENT.find((g) => g.id === e.target.value)!)}>
              {GARMENT.map((g) => <option key={g.id} value={g.id}>{t(`nt.g.${g.id}` as TKey)}</option>)}
            </select>
          </label>
          <label>
            <span>{t('nt.flat')}</span>
            <span className="size-input"><input type="number" inputMode="decimal" value={flat} onChange={(e) => setFlat(e.target.value)} /><small>cm</small></span>
          </label>
        </div>
        {flatCm > 0 && (
          <p className="nt-result">{t(`mb.${garment.key}` as TKey)} ≈ <strong>{Math.round(flatCm * 2)} cm</strong> <button className="btn tiny" onClick={() => onUse(garment.key, Math.round(flatCm * 2))}>{t('nt.use')}</button></p>
        )}
        <p className="fineprint-row">{t('ux.more')} <Hint>{t('nt.garmentNote')}</Hint></p>
      </article>

      <article>
        <h4><Scissors size={16} /> {t('nt.pro')} <Hint>{t('nt.proHow')}</Hint></h4>
        {whatsappNumber && (
          <a className="btn small" href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(t('nt.proMsg', { shop: BOUTIQUE.nom }))}`} target="_blank" rel="noopener noreferrer">
            <WhatsAppIcon size={14} /> {t('nt.proBtn', { shop: BOUTIQUE.nom })}
          </a>
        )}
        <p className="fineprint"><MapPin size={12} /> {t('nt.mapSoon')}</p>
      </article>
    </div>
  );
}
