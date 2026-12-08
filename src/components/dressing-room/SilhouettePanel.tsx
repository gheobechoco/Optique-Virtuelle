import { useGLTF } from '@react-three/drei';
import { Ban, Check, RotateCcw, Ruler, X } from 'lucide-react';
import Hint from '../ui/Hint';
import { useT, type TKey } from '../../i18n';
import { dressing, type Avatar } from '../../data/wardrobe';
import { loadMeasures } from '../../lib/sizing';
import {
  HAIR_COLORS, HEIGHT_RANGE, NEUTRAL, PRESETS, RANGES, SKIN_TONES, SLIDERS, bodyProfile, clampKey, fromMeasures, isNeutral, type Morph, type MorphKey,
} from '../../lib/morpho';
import { setSilhouette, useSilhouette } from '../../state/silhouette';

/**
 * « Ma silhouette » : la cliente rapproche le mannequin de sa morphologie (silhouettes types façon Bitmoji,
 * curseurs fins, ou directement depuis son carnet de mesures) et peut changer teint et cheveux.
 * Tout se voit en direct sur le mannequin, vêtements compris.
 */
export default function SilhouettePanel({ avatar, onClose }: { avatar: Avatar; onClose: () => void }) {
  const { t } = useT();
  const shape = avatar.shape;
  const sil = useSilhouette(shape);
  const m = sil.morph;
  const { scene } = useGLTF(dressing(avatar.model), false, true);
  const ms = loadMeasures();
  const hasMs = !!(ms.height || ms.chest || ms.waist || ms.hips);

  const set = (patch: Partial<Morph>) => setSilhouette(shape, { morph: { ...m, ...patch } });
  const preset = (pm: Partial<Morph>) => setSilhouette(shape, { morph: { ...NEUTRAL, ...pm, height: m.height } });
  const active = PRESETS[shape].find((p) => (Object.keys(RANGES) as MorphKey[]).every((k) => Math.abs((p.m[k] ?? 1) - m[k]) < 1e-3))?.id;
  const [hMin, hMax] = HEIGHT_RANGE[shape];
  const height = m.height ?? Math.round(avatar.height * 100);

  return (
    <div className="sil-panel glass" role="dialog" aria-label={t('sil.title')}>
      <header>
        <h3>{t('sil.title')} <Hint>{t('sil.hint')}</Hint></h3>
        <button className="icon-btn mini" onClick={onClose} aria-label={t('common.close')} data-close><X size={15} /></button>
      </header>

      <p className="sil-label">{t('sil.types')}</p>
      <div className="sil-presets" role="radiogroup" aria-label={t('sil.types')}>
        {PRESETS[shape].map((p) => (
          <button key={p.id} role="radio" aria-checked={active === p.id} className={active === p.id ? 'chip active' : 'chip'} onClick={() => preset(p.m)}>
            <BodyIcon m={{ ...NEUTRAL, ...p.m }} />
            {t(`sil.p.${p.id}` as TKey)}
          </button>
        ))}
      </div>

      {hasMs && (
        <button className="btn small sil-from" onClick={() => setSilhouette(shape, { morph: fromMeasures(bodyProfile(scene, shape), ms, m) })}>
          <Ruler size={14} /> {t('sil.fromMeasures')}
        </button>
      )}

      <div className="sil-sliders">
        <label>
          <span>{t('sil.height')} <output>{height} cm</output></span>
          <input type="range" min={hMin} max={hMax} step={1} value={height}
            onChange={(e) => set({ height: Number(e.target.value) === Math.round(avatar.height * 100) ? null : Number(e.target.value) })} />
        </label>
        {SLIDERS[shape].map((k) => (
          <label key={k}>
            <span>{t(`sil.k.${k}` as TKey)} <output>{Math.round((m[k] - 1) * 100) > 0 ? '+' : ''}{Math.round((m[k] - 1) * 100)} %</output></span>
            <input type="range" min={RANGES[k][0]} max={RANGES[k][1]} step={0.01} value={m[k]} onChange={(e) => set({ [k]: clampKey(k, Number(e.target.value)) })} />
          </label>
        ))}
      </div>

      <p className="sil-label">{t('sil.skin')}</p>
      <Swatches colors={SKIN_TONES} value={sil.skin} onChange={(c) => setSilhouette(shape, { skin: c })} label={t('sil.skin')} t={t} />
      <p className="sil-label">{t('sil.hair')}</p>
      <Swatches colors={HAIR_COLORS} value={sil.hair} onChange={(c) => setSilhouette(shape, { hair: c })} label={t('sil.hair')} t={t} />

      <footer>
        <small className="muted">{t('sil.private')}</small>
        <button className="btn small ghost" disabled={isNeutral(m) && !sil.skin && !sil.hair}
          onClick={() => setSilhouette(shape, { morph: NEUTRAL, skin: null, hair: null })}>
          <RotateCcw size={14} /> {t('sil.reset')}
        </button>
      </footer>
    </div>
  );
}

function Swatches({ colors, value, onChange, label, t }: { colors: string[]; value: string | null; onChange: (c: string | null) => void; label: string; t: ReturnType<typeof useT>['t'] }) {
  return (
    <div className="sil-swatches" role="radiogroup" aria-label={label}>
      <button role="radio" aria-checked={value === null} className={value === null ? 'sw orig active' : 'sw orig'} onClick={() => onChange(null)} title={t('sil.original')} aria-label={t('sil.original')}>
        <Ban size={14} />
      </button>
      {colors.map((c) => (
        <button key={c} role="radio" aria-checked={value === c} className={value === c ? 'sw active' : 'sw'} style={{ background: c }} onClick={() => onChange(c)} aria-label={c}>
          {value === c && <Check size={13} />}
        </button>
      ))}
    </div>
  );
}

/** Petite silhouette dessinée d'après les réglages (aperçu de chaque type de corps). */
function BodyIcon({ m }: { m: Morph }) {
  const b = m.build;
  const sh = 7 * m.shoulders * b * Math.max(m.chest, 1), bu = 6.2 * Math.max(m.bust, m.chest) * b, wa = 4.8 * m.waist * b * (1 + (m.belly - 1) * 0.6), hp = 6.6 * m.hips * b, th = 3 * m.thighs * b;
  const c = 12;
  const d = `M${c - sh} 9 L${c + sh} 9 L${c + bu} 13 L${c + wa} 18 L${c + hp} 23 L${c + th + 1.2} 33 L${c + 1} 33 L${c} 26 L${c - 1} 33 L${c - th - 1.2} 33 L${c - hp} 23 L${c - wa} 18 L${c - bu} 13 Z`;
  return (
    <svg className="sil-ico" viewBox="0 0 24 34" aria-hidden="true">
      <circle cx={c} cy={4.2} r={3.2} />
      <path d={d} strokeLinejoin="round" />
    </svg>
  );
}
