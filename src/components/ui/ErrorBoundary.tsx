import { Component, type ReactNode } from 'react';
import { RefreshCw, ShoppingBag } from 'lucide-react';
import { useT } from '../../i18n';

/** Le navigateur sait-il afficher la 3D (WebGL) ? */
export function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

// Après une mise en ligne, l'ancien onglet réclame des morceaux de code qui n'existent plus :
// on recharge une fois la page pour récupérer la nouvelle version, au lieu d'afficher une erreur.
const isChunkError = (e: unknown) =>
  /dynamically imported module|Loading chunk|Importing a module script failed|error loading dynamically/i.test(String((e as Error)?.message ?? e));
const RELOADED = 'ov-reloaded-after-update';

function Fallback({ onRetry, onShop }: { onRetry: () => void; onShop?: () => void }) {
  const { t } = useT();
  const webgl = hasWebGL();
  return (
    <div className="panel glass error-box" role="alert">
      <h2>{t('err.title')}</h2>
      <p>{webgl ? t('err.text') : t('err.webgl')}</p>
      <div className="row">
        <button className="btn dark" onClick={onRetry}><RefreshCw size={15} /> {t('err.retry')}</button>
        {onShop && <button className="btn ghost" onClick={onShop}><ShoppingBag size={15} /> {t('err.shop')}</button>}
      </div>
    </div>
  );
}

/** Empêche l'écran blanc : une erreur dans une page (3D, AR, IA…) n'emporte pas tout le site. */
export class ErrorBoundary extends Component<{ children: ReactNode; onShop?: () => void }, { error: unknown }> {
  state = { error: null as unknown };

  static getDerivedStateFromError(error: unknown) {
    return { error };
  }

  componentDidCatch(error: unknown) {
    console.error('[Optique Virtuelle]', error);
    if (isChunkError(error)) {
      try {
        if (!sessionStorage.getItem(RELOADED)) {
          sessionStorage.setItem(RELOADED, '1');
          location.reload();
        }
      } catch {
        /* stockage indisponible : on laisse le message */
      }
    }
  }

  render() {
    if (!this.state.error) return this.props.children;
    return <Fallback onRetry={() => this.setState({ error: null })} onShop={this.props.onShop} />;
  }
}
