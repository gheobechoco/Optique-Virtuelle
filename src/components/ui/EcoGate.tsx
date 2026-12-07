import { Box, LayoutGrid, WifiLow } from 'lucide-react';
import { useT } from '../../i18n';
import { allow3d, setEco } from '../../lib/eco';

/** Remplace la 3D en mode « économie de données » : rien ne se télécharge tant que la cliente ne le demande pas. */
export default function EcoGate({ heavy, onShop }: { heavy: number; onShop: () => void }) {
  const { t } = useT();
  return (
    <section className="eco-gate">
      <div className="panel glass">
        <WifiLow size={34} />
        <h1>{t('eco.title')}</h1>
        <p className="muted">{t('eco.text', { mb: heavy })}</p>
        <div className="mb-actions">
          <button className="btn primary" onClick={allow3d}><Box size={16} /> {t('eco.load')}</button>
          <button className="btn" onClick={onShop}><LayoutGrid size={16} /> {t('eco.shop')}</button>
        </div>
        <button className="link-btn" onClick={() => setEco(false)}>{t('eco.off')}</button>
      </div>
    </section>
  );
}
