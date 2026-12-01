import { lazy, Suspense, useEffect, useState } from 'react';
import { Box, Camera, Clapperboard, LayoutGrid, ShoppingBag, Sparkles } from 'lucide-react';
import Catalog from './components/catalog/Catalog';
import CartDrawer from './components/ui/CartDrawer';
import PwaPrompt from './components/ui/PwaPrompt';
import { PRODUCTS, dressing } from './data/wardrobe';
import { useShop } from './state/shop';

// Modules lourds chargés à la demande (Three.js, MediaPipe, client Gradio)
const DressingRoom = lazy(() => import('./components/dressing-room/DressingRoom'));
const Runway = lazy(() => import('./components/runway/Runway'));
const LiveArMirror = lazy(() => import('./components/try-on-ar/LiveArMirror'));
const AiTryOnStudio = lazy(() => import('./components/try-on-ai/AiTryOnStudio'));

export type Mode = 'defile' | 'cabine' | 'shop' | 'ar' | 'ai';

const TABS: { id: Mode; label: string; Icon: typeof Box }[] = [
  { id: 'defile', label: 'Défilé', Icon: Clapperboard },
  { id: 'cabine', label: 'Cabine 3D', Icon: Box },
  { id: 'shop', label: 'Collection', Icon: LayoutGrid },
  { id: 'ar', label: 'Miroir AR', Icon: Camera },
  { id: 'ai', label: 'Essayage IA', Icon: Sparkles },
];

const modeFromHash = (): Mode => {
  const h = location.hash.slice(1) as Mode;
  return TABS.some((t) => t.id === h) ? h : 'defile';
};

export default function App() {
  const [mode, setMode] = useState<Mode>(modeFromHash);
  const [cartOpen, setCartOpen] = useState(false);
  const { avatar, selected, select, cartCount, addToCart } = useShop();

  useEffect(() => {
    const onHash = () => setMode(modeFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = (m: Mode) => {
    if (m !== mode) location.hash = m === 'defile' ? '' : m;
    setMode(m);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Pièces essayables en AR / IA : la silhouette courante, hors chaussures
  const rail = PRODUCTS.filter((p) => p.shape === avatar.shape && p.category !== 'shoes');

  return (
    <div className={`app mode-${mode}`}>
      <header className="topbar">
        <button className="brand" onClick={() => go('defile')}>
          <span className="brand-mark" aria-hidden>OV</span>
          Optique Virtuelle
        </button>
        <nav className="tabs desktop-only" aria-label="Cabines">
          {TABS.map(({ id, label }) => (
            <button key={id} className={mode === id ? 'tab active' : 'tab'} onClick={() => go(id)}>
              {label}
            </button>
          ))}
        </nav>
        <button className="icon-btn cart-btn" onClick={() => setCartOpen(true)} aria-label={`Panier (${cartCount})`}>
          <ShoppingBag size={20} />
          {cartCount > 0 && <span className="badge">{cartCount}</span>}
        </button>
      </header>

      <main className={mode === 'cabine' || mode === 'defile' ? 'wide' : ''}>
        {(mode === 'ar' || mode === 'ai') && (
          <div className="rail" aria-label="Choisir un vêtement">
            {rail.map((p) => (
              <button key={p.key} className={p.key === selected.key ? 'rail-item active' : 'rail-item'} onClick={() => select(p.key)} title={p.name}>
                <img src={dressing(p.thumb)} alt={p.name} />
              </button>
            ))}
            <button className="btn tiny dark rail-add" onClick={() => addToCart(selected.key)}>
              <ShoppingBag size={14} /> Ajouter
            </button>
          </div>
        )}

        <Suspense fallback={<div className="loading">Ouverture de la cabine…</div>}>
          {mode === 'defile' && <Runway onTry={() => go('cabine')} />}
          {mode === 'cabine' && <DressingRoom onTry={go} />}
          {mode === 'shop' && <Catalog onTry={go} />}
          {mode === 'ar' && <LiveArMirror />}
          {mode === 'ai' && <AiTryOnStudio />}
        </Suspense>
      </main>

      <nav className="bottom-nav mobile-only" aria-label="Cabines">
        {TABS.map(({ id, label, Icon }) => (
          <button key={id} className={mode === id ? 'active' : ''} onClick={() => go(id)}>
            <Icon size={20} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {cartOpen && <CartDrawer onClose={() => setCartOpen(false)} />}
      <PwaPrompt />
    </div>
  );
}
