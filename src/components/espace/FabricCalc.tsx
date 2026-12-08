import Hint from '../ui/Hint';
import { useState } from 'react';
import { Calculator} from 'lucide-react';
import { estimate, MODELS, toMeters, YARD, type Model } from '../../lib/metrage';
import { advise, loadMeasures, SIZES, type Size } from '../../lib/sizing';
import { BOUTIQUE, whatsappNumber } from '../../data/boutique';
import { useShop } from '../../state/shop';
import { price } from '../../lib/format';
import { useT, type TKey } from '../../i18n';
import { WhatsAppIcon } from '../ui/Brand'

type Unit = 'm' | 'yard' | 'pagne' | 'complet';
const UNITS: Unit[] = ['m', 'yard', 'pagne', 'complet'];

/**
 * « J'ai déjà mon tissu » : combien de mètres pour ce modèle, mon tissu suffit-il,
 * et combien coûte la façon seule (prix indicatifs de la boutique).
 */
export default function FabricCalc() {
  const { t } = useT();
  const { avatar } = useShop();
  const m = loadMeasures();
  const advice = advise(m, avatar.shape);
  const [model, setModel] = useState<Model>(avatar.shape === 'female' ? 'robeLongue' : 'chemiseCourte');
  const [size, setSize] = useState<Size>(advice?.top ?? 'M');
  const [height, setHeight] = useState<number | ''>(m.height ?? '');
  const [have, setHave] = useState('');
  const [unit, setUnit] = useState<Unit>('yard');
  const haveM = parseFloat(have.replace(',', '.'));
  const r = estimate(model, size, height || undefined, haveM > 0 ? toMeters(haveM, unit) : undefined);
  const facon = BOUTIQUE.facon?.[model];

  const summary = [
    t('fc.msg', { shop: BOUTIQUE.nom }),
    `• ${t('fc.model')} : ${t(`fc.m.${model}` as TKey)} (${size}${height ? `, ${height} cm` : ''})`,
    `• ${t('fc.need')} : ${r.meters.toLocaleString()} m (${r.yards} yards)`,
    ...(r.have ? [`• ${t('fc.have')} : ${have} ${t(`fc.u.${unit}` as TKey)} ≈ ${r.have.toFixed(2)} m`] : []),
  ].join('\n');

  return (
    <div className="fabric-calc">
            <div className="nt-row">
        <label>
          <span>{t('fc.model')}</span>
          <select value={model} onChange={(e) => setModel(e.target.value as Model)}>
            {(Object.keys(MODELS) as Model[]).map((k) => <option key={k} value={k}>{t(`fc.m.${k}` as TKey)}</option>)}
          </select>
        </label>
        <label>
          <span>{t('cart.size')}</span>
          <select value={size} onChange={(e) => setSize(e.target.value as Size)}>
            {SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <label>
          <span>{t('size.height')} (cm)</span>
          <input type="number" min={120} max={220} value={height} onChange={(e) => setHeight(e.target.value ? +e.target.value : '')} />
        </label>
        <label>
          <span>{t('fc.have')}</span>
          <span className="fc-have">
            <input type="number" inputMode="decimal" min={0} value={have} onChange={(e) => setHave(e.target.value)} placeholder="—" />
            <select value={unit} onChange={(e) => setUnit(e.target.value as Unit)} aria-label={t('fc.unit')}>
              {UNITS.map((u) => <option key={u} value={u}>{t(`fc.u.${u}` as TKey)}</option>)}
            </select>
          </span>
        </label>
      </div>

      <div className="fc-result">
        <Calculator size={18} />
        <div>
          <p>{t('fc.need')} : <strong>{r.meters.toLocaleString()} m</strong> <span className="muted">≈ {r.yards} yards · {(Math.round((r.meters / (2 * YARD)) * 10) / 10).toLocaleString()} {t('fc.u.pagne')}</span></p>
          {r.missing !== undefined && (
            <p className={r.missing > 0 ? 'fc-missing' : 'fc-ok'}>
              {r.missing > 0 ? t('fc.missing', { n: r.missing.toLocaleString() }) : t('fc.enough', { n: Math.abs(r.missing).toLocaleString() })}
            </p>
          )}
          {facon ? <p className="small">{t('fc.facon', { price: price(facon) })}</p> : null}
        </div>
      </div>
      <p className="fineprint-row">{t('ux.more')} <Hint>{t('fc.intro')} {t('fc.note')}</Hint></p>
      {whatsappNumber && (
        <a className="btn small" href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(summary)}`} target="_blank" rel="noopener noreferrer">
          <WhatsAppIcon size={14} /> {t('fc.quote')}
        </a>
      )}
    </div>
  );
}
