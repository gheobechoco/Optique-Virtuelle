import { useState } from 'react';
import { Box, Camera, ShoppingBag, Sparkles } from 'lucide-react';
import { AVATARS, CATEGORIES, PRODUCTS, dressing, type Category, type Product, type Shape } from '../../data/wardrobe';
import { useShop } from '../../state/shop';
import { price } from '../../lib/format';
import type { Mode } from '../../App';

export default function Catalog({ onTry }: { onTry: (mode: Mode) => void }) {
  const { avatar, setAvatar, wear, select, addToCart } = useShop();
  const [shape, setShape] = useState<Shape>(avatar.shape);
  const [filter, setFilter] = useState<Category | 'all'>('all');
  const items = PRODUCTS.filter((p) => p.shape === shape && (filter === 'all' || p.category === filter));

  const tryIn = (p: Product, mode: Mode) => {
    if (avatar.shape !== p.shape) setAvatar(AVATARS.find((a) => a.shape === p.shape)!.id);
    wear(p); // mises à jour d'état en file : appliquée après le changement éventuel de silhouette
    select(p.key);
    onTry(mode);
  };

  return (
    <section>
      <div className="hero">
        <p className="eyebrow">Collection Racines · 2026</p>
        <h1>Essayez avant d’aimer.</h1>
        <p className="muted">
          Chaque pièce existe en 3D : enfilez-la sur un mannequin réaliste, voyez-la sur vous en réalité augmentée ou sur
          votre photo grâce à l’IA.
        </p>
      </div>

      <div className="chips" role="tablist" aria-label="Rayon">
        {(['female', 'male'] as Shape[]).map((s) => (
          <button key={s} role="tab" aria-selected={shape === s} className={shape === s ? 'chip active' : 'chip'} onClick={() => setShape(s)}>
            {s === 'female' ? 'Femme' : 'Homme'}
          </button>
        ))}
        <span className="chip-sep" aria-hidden />
        {[{ id: 'all' as const, plural: 'Tout' }, ...CATEGORIES].map((c) =>
          PRODUCTS.some((p) => p.shape === shape && (c.id === 'all' || p.category === c.id)) ? (
            <button key={c.id} className={filter === c.id ? 'chip active' : 'chip'} onClick={() => setFilter(c.id)}>
              {c.plural}
            </button>
          ) : null,
        )}
      </div>

      <div className="grid">
        {items.map((p) => (
          <article key={p.key} className="card">
            <button className="card-media" onClick={() => tryIn(p, 'cabine')} aria-label={`Essayer ${p.name} en 3D`}>
              <img src={dressing(p.thumb)} alt={p.name} loading="lazy" />
            </button>
            <div className="card-body">
              <div className="card-title">
                <h3>{p.name}</h3>
                <span>{price(p.price)}</span>
              </div>
              <p className="muted small">{p.description}</p>
              <div className="card-actions">
                <button className="btn tiny" onClick={() => tryIn(p, 'cabine')} title="Cabine 3D">
                  <Box size={15} /> 3D
                </button>
                {p.category !== 'shoes' && (
                  <>
                    <button className="btn tiny" onClick={() => tryIn(p, 'ar')} title="Miroir AR">
                      <Camera size={15} /> AR
                    </button>
                    <button className="btn tiny" onClick={() => tryIn(p, 'ai')} title="Essayage IA">
                      <Sparkles size={15} /> IA
                    </button>
                  </>
                )}
                <button className="btn tiny dark" onClick={() => addToCart(p.key)} aria-label={`Ajouter ${p.name} au panier`}>
                  <ShoppingBag size={15} />
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>

      <p className="fineprint">
        Vêtements, avatars et textures : bibliothèque libre de droits (CC0) de la communauté MakeHuman, assemblée avec
        Blender.
      </p>
    </section>
  );
}
