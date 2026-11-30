import { lazy, Suspense, useEffect, useState } from 'react';
import { Box, Camera, LayoutGrid, ShoppingBag, Sparkles } from 'lucide-react';
import Catalog from './components/catalog/Catalog';
import CartDrawer from './components/ui/CartDrawer';
import PwaPrompt from './components/ui/PwaPrompt';
import { asset, COLLECTION } from './data/collection';
import { useShop } from './state/shop';

// Modules lourds chargés à la demande (Three.js, MediaPipe, client Gradio)
const Mannequin3DViewer = lazy(() => import('./components/try-on-3d/Mannequin3DViewer'));
const LiveArMirror = lazy(() => import('./components/try-on-ar/LiveArMirror'));
const AiTryOnStudio = lazy(() => import('./components/try-on-ai/AiTryOnStudio'));

export type Mode = 'shop' | '3d' | 'ar' | 'ai';

const TABS: { id: Mode; label: string; Icon: typeof Box }[] = [
  { id: 'shop', label: 'Collection', Icon: LayoutGrid },
  { id: '3d', label: 'Mannequin 3D', Icon: Box },
  { id: 'ar', label: 'Miroir AR', Icon: Camera },
  { id: 'ai', label: 'Essayage IA', Icon: Sparkles },
];

const modeFromHash = (): Mode => {
  const h = location.hash.slice(1) as Mode;
  return TABS.some((t) => t.id === h) ? h : 'shop';
};

export default function App() {
  const [mode, setMode] = useState<Mode>(modeFromHash);
  const [cartOpen, setCartOpen] = useState(false);
  const { selected, select, cartCount, addToCart } = useShop();

  useEffect(() => {
    const onHash = () => setMode(modeFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = (m: Mode) => {
    if (m !== mode) location.hash = m === 'shop' ? '' : m;
    setMode(m);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="app">
      <header className="topbar">
        <button className="brand" onClick={() => go('shop')}>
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

      <main>
        {mode !== 'shop' && (
          <div className="rail" aria-label="Choisir un vêtement">
            {COLLECTION.map((g) => (
              <button key={g.id} className={g.id === selected.id ? 'rail-item active' : 'rail-item'} onClick={() => select(g.id)} title={g.name}>
                <img src={asset(g.image)} alt={g.name} />
              </button>
            ))}
            <button className="btn tiny dark rail-add" onClick={() => addToCart(selected.id)}>
              <ShoppingBag size={14} /> Ajouter
            </button>
          </div>
        )}

        <Suspense fallback={<div className="loading">Ouverture de la cabine…</div>}>
          {mode === 'shop' && <Catalog onTry={go} />}
          {mode === '3d' && <Mannequin3DViewer />}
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
