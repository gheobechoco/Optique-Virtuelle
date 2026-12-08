import { Shirt, X } from 'lucide-react';
import Hint from '../ui/Hint';
import { useT } from '../../i18n';
import { productImage, type Product } from '../../data/wardrobe';
import { useStoreCatalog } from '../../state/catalog';
import { setOwned, useOwned } from '../../lib/garderobe';

/** « Ma garde-robe » : ce que la cliente possède (achats automatiquement, et « Je l'ai déjà »). */
export default function GardeRobe() {
  const { t } = useT();
  const { productByKey } = useStoreCatalog();
  const owned = useOwned();
  const items = [...owned].map((k) => productByKey(k)).filter((p): p is Product => !!p);
  return (
    <article className="panel glass garde-robe" id="garde-robe">
      <h2><Shirt size={18} /> {t('gr.title')} <Hint>{t('gr.hint')}</Hint></h2>
      {items.length === 0 ? <p className="muted small">{t('gr.empty')}</p> : (
        <ul className="gr-grid">
          {items.map((p) => (
            <li key={p.key}>
              <a href={`#p/${p.key}`} title={p.name}><img src={productImage(p)} alt={p.name} loading="lazy" /></a>
              <small>{p.name}</small>
              <button className="icon-btn mini" onClick={() => setOwned(p.key, false)} aria-label={t('gr.remove', { name: p.name })}><X size={12} /></button>
            </li>
          ))}
        </ul>
      )}
      {items.length > 0 && <a className="btn small ghost" href="#coach">{t('gr.toCoach')}</a>}
    </article>
  );
}
