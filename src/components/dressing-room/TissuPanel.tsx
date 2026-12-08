import { useEffect, useRef, useState } from 'react';
import { Camera, RotateCw, Ruler, Scissors, Trash2, X } from 'lucide-react';
import Hint from '../ui/Hint';
import { useT } from '../../i18n';
import { productImage, type Product } from '../../data/wardrobe';
import type { FabricPhoto } from '../../lib/fabric';
import { addItem, cutout, photoUrl, useArmoire } from '../../lib/armoire';
import { toast } from '../../lib/fx';
import { estimate, type Model } from '../../lib/metrage';
import { advise, loadMeasures } from '../../lib/sizing';

/** Modèle du calculateur de tissu le plus proche d'une pièce de la cabine. */
export function modelOf(p: Product): Model {
  const n = p.name.toLowerCase();
  if (/boubou|kaftan|dashiki/.test(n)) return /dashiki/.test(n) ? 'chemiseCourte' : 'boubou';
  switch (p.category) {
    case 'dress': return /évas|patineuse|volant/.test(n) ? 'robeEvasee' : /longue|maxi|sirène|kaba|pagne|midi/.test(n) ? 'robeLongue' : 'robeCourte';
    case 'bottom': return /jupe/.test(n) ? (/longue|maxi/.test(n) ? 'jupeLongue' : 'jupeDroite') : 'pantalon';
    case 'top': return /chemise/.test(n) ? (/longue/.test(n) ? 'chemiseLongue' : 'chemiseCourte') : 'haut';
    default: return p.shape === 'male' ? 'costumeAfricain' : 'ensemble3';
  }
}

/** Pièces sur lesquelles un tissu a un sens (pas les chaussures ni les accessoires). */
export const sewable = (p: Product) => p.category !== 'shoes' && p.category !== 'accessory';

export type Fabrics = Record<string, FabricPhoto & { armId?: string }>;

/**
 * « Mon tissu » : la cliente pose la photo de son pagne sur un patron de la cabine,
 * à sa morphologie, puis envoie l'aperçu à un atelier pour le faire coudre.
 */
export default function TissuPanel({ outfit, fabrics, setFabric, piece, setPiece, capture, onClose }: {
  outfit: Product[];
  fabrics: Fabrics;
  setFabric: (key: string, f: Fabrics[string] | null) => void;
  piece: string | null;
  setPiece: (k: string) => void;
  capture: () => string | null;
  onClose: () => void;
}) {
  const { t } = useT();
  const { items } = useArmoire();
  const tissus = items.filter((i) => i.cat === 'tissu');
  const pieces = outfit.filter(sewable);
  const cur = pieces.find((p) => p.key === piece) ?? pieces[0];
  const f = cur ? fabrics[cur.key] : undefined;
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  // Métrage estimé à la taille de la cliente (mesures enregistrées), sinon en M
  const mes = loadMeasures();
  const adv = cur ? advise(mes, cur.shape) : null;
  const size = cur ? (cur.category === 'bottom' ? adv?.bottom : adv?.top) ?? 'M' : 'M';
  const need = cur ? estimate(modelOf(cur), size, mes.height) : null;

  const pickFabric = async (armId: string) => {
    if (!cur) return;
    const url = await photoUrl(armId);
    if (url) setFabric(cur.key, { url, repeat: f?.repeat ?? 3, rotate: f?.rotate, armId });
  };
  const onFile = async (fl: File | undefined) => {
    if (!fl || !cur) return;
    setBusy(true);
    try {
      const c = await cutout(fl, true); // le tissu se garde entier : pas de détourage
      const it = await addItem({ cat: 'tissu', name: t('arm.cat.tissu'), color: c.color, colorName: c.colorName, occasions: [] }, c.blob);
      toast(t('tis.saved'));
      await pickFabric(it.id);
    } finally {
      setBusy(false);
    }
  };
  const sew = () => {
    const img = capture();
    if (!img || !cur) return;
    try {
      const qty = need ? ` ${t('tis.needLine', { m: need.meters.toLocaleString(), y: need.yards.toLocaleString(), size })}` : '';
      sessionStorage.setItem('ov-fais-prefill', JSON.stringify({ img, details: t('tis.sewDetails', { name: cur.name }) + qty }));
    } catch { /* image trop lourde : on ouvre quand même le formulaire */ }
    location.hash = 'fais';
  };

  return (
    <div className="sil-panel tis-panel glass" role="dialog" aria-label={t('tis.title')}>
      <header>
        <h3>{t('tis.title')} <Hint>{t('tis.hint')}</Hint></h3>
        <button className="icon-btn mini" onClick={onClose} aria-label={t('common.close')} data-close><X size={15} /></button>
      </header>
      {!cur ? <p className="small muted">{t('tis.none')}</p> : (
        <>
          <p className="sil-label">{t('tis.piece')}</p>
          <div className="tis-pieces">
            {pieces.map((p) => (
              <button key={p.key} className={p.key === cur.key ? 'on' : ''} onClick={() => setPiece(p.key)} title={p.name} aria-pressed={p.key === cur.key}>
                <img loading="lazy" decoding="async" src={productImage(p)} alt={p.name} />
                {fabrics[p.key] && <i style={{ backgroundImage: `url(${fabrics[p.key].url})` }} />}
              </button>
            ))}
          </div>

          <p className="sil-label">{t('tis.fromArmoire')}</p>
          <div className="tis-swatches">
            <button className="tis-add" onClick={() => file.current?.click()} disabled={busy} aria-label={t('tis.newPhoto')} title={t('tis.newPhoto')}>
              <Camera size={18} />
            </button>
            <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ''; }} />
            {tissus.map((i) => <Swatch key={i.id} id={i.id} on={f?.armId === i.id} onClick={() => void pickFabric(i.id)} />)}
          </div>
          {!tissus.length && <p className="small muted">{t('tis.newPhoto')} ↑</p>}

          {f && (
            <div className="sil-sliders">
              <label>
                <span>{t('adm.fabricScale')} <output>×{f.repeat}</output></span>
                <input type="range" min={1} max={8} step={0.5} value={f.repeat} onChange={(e) => setFabric(cur.key, { ...f, repeat: Number(e.target.value) })} />
              </label>
              <button className={f.rotate ? 'chip active' : 'chip'} aria-pressed={!!f.rotate} onClick={() => setFabric(cur.key, { ...f, rotate: !f.rotate })}>
                <RotateCw size={13} /> {t('tis.rotate')}
              </button>
            </div>
          )}
          {need && (
            <p className="tis-need small"><Ruler size={14} /> <span>{t('tis.need', { m: need.meters.toLocaleString(), y: need.yards.toLocaleString(), size })}<br /><small className="muted">{t('tis.needNote')}</small></span></p>
          )}

          <footer>
            {f && <button className="btn small ghost" onClick={() => setFabric(cur.key, null)}><Trash2 size={14} /> {t('tis.remove')}</button>}
            <button className="btn small primary" disabled={!f} onClick={sew}><Scissors size={14} /> {t('tis.sew')}</button>
          </footer>
        </>
      )}
    </div>
  );
}

function Swatch({ id, on, onClick }: { id: string; on: boolean; onClick: () => void }) {
  const [src, setSrc] = useState('');
  useEffect(() => { let ok = true; photoUrl(id).then((u) => ok && setSrc(u)); return () => { ok = false; }; }, [id]);
  return <button className={on ? 'tis-sw on' : 'tis-sw'} onClick={onClick} style={src ? { backgroundImage: `url(${src})` } : undefined} aria-pressed={on} />;
}
