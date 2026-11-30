import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useGLTF } from '@react-three/drei';
import { Camera, Check, ChevronLeft, ChevronRight, Pause, Play, Rotate3d, ShoppingBag, Sparkles, X } from 'lucide-react';
import Stage3D, { type Ghost, type View } from './Stage3D';
import {
  AVATARS, CATEGORIES, LOOKS, PRODUCTS, dressing, lookProducts, type Category, type Product,
} from '../../data/wardrobe';
import { useShop } from '../../state/shop';
import { price } from '../../lib/format';

const VIEW_LABELS: { id: View; label: string }[] = [
  { id: 'full', label: 'Silhouette' },
  { id: 'top', label: 'Buste' },
  { id: 'bottom', label: 'Bas' },
  { id: 'face', label: 'Visage' },
];

const preload = (p: Product) => useGLTF.preload(dressing(p.model), false, true);
const pad = (n: number) => String(n).padStart(2, '0');

function useWide() {
  const q = '(min-width: 900px)';
  const [wide, setWide] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const on = () => setWide(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return wide;
}

export default function DressingRoom({ onTry }: { onTry: (mode: 'ar' | 'ai') => void }) {
  const { avatar, setAvatar, outfit, wear, takeOff, setOutfit, tints, setTint, addToCart, select } = useShop();
  const [category, setCategory] = useState<Category | 'all'>('all');
  const [view, setView] = useState<View>('full');
  const [spin, setSpin] = useState(false);
  const [lookIdx, setLookIdx] = useState<number | null>(null);
  const [added, setAdded] = useState(false);
  const [ready, setReady] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const wide = useWide();

  const looks = useMemo(() => LOOKS.filter((l) => l.shape === avatar.shape), [avatar.shape]);
  const products = useMemo(
    () => PRODUCTS.filter((p) => p.shape === avatar.shape && (category === 'all' || p.category === category)),
    [avatar.shape, category],
  );
  const total = outfit.reduce((n, p) => n + p.price, 0);
  const worn = new Set(outfit.map((p) => p.key));

  const applyLook = useCallback(
    (i: number) => {
      const n = looks.length;
      const idx = ((i % n) + n) % n;
      setLookIdx(idx);
      setOutfit(lookProducts(looks[idx]));
      setView('full');
    },
    [looks, setOutfit],
  );

  // Défilé : les deux looks suivants, portés par les autres mannequins, en arrière-plan (grand écran)
  const ghosts: Ghost[] = useMemo(() => {
    if (!wide) return [];
    const others = AVATARS.filter((a) => a.shape === avatar.shape && a.id !== avatar.id);
    const base = lookIdx ?? -1;
    return [1, 2].flatMap((k, i) => {
      const look = looks[(base + k + looks.length) % looks.length];
      const who = others[i % Math.max(others.length, 1)] ?? avatar;
      return look ? [{ avatar: who, outfit: lookProducts(look) }] : [];
    });
  }, [wide, looks, lookIdx, avatar]);

  const toggle = (p: Product) => {
    if (worn.has(p.key)) takeOff(p.key);
    else wear(p);
    setLookIdx(null);
  };

  const addLook = () => {
    outfit.forEach((p) => addToCart(p.key));
    setAdded(true);
    setTimeout(() => setAdded(false), 1800);
  };

  const snapshot = () => {
    const canvas = stageRef.current?.querySelector('canvas');
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `look-${avatar.id}.png`;
    a.click();
  };

  const selectedForTry = outfit.find((p) => p.category !== 'shoes');

  return (
    <section className="dr">
      {/* ——— Colonne gauche : mannequins, catégories, looks ——— */}
      <aside className="dr-left">
        <h2 className="dr-title">Cabine</h2>
        <div className="avatars" role="radiogroup" aria-label="Mannequin">
          {AVATARS.map((a) => (
            <button
              key={a.id}
              role="radio"
              aria-checked={a.id === avatar.id}
              className={a.id === avatar.id ? 'avatar-chip active' : 'avatar-chip'}
              onClick={() => {
                setAvatar(a.id);
                setLookIdx(null);
                setReady(false);
              }}
            >
              <img src={dressing(a.portrait)} alt="" />
              <span>{a.name}</span>
            </button>
          ))}
        </div>

        <nav className="cat-list" aria-label="Catégories">
          {[{ id: 'all' as const, plural: 'Tout voir' }, ...CATEGORIES].map((c) => {
            const count = PRODUCTS.filter((p) => p.shape === avatar.shape && (c.id === 'all' || p.category === c.id)).length;
            if (!count) return null;
            return (
              <button key={c.id} className={category === c.id ? 'active' : ''} onClick={() => setCategory(c.id)}>
                {c.plural} <small>{count}</small>
              </button>
            );
          })}
        </nav>

        <div className="look-list">
          <p className="eyebrow">Looks</p>
          {looks.map((l, i) => (
            <button key={l.name} className={lookIdx === i ? 'active' : ''} onClick={() => applyLook(i)}>
              <span>Look {pad(i + 1)}</span> {l.name}
            </button>
          ))}
        </div>
      </aside>

      {/* ——— Scène ——— */}
      <div className="dr-stage" ref={stageRef}>
        <Stage3D avatar={avatar} outfit={outfit} tints={tints} view={view} spin={spin} ghosts={ghosts} hq={wide} onReady={() => setReady(true)} />
        {!ready && <div className="stage-loading">Préparation de {avatar.name}…</div>}

        <div className="look-label">
          <p className="eyebrow">Collection Racines · 2026</p>
          <h1>{lookIdx !== null ? `Look ${pad(lookIdx + 1)}` : 'Votre look'}</h1>
          <p>{lookIdx !== null ? looks[lookIdx].name : `${avatar.name} · ${outfit.length} pièce${outfit.length > 1 ? 's' : ''}`}</p>
        </div>

        <button className="look-nav prev" onClick={() => applyLook((lookIdx ?? 0) - 1)} aria-label="Look précédent">
          <ChevronLeft size={22} />
        </button>
        <button className="look-nav next" onClick={() => applyLook((lookIdx ?? -1) + 1)} aria-label="Look suivant">
          <ChevronRight size={22} />
        </button>

        <div className="stage-tools-r">
          <div className="views" role="radiogroup" aria-label="Cadrage">
            {VIEW_LABELS.map((v) => (
              <button key={v.id} role="radio" aria-checked={view === v.id} className={view === v.id ? 'active' : ''} onClick={() => setView(v.id)}>
                {v.label}
              </button>
            ))}
          </div>
          <button className="icon-btn" onClick={() => setSpin((s) => !s)} aria-label={spin ? 'Arrêter la rotation' : 'Rotation 360°'} title="Rotation 360°">
            {spin ? <Pause size={18} /> : <Play size={18} />}
          </button>
          <button className="icon-btn" onClick={snapshot} aria-label="Enregistrer une photo du look" title="Photo du look">
            <Camera size={18} />
          </button>
        </div>
        <p className="drag-hint">
          <Rotate3d size={14} /> Glissez pour tourner · pincez pour zoomer
        </p>

        {/* Rangée des pièces portées (façon borne en magasin) */}
        <div className="worn-bar">
          <div className="worn-items">
            {outfit.map((p) => (
              <div key={p.key} className="worn-item">
                <img src={dressing(p.thumb)} alt={p.name} />
                <button onClick={() => takeOff(p.key)} aria-label={`Retirer ${p.name}`}>
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
          <div className="worn-total">
            <strong>{price(total)}</strong>
            <button className="btn primary small" onClick={addLook} disabled={!outfit.length}>
              {added ? <Check size={16} /> : <ShoppingBag size={16} />}
              {added ? 'Ajouté' : 'Ajouter le look'}
            </button>
          </div>
        </div>
      </div>

      {/* ——— Colonne droite : pièces ——— */}
      <aside className="dr-right">
        <div className="dr-right-head">
          <h3>{category === 'all' ? 'Toute la collection' : CATEGORIES.find((c) => c.id === category)?.plural}</h3>
          <span className="muted small">{products.length} pièces</span>
        </div>
        <div className="product-grid">
          {products.map((p) => {
            const on = worn.has(p.key);
            return (
              <article key={p.key} className={on ? 'pcard on' : 'pcard'} onPointerEnter={() => preload(p)}>
                <button className="pcard-media" onClick={() => toggle(p)} aria-pressed={on} aria-label={`${on ? 'Retirer' : 'Essayer'} ${p.name}`}>
                  <img src={dressing(p.thumb)} alt="" loading="lazy" />
                  {on && <span className="pcard-check"><Check size={14} /></span>}
                </button>
                <div className="pcard-body">
                  <span className="pcard-name">{p.name}</span>
                  <span className="pcard-price">{price(p.price)}</span>
                </div>
                {on && p.swatches && (
                  <div className="pcard-swatches">
                    {p.swatches.map((c) => (
                      <button
                        key={c}
                        className={(tints[p.key] ?? '#ffffff') === c ? 'swatch active' : 'swatch'}
                        style={{ background: c }}
                        aria-label={`Teinte ${c}`}
                        onClick={() => setTint(p.key, c === '#ffffff' ? null : c)}
                      />
                    ))}
                  </div>
                )}
                {on && (
                  <div className="pcard-actions">
                    <button className="btn tiny" onClick={() => addToCart(p.key)}>
                      <ShoppingBag size={13} /> Panier
                    </button>
                    {p.category !== 'shoes' && (
                      <button className="btn tiny" onClick={() => { select(p.key); onTry('ai'); }} title="Essayage photo IA">
                        <Sparkles size={13} /> IA
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
        {selectedForTry && (
          <div className="try-more">
            <button className="btn ghost small" onClick={() => { select(selectedForTry.key); onTry('ar'); }}>
              <Camera size={15} /> Voir sur moi (miroir AR)
            </button>
          </div>
        )}
      </aside>
    </section>
  );
}
