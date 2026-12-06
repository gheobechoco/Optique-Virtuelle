-- =============================================================================
-- Vues pour le tableau de bord admin (les règles d'accès des tables s'appliquent : security_invoker).
-- =============================================================================
set search_path = boutique, public;

create view ventes_par_jour with (security_invoker = true) as
  select date_trunc('day', cree_le)::date as jour, count(*) as commandes, sum(total) as chiffre_affaires,
         round(avg(total)) as panier_moyen
    from commandes where statut <> 'annulee'
   group by 1 order by 1 desc;

create view meilleures_ventes with (security_invoker = true) as
  select p.cle, p.nom, sum(l.quantite) as quantite, sum(l.quantite * l.prix_unitaire) as chiffre_affaires
    from lignes_commande l join commandes c on c.id = l.commande_id join produits p on p.id = l.produit_id
   where c.statut <> 'annulee'
   group by p.cle, p.nom order by quantite desc;

create view stock_faible with (security_invoker = true) as
  select p.cle, p.nom, v.taille, v.stock
    from variantes v join produits p on p.id = v.produit_id
   where v.stock < 3 and p.statut <> 'brouillon'
   order by v.stock, p.nom;

create view notes_produits with (security_invoker = true) as
  select produit_id, round(avg(note), 1) as note_moyenne, count(*) as nombre_avis
    from avis where visible group by produit_id;

grant select on ventes_par_jour, meilleures_ventes, stock_faible to authenticated;
grant select on notes_produits to anon, authenticated;
