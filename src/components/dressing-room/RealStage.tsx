import { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, RefreshCw, Sparkles } from 'lucide-react';
import { asset, dressing, type Product, type Shape } from '../../data/wardrobe';
import { useStoreCatalog } from '../../state/catalog';
import { useT } from '../../i18n';
import { cachedTryOn, garmentPhoto, runTryOn, storeTryOn, type TryOnStatus } from '../../lib/tryon';
import essayages from '../../../public/mannequins/essayages/index.json';

/**
 * Cabine réaliste : une vraie personne en photo, habillée par l'IA avec la photo du vrai vêtement.
 * Résultats : essayages pré-générés de la collection (instantanés), sinon cache de l'appareil,
 * sinon génération à la demande (espace gratuit IDM-VTON, 20 à 60 s).
 */
export interface RealMannequin {
  id: string;
  name: string;
  shape?: Shape;
  src: string;
}

/** Mannequins photo de la boutique : personnes réalistes générées par FLUX.1-schnell (Apache 2.0, libres de droits). */
export const REAL_MANNEQUINS: RealMannequin[] = [
  { id: 'amara', name: 'Amara', shape: 'female', src: 'mannequins/amara.jpg' },
  { id: 'kofi', name: 'Kofi', shape: 'male', src: 'mannequins/kofi.jpg' },
];

const PREGEN = essayages as Record<string, Record<string, string>>;

type Phase = { kind: 'idle' } | { kind: 'running'; status: TryOnStatus } | { kind: 'error'; quota: boolean; message: string };

export default function RealStage({ shape, selected, outfit, onUse3d }: { shape: Shape; selected: Product | null; outfit: Product[]; onUse3d: () => void }) {
  const { t } = useT();
  const { meta, urls } = useStoreCatalog();
  // Mannequins : ceux de la boutique pour ce rayon, puis les photos ajoutées dans l'espace admin
  const mannequins = useMemo<RealMannequin[]>(() => [
    ...REAL_MANNEQUINS.filter((m) => m.shape === shape).map((m) => ({ ...m, src: asset(m.src) })),
    ...meta.mannequins.filter((m) => m.imageId && urls[m.imageId]).map((m) => ({ id: m.id, name: m.name, src: urls[m.imageId!] })),
  ], [shape, meta.mannequins, urls]);
  const [chosen, setChosen] = useState<string | null>(null);
  const who = mannequins.find((m) => m.id === chosen) ?? mannequins[0];
  const [result, setResult] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const [before, setBefore] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const token = useRef(0);

  // Le modèle gratuit (IDM-VTON) n'habille que le haut du corps : on porte le haut de la tenue.
  // Une robe, un ensemble ou un bas sélectionné renvoie vers la 3D (sinon il deviendrait un simple haut).
  const wearable = selected?.category === 'top' ? selected : outfit.find((p) => p.category === 'top') ?? null;
  const needs3d = selected && ['dress', 'outfit', 'bottom'].includes(selected.category) ? selected : null;
  const garment = wearable ? garmentPhoto(wearable, asset, dressing) : null;
  const key = who && wearable && garment ? `${who.src}|${wearable.key}|${garment}` : null;

  useEffect(() => {
    const my = ++token.current;
    setResult(null);
    setBefore(false);
    if (!key || !who || !wearable || !garment) {
      setPhase({ kind: 'idle' });
      return;
    }
    (async () => {
      const pre = PREGEN[who.id]?.[wearable.key];
      if (pre) {
        if (my === token.current) { setResult(asset(`mannequins/essayages/${pre}`)); setPhase({ kind: 'idle' }); }
        return;
      }
      const cached = await cachedTryOn(key);
      if (my !== token.current) return;
      if (cached) {
        setResult(cached);
        setPhase({ kind: 'idle' });
        return;
      }
      setPhase({ kind: 'running', status: { stage: 'prep' } });
      try {
        const url = await runTryOn(who.src, garment, wearable.aiPrompt || wearable.name, (s) => my === token.current && setPhase({ kind: 'running', status: s }));
        const local = await storeTryOn(key, url);
        if (my === token.current) { setResult(local); setPhase({ kind: 'idle' }); }
      } catch (e) {
        if (my !== token.current) return;
        const err = e as { quota?: boolean; message?: string };
        setPhase({ kind: 'error', quota: !!err.quota, message: err.message ?? String(e) });
      }
    })();
  }, [key, attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  const label = phase.kind === 'running'
    ? phase.status.stage === 'queue'
      ? t('real.queue', { pos: phase.status.position ? t('ai.queuePos', { n: phase.status.position }) : '' })
      : t(phase.status.stage === 'generating' ? 'real.generating' : 'real.prep')
    : '';

  if (!who) return <div className="real-stage"><p className="muted">{t('real.noMannequin')}</p></div>;

  return (
    <div className="real-stage">
      <figure className={phase.kind === 'running' ? 'real-photo busy' : 'real-photo'}>
        <img loading="lazy" decoding="async" src={result && !before ? result : who.src} alt={wearable ? t('ai.tryOnOf', { name: wearable.name }) : who.name} />
        {phase.kind === 'running' && (
          <figcaption className="real-busy">
            <Sparkles size={18} />
            <span>{t('real.dressing', { who: who.name, piece: wearable!.name })}</span>
            <small>{label}</small>
            <i className="progress" aria-hidden />
          </figcaption>
        )}
        {phase.kind === 'error' && (
          <figcaption className="real-error">
            <p>{phase.quota ? t('ai.quota') : t('real.failed')}</p>
            <div>
              <button className="btn small" onClick={() => setAttempt((a) => a + 1)}><RefreshCw size={14} /> {t('real.retry')}</button>
              <button className="btn small ghost" onClick={onUse3d}>{t('real.use3d')}</button>
            </div>
          </figcaption>
        )}
        {phase.kind !== 'running' && needs3d && (
          <figcaption className="real-hint">
            <p>{t('real.topOnly', { name: needs3d.name })}</p>
            <button className="btn small" onClick={onUse3d}>{t('real.use3d')}</button>
          </figcaption>
        )}
        {!wearable && !needs3d && <figcaption className="real-hint">{t('real.pickPiece')}</figcaption>}
      </figure>

      {result && (
        <button className="btn small real-before" onPointerDown={() => setBefore(true)} onPointerUp={() => setBefore(false)} onPointerLeave={() => setBefore(false)}
          onKeyDown={(e) => e.key === ' ' && setBefore(true)} onKeyUp={() => setBefore(false)} aria-label={t('real.before')}>
          <Eye size={14} /> {t('real.before')}
        </button>
      )}

      {mannequins.length > 1 && (
        <div className="real-people" role="radiogroup" aria-label={t('ai.model')}>
          {mannequins.map((m) => (
            <button key={m.id} role="radio" aria-checked={m.id === who.id} className={m.id === who.id ? 'active' : ''} onClick={() => setChosen(m.id)} title={m.name}>
              <img loading="lazy" decoding="async" src={m.src} alt={m.name} />
            </button>
          ))}
        </div>
      )}
      <p className="real-note">{t('real.note')}</p>
    </div>
  );
}
