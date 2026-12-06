-- =============================================================================
-- Tests de la base (à lancer sur une base de test : migrations + seed déjà chargés).
--   psql -v ON_ERROR_STOP=1 -f db/tests.sql
-- Tout est annulé à la fin (rollback) : la base reste intacte.
-- =============================================================================
\set QUIET on
begin;
set search_path = boutique, public;

create temp table resultats (test text, ok boolean, detail text);
grant all on resultats to anon, authenticated;

-- Compte admin et compte client de test
insert into admins (compte_id, nom) values ('00000000-0000-0000-0000-00000000a001', 'Gérante test');
create function pg_temp.en_tant_que(r text, sub text) returns void language plpgsql as $$
begin
  perform set_config('role', r, true);
  perform set_config('request.jwt.claims', coalesce(json_build_object('sub', sub)::text, ''), true);
end $$;

-- ----------------------------------------------------------------------------- 1. visiteur anonyme
select pg_temp.en_tant_que('anon', null);
insert into resultats select 'Visiteur : voit la vitrine', count(*) = 79, count(*) || ' articles' from produits;
do $$ begin
  perform 1 from codes_promo;
  insert into resultats values ('Visiteur : codes promo cachés', false, 'lisibles !');
exception when insufficient_privilege then
  insert into resultats values ('Visiteur : codes promo cachés', true, 'accès refusé');
end $$;
do $$ begin
  update produits set prix = 1 where cle = 'female/pull-kente';
  insert into resultats values ('Visiteur : ne peut pas modifier un prix', false, 'modifié !');
exception when insufficient_privilege then
  insert into resultats values ('Visiteur : ne peut pas modifier un prix', true, 'accès refusé');
end $$;
insert into resultats select 'Visiteur : vérifie un code promo', valide and remise = 5900, remise || ' FCFA de remise'
  from verifier_code_promo('bienvenue', 58500);

-- ----------------------------------------------------------------------------- 2. commande (visiteur)
do $$
declare r jsonb; s_avant int; s_apres int;
begin
  select stock into s_avant from variantes v join produits p on p.id = v.produit_id where p.cle = 'female/jupe-longue-wax' and taille = 'M';
  r := passer_commande('{"client": {"nom": "Awa Test", "telephone": "+225 07 00 00 00 01"}, "zone_id": 2,
       "adresse": "Cocody", "code_promo": "BIENVENUE",
       "lignes": [{"cle": "female/jupe-longue-wax", "taille": "M", "quantite": 2}, {"cle": "female/toigo-ballet-flats", "taille": "38", "quantite": 1}]}');
  select stock into s_apres from variantes v join produits p on p.id = v.produit_id where p.cle = 'female/jupe-longue-wax' and taille = 'M';
  -- 2 × 58 500 + 38 500 = 155 500 ; remise 10 % = 15 600 (arrondie à 100) ; livraison offerte (≥ 100 000)
  insert into resultats values ('Commande : totaux calculés par le serveur',
    (r ->> 'sous_total')::int = 155500 and (r ->> 'remise')::int = 15600 and (r ->> 'frais_livraison')::int = 0 and (r ->> 'total')::int = 139900,
    format('%s : %s − %s + %s = %s FCFA', r ->> 'reference', r ->> 'sous_total', r ->> 'remise', r ->> 'frais_livraison', r ->> 'total'));
  insert into resultats values ('Commande : stock réservé', s_apres = s_avant - 2, format('taille M : %s → %s', s_avant, s_apres));
end $$;
do $$
declare r jsonb;
begin
  r := passer_commande('{"client": {"nom": "Kofi Test", "telephone": "+229 01 00 00 00"}, "zone_id": 2,
       "lignes": [{"cle": "male/tee-chine-homme", "taille": "L", "quantite": 1}]}');
  insert into resultats values ('Commande : frais de livraison', (r ->> 'frais_livraison')::int = 1500 and (r ->> 'total')::int = 16000,
    format('%s + %s = %s FCFA', r ->> 'sous_total', r ->> 'frais_livraison', r ->> 'total'));
end $$;
do $$ begin
  perform passer_commande('{"client": {"nom": "X", "telephone": "1"}, "lignes": [{"cle": "female/pull-kente", "taille": "M", "quantite": 99}]}');
  insert into resultats values ('Commande : stock insuffisant refusé', false, 'acceptée !');
exception when others then
  insert into resultats values ('Commande : stock insuffisant refusé', sqlerrm like 'Stock insuffisant%' or sqlerrm like '%quantite%', sqlerrm);
end $$;
do $$ begin
  perform passer_commande('{"client": {"nom": "X", "telephone": "1"}, "code_promo": "RACINES5000", "lignes": [{"cle": "male/tee-chine-homme", "taille": "S", "quantite": 1}]}');
  insert into resultats values ('Commande : minimum du code promo', false, 'acceptée !');
exception when others then
  insert into resultats values ('Commande : minimum du code promo', sqlerrm like '%dès%', sqlerrm);
end $$;
do $$ begin
  perform 1 from commandes;
  insert into resultats select 'Visiteur : ne voit aucune commande', not exists (select 1 from commandes), 'aucune ligne visible';
exception when insufficient_privilege then
  insert into resultats values ('Visiteur : ne voit aucune commande', true, 'accès refusé');
end $$;

-- ----------------------------------------------------------------------------- 3. client connecté
select pg_temp.en_tant_que('authenticated', '00000000-0000-0000-0000-00000000c001');
do $$
declare r jsonb;
begin
  r := passer_commande('{"client": {"nom": "Cliente connectée", "telephone": "+221 77 000 00 00"},
       "lignes": [{"cle": "female/pull-kente", "taille": "S", "quantite": 1}]}');
  insert into resultats select 'Client : ne voit que ses commandes', count(*) = 1, count(*) || ' commande visible' from commandes;
end $$;
insert into favoris (compte_id, produit_id) select '00000000-0000-0000-0000-00000000c001', id from produits where cle = 'female/pull-kente';
insert into resultats select 'Client : favoris enregistrés', count(*) = 1, count(*) || ' favori' from favoris;
do $$ begin
  perform changer_statut((select id from commandes limit 1), 'expediee');
  insert into resultats values ('Client : ne peut pas changer un statut', false, 'changé !');
exception when insufficient_privilege then
  insert into resultats values ('Client : ne peut pas changer un statut', true, 'réservé aux administrateurs');
end $$;

-- ----------------------------------------------------------------------------- 4. administratrice
select pg_temp.en_tant_que('authenticated', '00000000-0000-0000-0000-00000000a001');
insert into resultats select 'Admin : voit toutes les commandes', count(*) = 3, count(*) || ' commandes' from commandes;
do $$
declare c uuid; s1 int; s2 int;
begin
  select id into c from commandes where client_id = (select id from clients where nom = 'Awa Test');
  perform changer_statut(c, 'confirmee');
  perform changer_statut(c, 'expediee');
  insert into resultats select 'Admin : suivi nouvelle → confirmée → expédiée', statut = 'expediee', statut::text from commandes where id = c;
  begin
    perform changer_statut(c, 'nouvelle');
    insert into resultats values ('Admin : retour en arrière refusé', false, 'accepté !');
  exception when others then
    insert into resultats values ('Admin : retour en arrière refusé', true, sqlerrm);
  end;
  select stock into s1 from variantes v join produits p on p.id = v.produit_id where p.cle = 'female/jupe-longue-wax' and taille = 'M';
  perform changer_statut(c, 'annulee');
  select stock into s2 from variantes v join produits p on p.id = v.produit_id where p.cle = 'female/jupe-longue-wax' and taille = 'M';
  insert into resultats values ('Admin : annulation → stock restitué', s2 = s1 + 2, format('taille M : %s → %s', s1, s2));
  insert into resultats select 'Admin : historique des statuts', count(*) = 4, string_agg(coalesce(de::text, '∅') || '→' || vers, ', ' order by id)
    from historique_commandes where commande_id = c;
end $$;
update variantes set stock = 0 where produit_id = (select id from produits where cle = 'male/shoes02');
insert into resultats select 'Stock à 0 partout → rupture automatique', statut = 'rupture', statut::text from produits where cle = 'male/shoes02';
update variantes set stock = 3 where produit_id = (select id from produits where cle = 'male/shoes02') and taille = '42';
insert into resultats select 'Réassort → de nouveau en stock', statut = 'en_stock', statut::text from produits where cle = 'male/shoes02';
insert into resultats select 'Tableau de bord : ventes du jour', chiffre_affaires > 0, commandes || ' commande(s), ' || chiffre_affaires || ' FCFA'
  from ventes_par_jour limit 1;

reset role;
\set QUIET off
\pset format aligned
select case when ok then '✓' else '✗' end as " ", test, detail from resultats;
select case when bool_and(ok) then 'TOUS LES TESTS PASSENT (' || count(*) || ')' else 'ÉCHECS : ' || count(*) filter (where not ok) end as bilan from resultats;
rollback;
