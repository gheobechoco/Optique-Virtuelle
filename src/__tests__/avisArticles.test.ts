import { describe, expect, it } from 'vitest';
import { summary, type AvisArticle } from '../lib/avisArticles';

const a = (note: number, taille?: AvisArticle['taille'], statut: AvisArticle['statut'] = 'publie'): AvisArticle =>
  ({ id: String(Math.random()), product: 'x', note, taille, texte: '', prenom: '', date: 0, verifie: true, statut });

describe('avis sur les articles', () => {
  it('aucun avis publié : pas de résumé', () => {
    expect(summary([a(5, 'juste', 'attente')])).toBeNull();
  });
  it('moyenne arrondie et ressenti de taille majoritaire, avis publiés seulement', () => {
    expect(summary([a(5, 'juste'), a(4, 'juste'), a(4, 'petit'), a(1, 'grand', 'refuse')])).toEqual({ avg: 4.3, n: 3, taille: 'juste' });
  });
});
