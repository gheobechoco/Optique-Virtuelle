import { Minus, Plus, X } from 'lucide-react';
import { effectivePrice, productImage } from '../../data/wardrobe';
import { useShop } from '../../state/shop';
import { useStoreCatalog } from '../../state/catalog';
import { useT } from '../../i18n';
import { price } from '../../lib/format';

export default function CartDrawer({ onClose }: { onClose: () => void }) {
  const { cart, addToCart, removeFromCart, cartTotal } = useShop();
  const { productByKey } = useStoreCatalog();
  const { t } = useT();
  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()} aria-label={t('cart.title')}>
        <header>
          <h2>{t('cart.title')}</h2>
          <button className="icon-btn" onClick={onClose} aria-label={t('common.close')}>
            <X size={20} />
          </button>
        </header>
        {cart.length === 0 ? (
          <p className="muted">{t('cart.empty')}</p>
        ) : (
          <ul className="cart-list">
            {cart.map((l) => {
              const g = productByKey(l.key);
              if (!g) return null;
              return (
                <li key={l.key}>
                  <img src={productImage(g)} alt="" />
                  <div>
                    <strong>{g.name}</strong>
                    <span className="muted small">
                      {g.promoPrice ? <><s>{price(g.price)}</s> {price(effectivePrice(g))}</> : price(g.price)}
                    </span>
                  </div>
                  <div className="qty">
                    <button onClick={() => removeFromCart(l.key)} aria-label={t('cart.removeOne')}>
                      <Minus size={14} />
                    </button>
                    <span>{l.qty}</span>
                    <button onClick={() => addToCart(l.key)} aria-label={t('cart.addOne')} disabled={g.status === 'rupture'}>
                      <Plus size={14} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <footer>
          <div className="total">
            <span>{t('cart.total')}</span>
            <strong>{price(cartTotal)}</strong>
          </div>
          <button className="btn primary wide" disabled={cart.length === 0} onClick={() => alert(t('cart.checkoutSoon'))}>
            {t('cart.checkout')}
          </button>
        </footer>
      </aside>
    </div>
  );
}
