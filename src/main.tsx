import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { ShopProvider } from './state/shop';
import { CatalogProvider } from './state/catalog';
import { LangProvider } from './i18n';
import { ThemeProvider } from './theme';
import './index.css';
import { installDialogA11y } from './lib/dialogs';

installDialogA11y();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <LangProvider>
        <CatalogProvider>
          <ShopProvider>
            <ErrorBoundary>
              <App />
            </ErrorBoundary>
          </ShopProvider>
        </CatalogProvider>
      </LangProvider>
    </ThemeProvider>
  </StrictMode>,
);

// Statistiques de visite anonymes et sans cookie (Cloudflare Web Analytics) : actives seulement si
// la variable VITE_CF_ANALYTICS_TOKEN est fournie au build (variable GitHub « CF_ANALYTICS_TOKEN »).
const cfToken = import.meta.env.VITE_CF_ANALYTICS_TOKEN as string | undefined;
if (cfToken && import.meta.env.PROD) {
  const s = document.createElement('script');
  s.defer = true;
  s.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  s.dataset.cfBeacon = JSON.stringify({ token: cfToken });
  document.head.appendChild(s);
}
