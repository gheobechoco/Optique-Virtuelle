import Logo from './components/ui/Logo';
import Toaster from './components/ui/Toaster';
import AvisDialog from './components/ui/AvisDialog';
import { openAvis } from './lib/avis';
import BackToTop from './components/ui/BackToTop';
import { OPEN_CART } from './lib/fx';
import { lazy, Suspense, useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { Box, Camera, CloudSun, Clapperboard, LayoutGrid, Scissors, ShoppingBag, Sparkles, UserRound } from 'lucide-react';
import Catalog from './components/catalog/Catalog';
import CartDrawer from './components/ui/CartDrawer';
import PwaPrompt from './components/ui/PwaPrompt';
import Prefs from './components/ui/Prefs';
import { productImage } from './data/wardrobe';
import { useShop } from './state/shop';
import { useStoreCatalog } from './state/catalog';
import { countTry } from './admin/storageService';
import { useT, type TKey } from './i18n';
import { remindTomorrow } from './state/coach';
import { captureSource } from './lib/affiche';
import { useEco } from './lib/eco';
import EcoGate from './components/ui/EcoGate';
import { SocialIcon } from './components/ui/Brand';
import { BOUTIQUE } from './data/boutique';

// Source de la visite (statut, affiche, parrainage…), lue une fois au chargement
captureSource();

// Modules lourds chargés à la demande (Three.js, MediaPipe, client Gradio, espace admin)
const DressingRoom = lazy(() => import('./components/dressing-room/DressingRoom'));
const Runway = lazy(() => import('./components/runway/Runway'));
const LiveArMirror = lazy(() => import('./components/try-on-ar/LiveArMirror'));
const AiTryOnStudio = lazy(() => import('./components/try-on-ai/AiTryOnStudio'));
const StyleCoach = lazy(() => import('./components/coach/StyleCoach'));
const InfoPage = lazy(() => import('./components/ui/InfoPage'));
const Espace = lazy(() => import('./components/espace/Espace'));
const AdminDashboard = lazy(() => import('./admin/AdminDashboard'));
const Atelier = lazy(() => import('./components/atelier/Atelier'));
const Partenaire = lazy(() => import('./components/atelier/Partenaire'));
const Suivi = lazy(() => import('./components/atelier/Suivi'));
const SuiviCommande = lazy(() => import('./components/atelier/Suivi').then((m) => ({ default: m.SuiviCommande })));
const Groupe = lazy(() => import('./components/groupe/Groupe'));
const MesuresRecues = lazy(() => import('./components/atelier/MesuresRecues'));
const FaisMoi = lazy(() => import('./components/atelier/FaisMoi'));
const Armoire = lazy(() => import('./components/espace/Armoire'));
const Fil = lazy(() => import('./components/createurs/Fil'));
const Couturiers = lazy(() => import('./components/createurs/Couturiers'));

export type Mode = 'defile' | 'cabine' | 'shop' | 'coach' | 'ar' | 'ai';
type Route = Mode | 'admin' | 'infos' | 'espace' | 'atelier' | 'partenaire' | 'suivi' | 'groupe' | 'mesures' | 'fais' | 'armoire' | 'fil' | 'couturiers';
/** Réseaux renseignés par la boutique (aucun par défaut : on n'invente pas de compte). */
const RESEAUX = Object.entries(BOUTIQUE.reseaux ?? {}).filter(([, u]) => !!u) as [ 'facebook' | 'instagram' | 'tiktok' | 'linkedin', string][];

const PAGES = ['admin', 'infos', 'espace', 'atelier', 'partenaire', 'couturiers'] as const;

const TABS: { id: Mode; label: TKey; Icon: typeof Box }[] = [
  { id: 'defile', label: 'nav.defile', Icon: Clapperboard },
  { id: 'cabine', label: 'nav.cabine', Icon: Box },
  { id: 'shop', label: 'nav.shop', Icon: LayoutGrid },
  { id: 'coach', label: 'nav.coach', Icon: CloudSun },
  { id: 'ar', label: 'nav.ar', Icon: Camera },
  { id: 'ai', label: 'nav.ai', Icon: Sparkles },
];

// Routes en « #… » : compatibles GitHub Pages (pas de 404 au rechargement)
const routeFromHash = (): Route => {
  const h = location.hash.slice(1).replace(/^\//, '');
  if ((PAGES as readonly string[]).includes(h)) return h as Route;
  // Liens reçus par WhatsApp : suivi d'une commande ou d'un cadeau, commande de groupe (données dans le lien)
  if (h.startsWith('suivi/') || h.startsWith('cmd/')) return 'suivi'; // « cmd/<jeton> » : commande enregistrée sur le serveur
  if (h.startsWith('groupe/')) return 'groupe';
  if (h === 'fais' || h.startsWith('fais/')) return 'fais'; // « Fais-moi la même » (lien ou affiche d'un atelier)
  if (h === 'armoire' || h.startsWith('armoire/')) return 'armoire'; // « Mon armoire » (mes propres vêtements)
  if (h === 'fil' || h.startsWith('fil/')) return 'fil'; // fil « Créations des ateliers »
  if (h.startsWith('mesures/')) return 'mesures'; // QR « Mon code mesures » scanné par un tailleur
  if (h.startsWith('p/')) return 'shop'; // lien partagé vers une fiche article (#p/female/…)
  return TABS.some((t) => t.id === h) ? (h as Mode) : 'defile';
};

const SCROLL_PAGES: string[] = ['shop', 'coach', 'infos', 'espace', 'atelier', 'partenaire', 'suivi', 'groupe', 'mesures', 'fais', 'armoire', 'fil', 'couturiers'];

export default function App() {
  const [route, setRoute] = useState<Route>(routeFromHash);
  const [cartOpen, setCartOpen] = useState(false);
  const { avatar, selected, select, cartCount, addToCart } = useShop();
  const { products, cabine } = useStoreCatalog();
  const { t } = useT();
  const eco = useEco();

  // Rappel la veille d'un événement du Styliste (à l'ouverture de l'application)
  useEffect(() => {
    remindTomorrow((e) => t('coach.remindTitle', { title: e.title }), t('coach.remindBody')).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // « Voir le panier » depuis une notification
  useEffect(() => {
    const open = () => setCartOpen(true);
    window.addEventListener(OPEN_CART, open);
    return () => window.removeEventListener(OPEN_CART, open);
  }, []);

  useEffect(() => {
    const onHash = () => setRoute(routeFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = (m: Route) => {
    if (m !== route) location.hash = m === 'defile' ? '' : m;
    setRoute(m);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (route === 'admin') {
    return (
      <ErrorBoundary>
        <Suspense fallback={<div className="loading">…</div>}>
          <AdminDashboard onExit={() => go('defile')} />
        </Suspense>
      </ErrorBoundary>
    );
  }
  const mode = route;
  // Économie de données : la 3D attend que la cliente la demande
  const gated = eco.gate3d && (mode === 'cabine' || mode === 'ar');

  // Pièces essayables en AR / IA : la silhouette courante, hors chaussures et accessoires, en stock
  // (les articles « photo » sont des photos portées : pas de visuel détouré pour l'AR)
  const rail = [...new Map([...products, ...cabine].map((p) => [p.key, p])).values()]
    .filter((p) => p.origin !== 'photo' && p.shape === avatar.shape && p.category !== 'shoes' && p.category !== 'accessory');

  return (
    <div className={`app mode-${mode}`}>
      <header className="topbar">
        <button className="brand" onClick={() => go('defile')}>
          <Logo />
          <span className="brand-name">Tissoir</span>
        </button>
        <nav className="tabs desktop-only" aria-label={t('nav.sections')}>
          {TABS.map(({ id, label }) => (
            <button key={id} className={mode === id ? 'tab active' : 'tab'} onClick={() => go(id)}>
              {t(label)}
            </button>
          ))}
        </nav>
        <Prefs onAdmin={() => go('admin')} />
        <button className={route === 'fil' ? 'icon-btn active' : 'icon-btn'} onClick={() => go('fil')} aria-label={t('cr.title')} title={t('cr.title')}>
          <Scissors size={19} />
        </button>
        <button className={route === 'espace' ? 'icon-btn active' : 'icon-btn'} onClick={() => go('espace')} aria-label={t('esp.title')} title={t('esp.title')}>
          <UserRound size={19} />
        </button>
        <button className="icon-btn cart-btn" onClick={() => setCartOpen(true)} aria-label={t('nav.cart', { n: cartCount })}>
          <ShoppingBag size={20} />
          {cartCount > 0 && <span className="badge bump" key={cartCount}>{cartCount}</span>}
        </button>
      </header>

      <main className={mode === 'cabine' || mode === 'defile' ? 'wide' : ''}>
        {(mode === 'ar' || mode === 'ai') && (
          <div className="rail" aria-label={t('ai.garment')}>
            {rail.map((p) => (
              <button
                key={p.key}
                className={p.key === selected.key ? 'rail-item active' : 'rail-item'}
                onClick={() => { select(p.key); countTry(p.key); }}
                title={p.name}
              >
                <img loading="lazy" decoding="async" src={productImage(p)} alt={p.name} />
              </button>
            ))}
            <button className="btn tiny dark rail-add" onClick={() => addToCart(selected.key)} disabled={selected.status === 'rupture'}>
              <ShoppingBag size={14} /> {t('nav.add')}
            </button>
          </div>
        )}

        <ErrorBoundary key={mode} onShop={mode === 'shop' ? undefined : () => go('shop')}>
        <Suspense fallback={<div className="loading">{t('nav.loading')}</div>}>
          <div className="view" key={mode}>
          {gated && <EcoGate heavy={mode === 'ar' ? 15 : 4} onShop={() => go('shop')} />}
          {mode === 'defile' && <Runway onTry={() => go('cabine')} />}
          {!gated && mode === 'cabine' && <DressingRoom onTry={go} />}
          {mode === 'shop' && <Catalog onTry={go} />}
          {mode === 'coach' && <StyleCoach onGo={go} />}
          {mode === 'infos' && <InfoPage />}
          {mode === 'espace' && <Espace />}
          {mode === 'atelier' && <Atelier />}
          {mode === 'partenaire' && <Partenaire />}
          {mode === 'suivi' && (location.hash.startsWith('#cmd/')
            ? <SuiviCommande key={location.hash} jeton={location.hash.slice(5)} />
            : <Suivi data={location.hash.slice(7)} />)}
          {mode === 'groupe' && <Groupe data={location.hash.slice(8)} />}
          {mode === 'mesures' && <MesuresRecues data={location.hash.slice(9)} />}
          {mode === 'fais' && <FaisMoi data={location.hash.slice(6)} />}
          {mode === 'armoire' && <Armoire />}
          {mode === 'fil' && <Fil />}
          {mode === 'couturiers' && <Couturiers />}
          {!gated && mode === 'ar' && <LiveArMirror />}
          {mode === 'ai' && <AiTryOnStudio />}
          </div>
        </Suspense>
        </ErrorBoundary>
      </main>

      <nav className="bottom-nav mobile-only" aria-label={t('nav.sections')}>
        {TABS.map(({ id, label, Icon }) => (
          <button key={id} className={mode === id ? 'active' : ''} onClick={() => go(id)}>
            <Icon size={20} />
            <span>{t(label)}</span>
          </button>
        ))}
      </nav>

      {(mode === 'shop' || mode === 'infos' || mode === 'coach' || mode === 'espace' || mode === 'atelier' || mode === 'partenaire' || mode === 'suivi' || mode === 'groupe' || mode === 'mesures' || mode === 'fais' || mode === 'armoire' || mode === 'fil' || mode === 'couturiers') && (
        <footer className="site-footer">
          <a href="#infos" onClick={(e) => { e.preventDefault(); go('infos'); }}>{t('info.link')}</a>
          <span>·</span>
          <a href="#infos" onClick={(e) => { e.preventDefault(); go('infos'); setTimeout(() => document.getElementById('confidentialite')?.scrollIntoView(), 300); }}>{t('info.privacy')}</a>
          <span>·</span>
          <button type="button" className="linkish" onClick={() => openAvis()}>{t('avis.link')}</button>
          <span>·</span>
          <span>© {new Date().getFullYear()} Tissoir</span>
          {RESEAUX.length > 0 && (
            <span className="footer-social">
              {RESEAUX.map(([r, url]) => <a key={r} href={url} target="_blank" rel="noopener noreferrer" aria-label={r}><SocialIcon name={r} size={22} /></a>)}
            </span>
          )}
        </footer>
      )}
      {cartOpen && <CartDrawer onClose={() => setCartOpen(false)} onInfo={() => { setCartOpen(false); go('infos'); }} />}
      <PwaPrompt />
      <Toaster />
      <AvisDialog />
      {SCROLL_PAGES.includes(mode) && <BackToTop />}
    </div>
  );
}
