import { describe, expect, it } from 'vitest';
import { avancerLiv, nouvelleLivraison, parseOrder, suivanteLiv } from '../lib/livraison';

const MSG = `Bonjour Tissoir, je souhaite commander :

• 1 × Robe Ankara Fuchsia (taille M) — 17 000 FCFA
• 2 × Top Wax Lomé — 29 000 FCFA

Sous-total : 46 000 FCFA
Livraison (Libreville centre) : 1 500 FCFA
Total : 47 500 FCFA

Nom : Awa N.
Téléphone : 077 00 00 00
Adresse / quartier : Louis, près de la pharmacie
Référence : TIS-261209-AB23CD`;

describe('suivi de livraison', () => {
  it('lit le message de commande WhatsApp', () => {
    expect(parseOrder(MSG)).toEqual({
      ref: 'TIS-261209-AB23CD', nom: 'Awa N.', tel: '077 00 00 00', adresse: 'Louis, près de la pharmacie', zone: 'Libreville centre',
      articles: ['1 × Robe Ankara Fuchsia (taille M)', '2 × Top Wax Lomé'],
    });
  });
  it('avance étape par étape jusqu’à « livrée »', () => {
    let l = nouvelleLivraison({ boutique: { nom: 'T', tel: '' } });
    const seen = [l.etape];
    for (let n = suivanteLiv(l); n; n = suivanteLiv(l)) { l = avancerLiv(l, n); seen.push(l.etape); }
    expect(seen).toEqual(['confirmee', 'preparee', 'en_route', 'livree']);
    expect(l.hist).toHaveLength(4);
    expect(suivanteLiv({ ...l, etape: 'annulee' })).toBeNull();
  });
});
