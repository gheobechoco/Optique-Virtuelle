import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useGLTF } from '@react-three/drei';
import { Camera, Check, ChevronLeft, ChevronRight, Heart, Lightbulb, Moon, Pause, Play, Plus, Rotate3d, Ruler, Share2, ShoppingBag, Sparkles, Sun, Trash2, X, ZoomIn, ZoomOut } from 'lucide-react';
import Stage3D, { type Ghost, type View } from './Stage3D';
import { AMBIANCES, type Ambiance } from './ambiances';
import SizeAdvisor from './SizeAdvisor';
import { advise, loadMeasures } from '../../lib/sizing';
import { composeLookImage, shareImage } from '../../lib/share';
import { useDressing } from '../../state/dressing';
import {
  AVATARS, CATEGORIES, LOOKS, PRODUCTS, completeTheLookFilled, dressing, lookProducts, productByKey, type Category, type Product,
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
  const [ambiance, setAmbiance] = useState<Ambiance>('studio');
  const [focus, setFocus] = useState<[number, number, number] | null>(null);
  const [sizeOpen, setSizeOpen] = useState(false);
  const [measuresVersion, setMeasuresVersion] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const { saved, save, remove } = useDressing();
  // Conseil de taille : recalculé depuis les mesures enregistrées (genre du mannequin, nouvelles mesures)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const advice = useMemo(() => advise(loadMeasures(), avatar.shape), [avatar.shape, measuresVersion]);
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

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  /** Photo du look avec bandeau de marque, partagée (WhatsApp, Instagram…) ou téléchargée. */
  const share = async () => {
    const canvas = stageRef.current?.querySelector('canvas');
    if (!canvas) return;
    const title = lookIdx !== null ? `Look ${pad(lookIdx + 1)} · ${looks[lookIdx].name}` : `Mon look · ${avatar.name}`;
    const blob = await composeLookImage(canvas, title, `${outfit.length} pièce${outfit.length > 1 ? 's' : ''} · ${price(total)} · Optique Virtuelle`, AMBIANCES[ambiance].bg);
    const res = await shareImage(blob, `look-${avatar.id}.jpg`, `${title} — essayé dans la cabine Optique Virtuelle`);
    if (res === 'downloaded') notify('Photo du look enregistrée');
  };

  const saveOutfit = () => {
    if (!outfit.length) return;
    save({ name: lookIdx !== null ? looks[lookIdx].name : `Tenue de ${avatar.name}`, avatar: avatar.id, items: outfit.map((p) => p.key) });
    notify('Tenue ajoutée à votre dressing');
  };

  const changeView = (v: View) => {
    setFocus(null);
    setView(v);
  };

  const suggestions = useMemo(() => completeTheLookFilled(outfit), [outfit]);
  const mySaved = saved.filter((o) => AVATARS.find((a) => a.id === o.avatar)?.shape === avatar.shape);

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

        {mySaved.length > 0 && (
          <div className="my-dressing">
            <p className="eyebrow">Mon dressing</p>
            {mySaved.map((o) => {
              const items = o.items.map(productByKey).filter((p): p is Product => !!p);
              return (
                <div key={o.id} className="saved-outfit">
                  <button className="saved-thumbs" onClick={() => { setAvatar(o.avatar); setOutfit(items); setLookIdx(null); }} title="Porter cette tenue">
                    {items.slice(0, 3).map((p) => <img key={p.key} src={dressing(p.thumb)} alt="" />)}
                  </button>
                  <div className="saved-info">
                    <span>{o.name}</span>
                    <small className="muted">{price(items.reduce((n, p) => n + p.price, 0))}</small>
                  </div>
                  <button className="icon-btn mini" onClick={() => items.forEach((p) => addToCart(p.key))} aria-label="Ajouter la tenue au panier"><ShoppingBag size={14} /></button>
                  <button className="icon-btn mini" onClick={() => remove(o.id)} aria-label="Supprimer la tenue"><Trash2 size={14} /></button>
                </div>
              );
            })}
          </div>
        )}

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
      <div className={`dr-stage amb-${ambiance}`} ref={stageRef}>
        <Stage3D avatar={avatar} outfit={outfit} tints={tints} view={view} spin={spin} ghosts={ghosts} hq={wide} ambiance={ambiance} focus={focus} onFocus={setFocus} onReady={() => setReady(true)} />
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
          <div className="views desktop-only" role="radiogroup" aria-label="Cadrage">
            {VIEW_LABELS.map((v) => (
              <button key={v.id} role="radio" aria-checked={view === v.id} className={view === v.id ? 'active' : ''} onClick={() => changeView(v.id)}>
                {v.label}
              </button>
            ))}
          </div>
          <button className="icon-btn" onClick={() => setSpin((s) => !s)} aria-label={spin ? 'Arrêter la rotation' : 'Rotation 360°'} title="Rotation 360°">
            {spin ? <Pause size={18} /> : <Play size={18} />}
          </button>
          <button className="icon-btn" onClick={share} aria-label="Partager une photo du look" title="Partager le look">
            <Share2 size={18} />
          </button>
          {/* Mobile : un bouton fait défiler les cadrages, un autre les ambiances */}
          <button className="icon-btn mobile-only" onClick={() => changeView(VIEW_LABELS[(VIEW_LABELS.findIndex((v) => v.id === view) + 1) % VIEW_LABELS.length].id)} aria-label={`Cadrage : ${VIEW_LABELS.find((v) => v.id === view)?.label}`} title="Changer de cadrage">
            <ZoomIn size={17} />
          </button>
          <button className="icon-btn mobile-only" onClick={() => setAmbiance(ambiance === 'studio' ? 'jour' : ambiance === 'jour' ? 'soiree' : 'studio')} aria-label={`Ambiance : ${AMBIANCES[ambiance].label}`} title="Changer d’ambiance">
            {ambiance === 'studio' ? <Lightbulb size={17} /> : ambiance === 'jour' ? <Sun size={17} /> : <Moon size={17} />}
          </button>
          <div className="ambiances desktop-only" role="radiogroup" aria-label="Ambiance lumineuse">
            {(Object.keys(AMBIANCES) as Ambiance[]).map((a) => (
              <button key={a} role="radio" aria-checked={ambiance === a} className={ambiance === a ? 'icon-btn active' : 'icon-btn'} onClick={() => setAmbiance(a)} title={AMBIANCES[a].label} aria-label={AMBIANCES[a].label}>
                {a === 'studio' ? <Lightbulb size={17} /> : a === 'jour' ? <Sun size={17} /> : <Moon size={17} />}
              </button>
            ))}
          </div>
        </div>
        {focus ? (
          <button className="btn small focus-exit" onClick={() => setFocus(null)}>
            <ZoomOut size={15} /> Vue d’ensemble
          </button>
        ) : (
          <p className="drag-hint">
            <Rotate3d size={14} /> Glissez pour tourner · double-cliquez sur le tissu pour zoomer
          </p>
        )}
        {toast && <div className="stage-toast">{toast}</div>}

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
            <button className="icon-btn mini" onClick={saveOutfit} aria-label="Enregistrer la tenue dans mon dressing" title="Enregistrer la tenue">
              <Heart size={15} />
            </button>
            <button className="size-badge" onClick={() => setSizeOpen(true)} title="Trouver ma taille">
              <Ruler size={14} /> {advice ? `${advice.top} · ${advice.bottom}` : 'Ma taille'}
            </button>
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
        {suggestions.length > 0 && (
          <div className="suggest">
            <p className="eyebrow"><Sparkles size={13} /> Complétez le look</p>
            <div className="suggest-row">
              {suggestions.map((p) => (
                <button key={p.key} className="suggest-item" onClick={() => { wear(p); setLookIdx(null); }} title={`Essayer ${p.name}`}>
                  <img src={dressing(p.thumb)} alt="" />
                  <span>{p.name}</span>
                  <small>{price(p.price)} <Plus size={12} /></small>
                </button>
              ))}
            </div>
          </div>
        )}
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
      {sizeOpen && <SizeAdvisor gender={avatar.shape} onClose={() => setSizeOpen(false)} onAdvice={() => setMeasuresVersion((v) => v + 1)} />}
    </section>
  );
}
