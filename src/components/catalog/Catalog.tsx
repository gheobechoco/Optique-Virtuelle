import { useState } from 'react';
import { Box, Camera, ShoppingBag, Sparkles } from 'lucide-react';
import { asset, CATEGORY_LABELS, COLLECTION, type GarmentCategory } from '../../data/collection';
import { useShop } from '../../state/shop';
import type { Mode } from '../../App';
import { price } from '../../lib/format';


export default function Catalog({ onTry }: { onTry: (mode: Mode) => void }) {
  const { selected, select, addToCart } = useShop();
  const [filter, setFilter] = useState<GarmentCategory | 'all'>('all');
  const items = COLLECTION.filter((g) => filter === 'all' || g.category === filter);

  return (
    <section>
      <div className="hero">
        <p className="eyebrow">Collection Automne</p>
        <h1>Essayez avant d’aimer.</h1>
        <p className="muted">
          Trois cabines virtuelles : un mannequin 3D, un miroir en réalité augmentée et un essayage photo par IA.
        </p>
      </div>

      <div className="chips" role="tablist" aria-label="Filtrer">
        {(['all', ...Object.keys(CATEGORY_LABELS)] as const).map((c) => (
          <button key={c} role="tab" aria-selected={filter === c} className={filter === c ? 'chip active' : 'chip'} onClick={() => setFilter(c as GarmentCategory | 'all')}>
            {c === 'all' ? 'Tout' : CATEGORY_LABELS[c as GarmentCategory]}
          </button>
        ))}
      </div>

      <div className="grid">
        {items.map((g) => (
          <article key={g.id} className={g.id === selected.id ? 'card selected' : 'card'} onClick={() => select(g.id)}>
            <div className="card-media">
              <img src={asset(g.image)} alt={g.name} loading="lazy" />
            </div>
            <div className="card-body">
              <div className="card-title">
                <h3>{g.name}</h3>
                <span>{price(g.price)}</span>
              </div>
              <p className="muted small">{g.description}</p>
              <div className="card-actions" onClick={(e) => e.stopPropagation()}>
                <button className="btn tiny" onClick={() => { select(g.id); onTry('3d'); }} title="Mannequin 3D">
                  <Box size={15} /> 3D
                </button>
                <button className="btn tiny" onClick={() => { select(g.id); onTry('ar'); }} title="Miroir AR">
                  <Camera size={15} /> AR
                </button>
                <button className="btn tiny" onClick={() => { select(g.id); onTry('ai'); }} title="Essayage IA">
                  <Sparkles size={15} /> IA
                </button>
                <button className="btn tiny dark" onClick={() => addToCart(g.id)} aria-label={`Ajouter ${g.name} au panier`}>
                  <ShoppingBag size={15} />
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
