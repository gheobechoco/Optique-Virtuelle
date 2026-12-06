-- =============================================================================
-- Sécurité : rôles et règles d'accès ligne par ligne (Row Level Security).
-- Rôles standard de PostgREST / Supabase : « anon » (visiteur) et « authenticated » (connecté).
-- =============================================================================
set search_path = boutique, public;

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end $$;

grant usage on schema boutique to anon, authenticated;
revoke all on all tables in schema boutique from anon, authenticated;
revoke all on all functions in schema boutique from public;

-- Toutes les tables sous RLS : sans règle explicite, rien n'est visible
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'boutique' loop
    execute format('alter table boutique.%I enable row level security', t);
  end loop;
end $$;

-- ----------------------------------------------------------------------------- vitrine (lecture publique)
grant select on produits, variantes, medias, looks, looks_produits, zones_livraison, parametres, avis to anon, authenticated;

create policy vitrine on produits for select using (statut <> 'brouillon' or est_admin());
create policy vitrine on variantes for select using (true);
create policy vitrine on medias for select using (true);
create policy vitrine on looks for select using (publie or est_admin());
create policy vitrine on looks_produits for select using (true);
create policy vitrine on zones_livraison for select using (actif or est_admin());
create policy vitrine on parametres for select using (true);
create policy vitrine on avis for select using (visible or est_admin());

-- ----------------------------------------------------------------------------- administrateurs : tout gérer
grant insert, update, delete on produits, variantes, medias, looks, looks_produits, zones_livraison, parametres,
  codes_promo, avis to authenticated;
grant select on codes_promo, clients, commandes, lignes_commande, historique_commandes, admins to authenticated;
grant update (statut, note, adresse) on commandes to authenticated;

do $$ declare t text; begin
  foreach t in array array['produits', 'variantes', 'medias', 'looks', 'looks_produits', 'zones_livraison',
                           'parametres', 'codes_promo', 'avis'] loop
    execute format('create policy gestion on boutique.%I for all to authenticated using (est_admin()) with check (est_admin())', t);
  end loop;
end $$;
create policy lecture_admin on codes_promo for select to authenticated using (est_admin());
create policy lecture_admin on admins for select to authenticated using (est_admin() or compte_id = utilisateur_courant());

-- ----------------------------------------------------------------------------- clients : leurs propres données
create policy les_miennes on clients for select to authenticated
  using (compte_id = utilisateur_courant() or est_admin());
create policy les_miennes on commandes for select to authenticated
  using (est_admin() or client_id in (select id from clients where compte_id = utilisateur_courant()));
create policy gestion on commandes for update to authenticated using (est_admin()) with check (est_admin());
create policy les_miennes on lignes_commande for select to authenticated
  using (est_admin() or commande_id in (select c.id from commandes c join clients k on k.id = c.client_id
                                        where k.compte_id = utilisateur_courant()));
create policy les_miennes on historique_commandes for select to authenticated
  using (est_admin() or commande_id in (select c.id from commandes c join clients k on k.id = c.client_id
                                        where k.compte_id = utilisateur_courant()));

grant select, insert, delete on favoris to authenticated;
create policy les_miens on favoris for all to authenticated
  using (compte_id = utilisateur_courant()) with check (compte_id = utilisateur_courant());
grant select, insert, update, delete on mesures to authenticated;
create policy les_miennes on mesures for all to authenticated
  using (compte_id = utilisateur_courant()) with check (compte_id = utilisateur_courant());

-- Avis : un client connecté en dépose un, invisible jusqu'à modération
create policy deposer on avis for insert to authenticated
  with check (visible = false and client_id in (select id from clients where compte_id = utilisateur_courant()));

-- ----------------------------------------------------------------------------- fonctions appelables
grant execute on function passer_commande(jsonb), verifier_code_promo(text, integer), est_admin(),
  utilisateur_courant(), prix_effectif(produits) to anon, authenticated;
grant execute on function changer_statut(uuid, statut_commande) to authenticated;
