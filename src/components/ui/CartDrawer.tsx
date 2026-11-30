import { Minus, Plus, X } from 'lucide-react';
import { dressing, productByKey } from '../../data/wardrobe';
import { useShop } from '../../state/shop';
import { price } from '../../lib/format';

export default function CartDrawer({ onClose }: { onClose: () => void }) {
  const { cart, addToCart, removeFromCart, cartTotal } = useShop();
  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()} aria-label="Panier">
        <header>
          <h2>Panier</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Fermer">
            <X size={20} />
          </button>
        </header>
        {cart.length === 0 ? (
          <p className="muted">Votre panier est vide.</p>
        ) : (
          <ul className="cart-list">
            {cart.map((l) => {
              const g = productByKey(l.key);
              if (!g) return null;
              return (
                <li key={l.key}>
                  <img src={dressing(g.thumb)} alt="" />
                  <div>
                    <strong>{g.name}</strong>
                    <span className="muted small">{price(g.price)}</span>
                  </div>
                  <div className="qty">
                    <button onClick={() => removeFromCart(l.key)} aria-label="Retirer un">
                      <Minus size={14} />
                    </button>
                    <span>{l.qty}</span>
                    <button onClick={() => addToCart(l.key)} aria-label="Ajouter un">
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
            <span>Total</span>
            <strong>{price(cartTotal)}</strong>
          </div>
          <button className="btn primary wide" disabled={cart.length === 0} onClick={() => alert('Branchez ici votre paiement (Stripe Checkout, Shopify…).')}>
            Commander
          </button>
        </footer>
      </aside>
    </div>
  );
}
