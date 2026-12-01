import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ShopProvider } from './state/shop';
import { CatalogProvider } from './state/catalog';
import { LangProvider } from './i18n';
import { ThemeProvider } from './theme';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <LangProvider>
        <CatalogProvider>
          <ShopProvider>
            <App />
          </ShopProvider>
        </CatalogProvider>
      </LangProvider>
    </ThemeProvider>
  </StrictMode>,
);
