import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Check, ChevronLeft, Clapperboard, ChevronRight, Heart, Lightbulb, Moon, Palette, Pause, PersonStanding, Play, Vote, Plus, Rotate3d, Ruler, Share2, ShoppingBag, Sparkles, Sun, Trash2, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { Ghost, View } from './Stage3D';
import RealStage from './RealStage';
import { AMBIANCES, type Ambiance } from './ambiances';
import SizeAdvisor from './SizeAdvisor';
import TissuPanel, { sewable, type Fabrics } from './TissuPanel';
import { photoUrl } from '../../lib/armoire';
import { useSilhouette } from '../../state/silhouette';
import { isNeutral } from '../../lib/morphoData';
import { advise, loadMeasures } from '../../lib/sizing';
import { composeLookImage, shareImage } from '../../lib/share';
import { addToPoll, capture as capturePoll, usePoll, POLL_MAX } from '../../lib/sondage';
import PollTray from './PollTray';
import { canRecord, recordLook } from '../../lib/video';
import { useDressing } from '../../state/dressing';
import { useStoreCatalog } from '../../state/catalog';
import { useT, type TKey } from '../../i18n';
import {
  AVATARS, CATEGORIES, LOOKS, asset, completeTheLookFilled, dressing, effectivePrice, lookProducts, productImage, type Category, type Product,
} from '../../data/wardrobe';
import { useShop } from '../../state/shop';
import { price } from '../../lib/format';

const VIEW_LABELS: { id: View; label: TKey }[] = [
  { id: 'full', label: 'view.full' },
  { id: 'top', label: 'view.top' },
  { id: 'bottom', label: 'view.bottom' },
  { id: 'face', label: 'view.face' },
];

// Le moteur 3D (three.js + drei, ~465 Ko) n'est téléchargé que si la cabine passe en mode 3D :
// le mode photo (par défaut) s'affiche sans lui.
const Stage3D = lazy(() => import('./Stage3D'));
const SilhouettePanel = lazy(() => import('./SilhouettePanel'));
let engine3d = false;
const preload = (p: Product) => {
  if (engine3d) void import('@react-three/drei').then(({ useGLTF }) => useGLTF.preload(dressing(p.model), false, true));
};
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
  const { avatar, setAvatar, outfit, wear, takeOff, canTakeOff, setOutfit, tints, setTint, addToCart, select, tryOn } = useShop();
  const catalog = useStoreCatalog();
  const { t } = useT();
  const [category, setCategory] = useState<Category | 'all'>('all');
  const [view, setView] = useState<View>('full');
  const [spin, setSpin] = useState(false);
  // Vidéo du look : progression de l'enregistrement (null : pas en cours)
  const [rec, setRec] = useState<number | null>(null);
  const [lookIdx, setLookIdx] = useState<number | null>(null);
  const [added, setAdded] = useState(false);
  const [ready, setReady] = useState(false);
  const [ambiance, setAmbiance] = useState<Ambiance>('studio');
  // Mode de la cabine : « réaliste » (vraie personne en photo, habillée par l'IA) ou « 3D » (avatar)
  const [mode, setModeState] = useState<'real' | '3d'>(() => {
    try {
      return localStorage.getItem('ov-cabine-mode') === '3d' ? '3d' : 'real';
    } catch {
      return 'real';
    }
  });
  if (mode === '3d') engine3d = true;
  const setMode = (m: 'real' | '3d') => {
    setModeState(m);
    try {
      localStorage.setItem('ov-cabine-mode', m);
    } catch {
      /* ignore */
    }
  };
  const [focus, setFocus] = useState<[number, number, number] | null>(null);
  // Coup d'œil de la caméra sur la pièce enfilée (haut → buste, bas et chaussures → jambes)
  const [glance, setGlance] = useState<{ view: View; n: number } | null>(null);
  const [sizeOpen, setSizeOpen] = useState(false);
  // « Ma silhouette » : morphologie et couleurs du mannequin
  const [silOpen, setSilOpen] = useState(false);
  const silhouette = useSilhouette(avatar.shape);
  // En mode 3D, le corps et les vêtements portés se téléchargent en même temps que le moteur 3D
  // (au lieu d'attendre qu'il soit chargé) : la cabine est prête plusieurs secondes plus tôt sur mobile.
  useEffect(() => {
    if (mode !== '3d') return;
    const urls = [avatar.model, ...outfit.map((p) => p.model)].filter((m): m is string => !!m).map((m) => dressing(m));
    const links = urls.filter((u) => !document.querySelector(`link[rel="preload"][href="${u}"]`)).map((u) => {
      const l = document.createElement('link');
      l.rel = 'preload'; l.as = 'fetch'; l.href = u; l.crossOrigin = 'anonymous';
      document.head.appendChild(l);
      return l;
    });
    return () => { setTimeout(() => links.forEach((l) => l.remove()), 30000); };
  }, [mode, avatar.model, outfit]);
  const silOn = !isNeutral(silhouette.morph) || !!silhouette.skin || !!silhouette.hair;
  const [measuresVersion, setMeasuresVersion] = useState(0);
  // « Mon tissu » : photo de pagne posée sur une pièce portée
  const [tisOpen, setTisOpen] = useState(false);
  const [fabrics, setFabrics] = useState<Fabrics>({});
  const [tisPiece, setTisPiece] = useState<string | null>(null);
  const setFabric = (key: string, f: Fabrics[string] | null) => setFabrics((all) => {
    const next = { ...all };
    if (f) next[key] = f; else delete next[key];
    return next;
  });
  // Arrivée depuis Mon armoire (« Voir sur mon avatar 3D ») : le tissu est posé sur la première pièce portée
  useEffect(() => {
    // Arrivée depuis une fiche article (« Dans mon tissu ») : panneau ouvert sur cette pièce
    const want = sessionStorage.getItem('ov-tissu-piece');
    if (want) {
      sessionStorage.removeItem('ov-tissu-piece');
      setMode('3d');
      setTisPiece(want);
      setTisOpen(true);
    }
    const id = sessionStorage.getItem('ov-tissu');
    if (!id) return;
    sessionStorage.removeItem('ov-tissu');
    const target = outfit.find(sewable);
    setMode('3d');
    setTisOpen(true);
    if (target) photoUrl(id).then((url) => url && setFabric(target.key, { url, repeat: 3, armId: id }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const captureStage = () => {
    const c = stageRef.current?.querySelector('canvas');
    if (!c) return null;
    const k = Math.min(1, 720 / Math.max(c.width, c.height));
    const o = document.createElement('canvas');
    o.width = Math.round(c.width * k); o.height = Math.round(c.height * k);
    const g = o.getContext('2d')!;
    g.fillStyle = '#f4f1ec'; g.fillRect(0, 0, o.width, o.height);
    g.drawImage(c, 0, 0, o.width, o.height);
    return o.toDataURL('image/jpeg', 0.85);
  };
  const [toast, setToast] = useState<string | null>(null);
  const { saved, save, remove } = useDressing();
  // Conseil de taille : recalculé depuis les mesures enregistrées (genre du mannequin, nouvelles mesures)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const advice = useMemo(() => advise(loadMeasures(), avatar.shape), [avatar.shape, measuresVersion]);
  const stageRef = useRef<HTMLDivElement>(null);
  const wide = useWide();

  const looks = useMemo(() => LOOKS.filter((l) => l.shape === avatar.shape), [avatar.shape]);
  const products = useMemo(
    // Cabine 3D : pièces disposant d'un modèle 3D ajusté (collection), prix et statut à jour
    () => catalog.cabine.filter((p) => p.model && p.shape === avatar.shape && (category === 'all' || p.category === category)),
    [avatar.shape, category, catalog.cabine],
  );
  const total = outfit.reduce((n, p) => n + effectivePrice(p), 0);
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
    if (worn.has(p.key)) {
      if (canTakeOff(p.key)) takeOff(p.key); // tenue de base indispensable : on ne déshabille pas le mannequin
    }
    else {
      wear(p);
      const zone: View | null = p.category === 'top' ? 'top' : p.category === 'bottom' || p.category === 'shoes' ? 'bottom' : null;
      if (zone && view === 'full' && !spin) setGlance((g) => ({ view: zone, n: (g?.n ?? 0) + 1 }));
    }
    setLookIdx(null);
  };

  const addLook = () => {
    outfit.filter((p) => p.status !== 'rupture').forEach((p) => addToCart(p.key));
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
    const title = lookIdx !== null ? `${t('rw.look', { n: pad(lookIdx + 1) })} · ${looks[lookIdx].name}` : `${t('dr.myLook')} · ${avatar.name}`;
    const blob = await composeLookImage(canvas, title, `${t('common.pieces', { n: outfit.length })} · ${price(total)} · Tissoir`, AMBIANCES[ambiance].bg);
    const res = await shareImage(blob, `look-${avatar.id}.jpg`, t('dr.shareText', { title }));
    if (res === 'downloaded') notify(t('dr.photoSaved'));
  };

  /** « 1, 2 ou 3 ? » : met de côté le look affiché (scène 3D ou photo réaliste) pour le sondage à partager. */
  const poll = usePoll();
  const addPoll = () => {
    const src = (stageRef.current?.querySelector('canvas') ?? stageRef.current?.querySelector('.real-photo img')) as HTMLCanvasElement | HTMLImageElement | null;
    if (!src) return;
    if (poll.length >= POLL_MAX) { notify(t('poll.full')); return; }
    try {
      const title = lookIdx !== null ? looks[lookIdx].name : mode === 'real' && tryOn ? tryOn.name : `${t('dr.myLook')} · ${avatar.name}`;
      addToPoll({ img: capturePoll(src, AMBIANCES[ambiance].bg), title, price: outfit.length ? price(total) : undefined });
      notify(t('poll.added', { n: poll.length + 1 }));
    } catch {
      notify(t('poll.error'));
    }
  };

  /** Petite vidéo du look (le mannequin fait un tour) à envoyer sur WhatsApp. */
  const video = async () => {
    const canvas = stageRef.current?.querySelector('canvas');
    if (!canvas || rec !== null || !outfit.length) return;
    const wasSpinning = spin;
    setSpin(true);
    setRec(0);
    try {
      const title = lookIdx !== null ? looks[lookIdx].name : `${t('dr.myLook')} · ${avatar.name}`;
      const blob = await recordLook(canvas, {
        title, subtitle: `${t('common.pieces', { n: outfit.length })} · ${price(total)} · Tissoir`, bg: AMBIANCES[ambiance].bg,
        onProgress: (p) => setRec(p),
      });
      const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
      const res = await shareImage(blob, `look-${avatar.id}.${ext}`, t('dr.shareText', { title }));
      if (res === 'downloaded') notify(t('vid.saved'));
    } catch {
      notify(t('vid.error'));
    } finally {
      setRec(null);
      setSpin(wasSpinning);
    }
  };

  const saveOutfit = () => {
    if (!outfit.length) return;
    save({ name: lookIdx !== null ? looks[lookIdx].name : `${t('dr.myLook')} · ${avatar.name}`, avatar: avatar.id, items: outfit.map((p) => p.key) });
    notify(t('dr.saved'));
  };

  const changeView = (v: View) => {
    setFocus(null);
    setView(v);
  };

  const suggestions = useMemo(
    () => completeTheLookFilled(outfit).map((p) => catalog.productByKey(p.key) ?? p).filter((p) => p.status !== 'brouillon'),
    [outfit, catalog],
  );
  const mySaved = saved.filter((o) => AVATARS.find((a) => a.id === o.avatar)?.shape === avatar.shape);

  const selectedForTry = outfit.find((p) => p.category !== 'shoes');

  return (
    <section className="dr">
      {/* ——— Colonne gauche : mannequins, catégories, looks ——— */}
      <aside className="dr-left">
        <h2 className="dr-title">{t('dr.title')}</h2>
        <div className="avatars" role="radiogroup" aria-label={t('ai.model')}>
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
              <img loading="lazy" decoding="async" src={dressing(a.portrait)} alt="" />
              <span>{a.name}</span>
            </button>
          ))}
        </div>

        <nav className="cat-list" aria-label={t('adm.category')}>
          {[{ id: 'all' as const }, ...CATEGORIES].map((c) => {
            const count = catalog.cabine.filter((p) => p.model && p.shape === avatar.shape && (c.id === 'all' || p.category === c.id)).length;
            if (!count) return null;
            return (
              <button key={c.id} className={category === c.id ? 'active' : ''} onClick={() => setCategory(c.id)}>
                {c.id === 'all' ? t('cat.allSee') : t(`cat.${c.id}.pl` as TKey)} <small>{count}</small>
              </button>
            );
          })}
        </nav>

        {mySaved.length > 0 && (
          <div className="my-dressing">
            <p className="eyebrow">{t('dr.myDressing')}</p>
            {mySaved.map((o) => {
              const items = o.items.map((k) => catalog.productByKey(k)).filter((p): p is Product => !!p);
              return (
                <div key={o.id} className="saved-outfit">
                  <button className="saved-thumbs" onClick={() => { setAvatar(o.avatar); setOutfit(items); setLookIdx(null); }} title={t('dr.wear')}>
                    {items.slice(0, 3).map((p) => <img loading="lazy" decoding="async" key={p.key} src={productImage(p)} alt="" />)}
                  </button>
                  <div className="saved-info">
                    <span>{o.name}</span>
                    <small className="muted">{price(items.reduce((n, p) => n + effectivePrice(p), 0))}</small>
                  </div>
                  <button className="icon-btn mini" onClick={() => items.forEach((p) => addToCart(p.key))} aria-label={t('dr.addOutfit')}><ShoppingBag size={14} /></button>
                  <button className="icon-btn mini" onClick={() => remove(o.id)} aria-label={t('dr.delete')}><Trash2 size={14} /></button>
                </div>
              );
            })}
          </div>
        )}

        <div className="look-list">
          <p className="eyebrow">{t('dr.looks')}</p>
          {looks.map((l, i) => (
            <button key={l.name} className={lookIdx === i ? 'active' : ''} onClick={() => applyLook(i)}>
              <span>{t('rw.look', { n: pad(i + 1) })}</span> {l.name}
            </button>
          ))}
        </div>
      </aside>

      {/* ——— Scène ——— */}
      <div className={`dr-stage amb-${ambiance} mode-${mode}`} ref={stageRef}>
        <div className="mode-switch" role="radiogroup" aria-label={t('dr.mode')}>
          <button role="radio" aria-checked={mode === 'real'} className={mode === 'real' ? 'active' : ''} onClick={() => setMode('real')}>{t('dr.modeReal')}</button>
          <button role="radio" aria-checked={mode === '3d'} className={mode === '3d' ? 'active' : ''} onClick={() => setMode('3d')}>{t('dr.mode3d')}</button>
        </div>
        {mode === 'real' ? (
          <RealStage shape={avatar.shape} selected={tryOn} outfit={outfit} onUse3d={() => setMode('3d')} />
        ) : (
          <>
            <Suspense fallback={null}><Stage3D avatar={avatar} outfit={outfit} tints={tints} view={view} spin={spin} spinSpeed={rec !== null ? 10 : 1.1} ghosts={ghosts} hq={wide} ambiance={ambiance} focus={focus} glance={glance} onFocus={setFocus} onReady={() => setReady(true)} silhouette={silhouette} fabrics={fabrics} /></Suspense>
            {!ready && (
              <div className="stage-loading">
                <img className="stage-poster" src={asset(`dressing/portraits/${avatar.id}.webp`)} alt="" decoding="async" fetchPriority="high" />
                <span>{t('dr.preparing', { name: avatar.name })}</span>
              </div>
            )}
          </>
        )}

        <div className="look-label">
          <p className="eyebrow">{t('shop.eyebrow')}</p>
          <h1>{lookIdx !== null ? t('rw.look', { n: pad(lookIdx + 1) }) : t('dr.yourLook')}</h1>
          <p>{lookIdx !== null ? looks[lookIdx].name : `${avatar.name} · ${t('common.pieces', { n: outfit.length })}`}</p>
        </div>

        <button className="look-nav prev" onClick={() => applyLook((lookIdx ?? 0) - 1)} aria-label={t('dr.prevLook')}>
          <ChevronLeft size={22} />
        </button>
        <button className="look-nav next" onClick={() => applyLook((lookIdx ?? -1) + 1)} aria-label={t('dr.nextLook')}>
          <ChevronRight size={22} />
        </button>

        <div className="stage-tools-r">
          {mode === '3d' && (
            <button className={silOn ? 'icon-btn sil-btn desktop-only on' : 'icon-btn sil-btn desktop-only'} onClick={() => { setSilOpen((o) => !o); setTisOpen(false); }} aria-expanded={silOpen}
              aria-label={t('sil.open')} title={t('sil.open')}>
              <PersonStanding size={18} />
            </button>
          )}
          {mode === '3d' && (
            <button className={Object.keys(fabrics).length ? 'icon-btn sil-btn desktop-only on' : 'icon-btn sil-btn desktop-only'} onClick={() => { setTisOpen((o) => !o); setSilOpen(false); }} aria-expanded={tisOpen}
              aria-label={t('tis.open')} title={t('tis.open')}>
              <Palette size={18} />
            </button>
          )}
          <div className="views desktop-only" role="radiogroup" aria-label={t('dr.framing')}>
            {VIEW_LABELS.map((v) => (
              <button key={v.id} role="radio" aria-checked={view === v.id} className={view === v.id ? 'active' : ''} onClick={() => changeView(v.id)}>
                {t(v.label)}
              </button>
            ))}
          </div>
          <button className="icon-btn" onClick={() => setSpin((s) => !s)} aria-label={spin ? t('dr.stopSpin') : t('dr.spin')} title={t('dr.spin')}>
            {spin ? <Pause size={18} /> : <Play size={18} />}
          </button>
          <button className={poll.length ? 'icon-btn poll-btn on' : 'icon-btn poll-btn'} onClick={addPoll} aria-label={t('poll.add')} title={t('poll.add')}>
            <Vote size={18} />
            {poll.length > 0 && <span className="poll-count" aria-hidden>{poll.length}</span>}
          </button>
          <button className="icon-btn" onClick={share} aria-label={t('dr.share')} title={t('dr.share')}>
            <Share2 size={18} />
          </button>
          {canRecord() && (
            <button className={rec !== null ? 'icon-btn rec on' : 'icon-btn rec'} onClick={video} disabled={!outfit.length || rec !== null}
              aria-label={t('vid.make')} title={t('vid.make')} style={rec !== null ? { ['--p' as string]: `${Math.round(rec * 100)}%` } : undefined}>
              <Clapperboard size={17} />
            </button>
          )}
          {/* Mobile : un bouton fait défiler les cadrages, un autre les ambiances */}
          <button className="icon-btn mobile-only" onClick={() => changeView(VIEW_LABELS[(VIEW_LABELS.findIndex((v) => v.id === view) + 1) % VIEW_LABELS.length].id)} aria-label={`${t('dr.framing')} : ${t(VIEW_LABELS.find((v) => v.id === view)!.label)}`} title={t('dr.framing')}>
            <ZoomIn size={17} />
          </button>
          <button className="icon-btn mobile-only" onClick={() => setAmbiance(ambiance === 'studio' ? 'jour' : ambiance === 'jour' ? 'soiree' : 'studio')} aria-label={`${t('dr.ambiance')} : ${t(`amb.${ambiance}`)}`} title={t('dr.ambiance')}>
            {ambiance === 'studio' ? <Lightbulb size={17} /> : ambiance === 'jour' ? <Sun size={17} /> : <Moon size={17} />}
          </button>
          <div className="ambiances desktop-only" role="radiogroup" aria-label={t('dr.ambiance')}>
            {(Object.keys(AMBIANCES) as Ambiance[]).map((a) => (
              <button key={a} role="radio" aria-checked={ambiance === a} className={ambiance === a ? 'icon-btn active' : 'icon-btn'} onClick={() => setAmbiance(a)} title={t(`amb.${a}`)} aria-label={t(`amb.${a}`)}>
                {a === 'studio' ? <Lightbulb size={17} /> : a === 'jour' ? <Sun size={17} /> : <Moon size={17} />}
              </button>
            ))}
          </div>
        </div>
        {focus ? (
          <button className="btn small focus-exit" onClick={() => setFocus(null)}>
            <ZoomOut size={15} /> {t('dr.overview')}
          </button>
        ) : (
          <p className="drag-hint">
            <Rotate3d size={14} /> {t('dr.hint')}
          </p>
        )}
        <PollTray />
        {toast && <div className="stage-toast">{toast}</div>}
        {/* Mobile : pastille sous le titre (la colonne d'outils est déjà pleine) */}
        {mode === '3d' && !silOpen && !tisOpen && (
          <div className="sil-fabs mobile-only">
            <button className={silOn ? 'sil-fab on' : 'sil-fab'} onClick={() => setSilOpen(true)}>
              <PersonStanding size={15} /> {t('sil.open')}
            </button>
            <button className={Object.keys(fabrics).length ? 'sil-fab on' : 'sil-fab'} onClick={() => setTisOpen(true)}>
              <Palette size={15} /> {t('tis.open')}
            </button>
          </div>
        )}
        {mode === '3d' && tisOpen && !silOpen && (
          <TissuPanel outfit={outfit} fabrics={fabrics} setFabric={setFabric} piece={tisPiece} setPiece={setTisPiece} capture={captureStage} onClose={() => setTisOpen(false)} />
        )}
        {mode === '3d' && silOpen && (
          <Suspense fallback={null}>
            <SilhouettePanel avatar={avatar} onClose={() => setSilOpen(false)} />
          </Suspense>
        )}

        {/* Rangée des pièces portées (façon borne en magasin) */}
        <div className="worn-bar">
          <div className="worn-items">
            {outfit.map((p) => (
              <div key={p.key} className="worn-item">
                <img loading="lazy" decoding="async" src={productImage(p)} alt={p.name} />
                {canTakeOff(p.key) && (
                  <button onClick={() => takeOff(p.key)} aria-label={t('dr.remove', { name: p.name })}>
                    <X size={12} />
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="worn-total">
            <button className="icon-btn mini" onClick={saveOutfit} aria-label={t('dr.save')} title={t('dr.save')}>
              <Heart size={15} />
            </button>
            <button className="size-badge" onClick={() => setSizeOpen(true)} title={t('size.title')}>
              <Ruler size={14} /> {advice ? `${advice.top} · ${advice.bottom}` : t('dr.mySize')}
            </button>
            <strong>{price(total)}</strong>
            <button className="btn primary small" onClick={addLook} disabled={!outfit.length}>
              {added ? <Check size={16} /> : <ShoppingBag size={16} />}
              {added ? t('dr.added') : t('dr.addLook')}
            </button>
          </div>
        </div>
      </div>

      {/* ——— Colonne droite : pièces ——— */}
      <aside className="dr-right">
        <div className="dr-right-head">
          <h3>{category === 'all' ? t('dr.allCollection') : t(`cat.${category}.pl` as TKey)}</h3>
          <span className="muted small">{t('dr.nPieces', { n: products.length })}</span>
        </div>
        {suggestions.length > 0 && (
          <div className="suggest">
            <p className="eyebrow"><Sparkles size={13} /> {t('dr.complete')}</p>
            <div className="suggest-row">
              {suggestions.map((p) => (
                <button key={p.key} className="suggest-item" onClick={() => { wear(p); setLookIdx(null); }} title={t('dr.tryName', { name: p.name })}>
                  <img loading="lazy" decoding="async" src={productImage(p)} alt="" />
                  <span>{p.name}</span>
                  <small>{price(effectivePrice(p))} <Plus size={12} /></small>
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
                <button className="pcard-media" onClick={() => toggle(p)} aria-pressed={on} aria-label={on ? t('dr.remove', { name: p.name }) : t('dr.tryName', { name: p.name })}>
                  <img src={productImage(p)} alt="" loading="lazy" />
                  {p.status === 'rupture' && <span className="badge-status out">{t('common.outOfStock')}</span>}
                  {p.status !== 'rupture' && p.promoPrice && <span className="badge-status promo">{t('common.promo')}</span>}
                  {on && <span className="pcard-check"><Check size={14} /></span>}
                </button>
                <div className="pcard-body">
                  <span className="pcard-name">{p.name}</span>
                  <span className="pcard-price">{p.promoPrice ? <><s>{price(p.price)}</s> {price(p.promoPrice)}</> : price(p.price)}</span>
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
                    <button className="btn tiny" onClick={() => addToCart(p.key)} disabled={p.status === 'rupture'}>
                      <ShoppingBag size={13} /> {t('dr.cart')}
                    </button>
                    {p.category !== 'shoes' && (
                      <button className="btn tiny" onClick={() => { select(p.key); onTry('ai'); }} title={t('dr.aiTitle')}>
                        <Sparkles size={13} /> {t('dr.ai')}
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
              <Camera size={15} /> {t('dr.seeOnMe')}
            </button>
          </div>
        )}
      </aside>
      {sizeOpen && <SizeAdvisor gender={avatar.shape} onClose={() => setSizeOpen(false)} onAdvice={() => setMeasuresVersion((v) => v + 1)} />}
    </section>
  );
}
