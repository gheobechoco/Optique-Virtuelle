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
insert into resultats select 'Visiteur : voit la vitrine', count(*) = 47, count(*) || ' articles' from produits;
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
  r := passer_commande('{"client": {"nom": "Awa Test", "telephone": "077 12 34 56"}, "zone_id": 3,
       "adresse": "Louis, près de la pharmacie", "code_promo": "BIENVENUE",
       "lignes": [{"cle": "female/jupe-longue-wax", "taille": "M", "quantite": 2}, {"cle": "female/toigo-ballet-flats", "taille": "38", "quantite": 1}]}');
  select stock into s_apres from variantes v join produits p on p.id = v.produit_id where p.cle = 'female/jupe-longue-wax' and taille = 'M';
  -- 2 × 26 500 + 17 500 = 70 500 ; remise 10 % = 7 100 (arrondie à 100) ; livraison offerte (≥ 40 000)
  insert into resultats values ('Commande : totaux calculés par le serveur',
    (r ->> 'sous_total')::int = 70500 and (r ->> 'remise')::int = 7100 and (r ->> 'frais_livraison')::int = 0 and (r ->> 'total')::int = 63400,
    format('%s : %s − %s + %s = %s FCFA', r ->> 'reference', r ->> 'sous_total', r ->> 'remise', r ->> 'frais_livraison', r ->> 'total'));
  insert into resultats values ('Commande : stock réservé', s_apres = s_avant - 2, format('taille M : %s → %s', s_avant, s_apres));
end $$;
do $$
declare r jsonb;
begin
  r := passer_commande('{"client": {"nom": "Kofi Test", "telephone": "066 11 22 33"}, "zone_id": 3,
       "lignes": [{"cle": "male/tee-kente-homme", "taille": "L", "quantite": 1}]}');
  insert into resultats values ('Commande : frais de livraison', (r ->> 'frais_livraison')::int = 1500 and (r ->> 'total')::int = 15000,
    format('%s + %s = %s FCFA', r ->> 'sous_total', r ->> 'frais_livraison', r ->> 'total'));
end $$;
do $$ begin
  perform passer_commande('{"client": {"nom": "X", "telephone": "1"}, "lignes": [{"cle": "female/pull-kente", "taille": "M", "quantite": 99}]}');
  insert into resultats values ('Commande : stock insuffisant refusé', false, 'acceptée !');
exception when others then
  insert into resultats values ('Commande : stock insuffisant refusé', sqlerrm like 'Stock insuffisant%' or sqlerrm like '%quantite%', sqlerrm);
end $$;
do $$ begin
  perform passer_commande('{"client": {"nom": "X", "telephone": "1"}, "code_promo": "RACINES2000", "lignes": [{"cle": "male/tee-kente-homme", "taille": "S", "quantite": 1}]}');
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
update variantes set stock = 0 where produit_id = (select id from produits where cle = 'male/shoes01');
insert into resultats select 'Stock à 0 partout → rupture automatique', statut = 'rupture', statut::text from produits where cle = 'male/shoes01';
update variantes set stock = 3 where produit_id = (select id from produits where cle = 'male/shoes01') and taille = '42';
insert into resultats select 'Réassort → de nouveau en stock', statut = 'en_stock', statut::text from produits where cle = 'male/shoes01';
insert into resultats select 'Tableau de bord : ventes du jour', chiffre_affaires > 0, commandes || ' commande(s), ' || chiffre_affaires || ' FCFA'
  from ventes_par_jour limit 1;

-- ============================================================================= ateliers et sur-mesure (005)
reset role;
create temp table ctx (k text primary key, v text);
grant all on ctx to anon, authenticated;
-- Atelier A (local, vérifié), B (à domicile, vérifié), C (en attente), D (vérifié mais fermé)
insert into ateliers (id, nom, telephone, whatsapp, statut, identite_verifiee, capacite_semaine, delai_jours, numero_reversement, services, prix_prise_mesures)
values ('00000000-0000-0000-0000-0000000000a1', 'Atelier Moussa Couture', '+241000001', '241000001', 'verifie', true, 2, 7, '+241 77 00 00 00', '{sur_mesure,prise_mesures}', 1000);
insert into ateliers (id, nom, telephone, type_lieu, rayon_km, statut) values
  ('00000000-0000-0000-0000-0000000000b1', 'Couture chez Awa', '+241000002', 'domicile', 3, 'verifie'),
  ('00000000-0000-0000-0000-0000000000c1', 'Atelier pas encore vérifié', '+241000003', 'local', null, 'en_attente'),
  ('00000000-0000-0000-0000-0000000000d1', 'Atelier en congés', '+241000004', 'local', null, 'verifie');
insert into adresses_atelier (atelier_id, ville, quartier, repere, lat, lng, verifiee, date_effet) values
  ('00000000-0000-0000-0000-0000000000a1', 'Libreville', 'Nombakélé', 'Face à la pharmacie', 0.4162, 9.4673, true, current_date - 100),
  ('00000000-0000-0000-0000-0000000000b1', 'Libreville', 'Louis', 'Maison bleue', 0.43123, 9.45678, true, current_date - 100),
  ('00000000-0000-0000-0000-0000000000c1', 'Libreville', 'Glass', '', 0.4170, 9.4680, false, current_date - 5),
  ('00000000-0000-0000-0000-0000000000d1', 'Libreville', 'Mont-Bouët', '', 0.4180, 9.4690, true, current_date - 100);
insert into fermetures_atelier (atelier_id, du, au, motif) values ('00000000-0000-0000-0000-0000000000d1', current_date - 1, current_date + 5, 'Congés');
insert into membres_atelier values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000b001', 'proprietaire'),
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000b002', 'apprenti');

-- 1. Recherche par un visiteur
select pg_temp.en_tant_que('anon', null);
insert into resultats select 'Carte : ateliers proches (vérifiés et ouverts)', count(*) = 2 and min(nom) filter (where distance_km = (select min(distance_km) from ateliers_proches(0.416, 9.467, 10))) = 'Atelier Moussa Couture',
  string_agg(nom || ' ' || distance_km || ' km', ', ') from ateliers_proches(0.416, 9.467, 10);
insert into resultats select 'Carte : atelier à domicile montré à ~1 km près', lat = 0.43 and repere = '', lat || ', ' || lng
  from ateliers_proches(0.416, 9.467, 10) where nom = 'Couture chez Awa';
insert into resultats select 'Carte : filtre « prise de mesures »', count(*) = 1, string_agg(nom, ', ') from ateliers_proches(0.416, 9.467, 10, 'prise_mesures');
do $$ begin
  perform numero_reversement from ateliers;
  insert into resultats values ('Visiteur : numéro de reversement caché', false, 'lisible !');
exception when insufficient_privilege then
  insert into resultats values ('Visiteur : numéro de reversement caché', true, 'table privée, fiche publique seulement');
end $$;

-- 2. Déménagement
select pg_temp.en_tant_que('authenticated', '00000000-0000-0000-0000-00000000b002');
do $$ begin
  perform demenager('00000000-0000-0000-0000-0000000000a1', 'Libreville', 'Akébé', '', 0.40, 9.45, current_date + 10);
  insert into resultats values ('Déménagement : refusé à l''apprenti', false, 'accepté !');
exception when others then insert into resultats values ('Déménagement : refusé à l''apprenti', true, sqlerrm);
end $$;
select pg_temp.en_tant_que('authenticated', '00000000-0000-0000-0000-00000000b001');
select demenager('00000000-0000-0000-0000-0000000000a1', 'Libreville', 'Akébé', 'Carrefour Akébé', 0.40, 9.45, current_date + 10);
insert into resultats select 'Déménagement : ancienne adresse jusqu''à la date d''effet',
  (adresse_a('00000000-0000-0000-0000-0000000000a1')).quartier = 'Nombakélé' and (adresse_a('00000000-0000-0000-0000-0000000000a1', current_date + 10)).quartier = 'Akébé',
  'aujourd''hui : ' || (adresse_a('00000000-0000-0000-0000-0000000000a1')).quartier || ', J+10 : ' || (adresse_a('00000000-0000-0000-0000-0000000000a1', current_date + 10)).quartier;
select pg_temp.en_tant_que('anon', null);
insert into resultats select 'Déménagement : annoncé sur la carte', demenage_le = current_date + 10, 'déménage le ' || demenage_le
  from ateliers_proches(0.416, 9.467, 10) where nom = 'Atelier Moussa Couture';

-- 3. Commande sur-mesure (créée par le propriétaire devant la cliente)
select pg_temp.en_tant_que('authenticated', '00000000-0000-0000-0000-00000000b001');
with c as (
  insert into commandes_sur_mesure (atelier_id, client_nom, client_tel, description, mesures, lignes, date_promise, date_essayage, etape)
  values ('00000000-0000-0000-0000-0000000000a1', 'Awa', '+241770000', 'Robe longue, manches courtes, fente gauche',
          '{"poitrine": 92, "taille": 74, "hanches": 102}',
          '[{"libelle": "Main-d''œuvre", "prix": 25000}, {"libelle": "Doublure", "prix": 3000}, {"libelle": "Fermeture", "prix": 1000}]',
          current_date + 14, current_date + 9, 'envoyee')
  returning id, jeton, total, acompte)
insert into ctx select 'c1', id || '|' || jeton from c;
insert into resultats select 'Sur-mesure : total et acompte calculés par le serveur', total = 29000 and acompte = 14500, total || ' FCFA, acompte ' || acompte
  from commandes_sur_mesure where reference is not null and client_nom = 'Awa';

select pg_temp.en_tant_que('anon', null);
insert into resultats select 'Lien de suivi : lisible sans compte', (suivi(split_part(v, '|', 2)) ->> 'total')::int = 29000 and suivi(split_part(v, '|', 2)) -> 'atelier' ->> 'nom' = 'Atelier Moussa Couture',
  'étape ' || (suivi(split_part(v, '|', 2)) ->> 'etape') from ctx where k = 'c1';
insert into resultats select 'Lien de suivi : un faux lien ne montre rien', suivi('lien-invente') is null, 'null';
do $$ begin
  perform 1 from commandes_sur_mesure;
  insert into resultats values ('Visiteur : commandes sur-mesure privées', false, 'lisibles !');
exception when insufficient_privilege then insert into resultats values ('Visiteur : commandes sur-mesure privées', true, 'accès refusé');
end $$;

select pg_temp.en_tant_que('authenticated', '00000000-0000-0000-0000-00000000b002');
do $$ begin
  perform avancer_etape((select split_part(v, '|', 1)::uuid from ctx where k = 'c1'), 'tissu_recu', 'tissu.jpg');
  insert into resultats values ('Atelier : rien avant la validation du client', false, 'accepté !');
exception when others then insert into resultats values ('Atelier : rien avant la validation du client', true, sqlerrm);
end $$;

select pg_temp.en_tant_que('anon', null);
insert into resultats select 'Client : valide le bon depuis son lien', valider_bon(split_part(v, '|', 2)) = 'validee', 'validée' from ctx where k = 'c1';

select pg_temp.en_tant_que('authenticated', '00000000-0000-0000-0000-00000000b002');
do $$ declare c uuid := (select split_part(v, '|', 1)::uuid from ctx where k = 'c1'); begin
  begin
    perform avancer_etape(c, 'tissu_recu');
    insert into resultats values ('Tissu du client : photo obligatoire à la réception', false, 'accepté sans photo !');
  exception when others then insert into resultats values ('Tissu du client : photo obligatoire à la réception', true, sqlerrm);
  end;
  perform avancer_etape(c, 'tissu_recu', 'tissu.jpg');
  begin
    perform avancer_etape(c, 'coupe');
    insert into resultats values ('Coupe : bloquée tant que l''acompte n''est pas payé', false, 'coupé !');
  exception when others then insert into resultats values ('Coupe : bloquée tant que l''acompte n''est pas payé', true, sqlerrm);
  end;
end $$;
select pg_temp.en_tant_que('authenticated', '00000000-0000-0000-0000-00000000b001');
update commandes_sur_mesure set paye = 14500 where id = (select split_part(v, '|', 1)::uuid from ctx where k = 'c1');
select pg_temp.en_tant_que('authenticated', '00000000-0000-0000-0000-00000000b002');
do $$ declare c uuid := (select split_part(v, '|', 1)::uuid from ctx where k = 'c1'); begin
  perform avancer_etape(c, 'coupe', 'coupe.jpg');
  insert into resultats values ('Coupe : acceptée après acompte (par l''apprenti)', true, 'étape coupe');
  begin
    perform avancer_etape(c, 'prete');
    insert into resultats values ('Étapes : pas de saut d''étape', false, 'accepté !');
  exception when others then insert into resultats values ('Étapes : pas de saut d''étape', true, sqlerrm);
  end;
end $$;
select pg_temp.en_tant_que('authenticated', '00000000-0000-0000-0000-00000000b001');
do $$ begin
  update commandes_sur_mesure set mesures = '{"poitrine": 96}' where id = (select split_part(v, '|', 1)::uuid from ctx where k = 'c1');
  insert into resultats values ('Après la coupe : modèle et mesures figés', false, 'modifiés !');
exception when others then insert into resultats values ('Après la coupe : modèle et mesures figés', true, sqlerrm);
end $$;
insert into resultats select 'Suivi : historique des étapes', count(*) = 3, string_agg(etape::text, ' → ' order by id)
  from etapes_sur_mesure where commande_id = (select split_part(v, '|', 1)::uuid from ctx where k = 'c1');

-- Modification avant la coupe : le client doit revalider
with c as (
  insert into commandes_sur_mesure (atelier_id, client_nom, client_tel, description, lignes, date_promise, etape)
  values ('00000000-0000-0000-0000-0000000000a1', 'Paul', '+241770001', 'Chemise', '[{"libelle": "Façon", "prix": 12000}]', current_date + 10, 'envoyee')
  returning id, jeton)
insert into ctx select 'c2', id || '|' || jeton from c;
select pg_temp.en_tant_que('anon', null);
select valider_bon(split_part(v, '|', 2)) from ctx where k = 'c2';
select pg_temp.en_tant_que('authenticated', '00000000-0000-0000-0000-00000000b001');
update commandes_sur_mesure set lignes = '[{"libelle": "Façon", "prix": 15000}]' where id = (select split_part(v, '|', 1)::uuid from ctx where k = 'c2');
insert into resultats select 'Prix changé avant la coupe → nouvelle validation demandée', etape = 'envoyee' and valide_le is null and total = 15000, etape || ', ' || total || ' FCFA'
  from commandes_sur_mesure where id = (select split_part(v, '|', 1)::uuid from ctx where k = 'c2');

-- Commande offerte : le destinataire ne voit pas le prix
with c as (
  insert into commandes_sur_mesure (atelier_id, client_nom, client_tel, destinataire_tel, description, lignes, date_promise, etape)
  values ('00000000-0000-0000-0000-0000000000a1', 'Kevin', '+241770002', '+241770003', 'Robe pour Maman', '[{"libelle": "Façon", "prix": 20000}]', current_date + 10, 'envoyee')
  returning jeton)
insert into ctx select 'cadeau', jeton from c;
select pg_temp.en_tant_que('anon', null);
insert into resultats select 'Cadeau : le lien ne montre pas le prix', not (suivi(v) ? 'total') and suivi(v) ? 'etapes', 'pas de prix' from ctx where k = 'cadeau';

-- Capacité : 2 tenues / semaine ; 3 commandes validées en cours → la prochaine date recule d'une semaine
select valider_bon(split_part(v, '|', 2)) from ctx where k = 'c2';
select valider_bon(v) from ctx where k = 'cadeau';
insert into resultats select 'Capacité : date disponible repoussée quand l''atelier est plein', date_disponible('00000000-0000-0000-0000-0000000000a1') = current_date + 7 + 7,
  'prochaine date : J+' || (date_disponible('00000000-0000-0000-0000-0000000000a1') - current_date);

-- 4. Commande de groupe
select pg_temp.en_tant_que('authenticated', '00000000-0000-0000-0000-00000000c001');
with g as (
  insert into groupes (atelier_id, organisateur, titre, date_evenement, limite_mesures, limite_paiement, modeles)
  values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000c001', 'Dot de Grâce', current_date + 30, current_date + 10, current_date + 12,
          '[{"modele": "Robe", "prix": 25000}, {"modele": "Chemise", "prix": 15000}]')
  returning jeton)
insert into ctx select 'groupe', jeton from g;
select pg_temp.en_tant_que('anon', null);
insert into resultats select 'Groupe : un participant rejoint sans compte et reçoit son lien',
  length(rejoindre_groupe(v, 'Paul', '+241770004', 'Chemise', '{"poitrine": 104}')) = 32, 'lien personnel créé' from ctx where k = 'groupe';
do $$ begin
  perform rejoindre_groupe((select v from ctx where k = 'groupe'), 'Jules', null, 'Smoking', '{}');
  insert into resultats values ('Groupe : modèle inconnu refusé', false, 'accepté !');
exception when others then insert into resultats values ('Groupe : modèle inconnu refusé', true, sqlerrm);
end $$;
select pg_temp.en_tant_que('authenticated', '00000000-0000-0000-0000-00000000c001');
insert into resultats select 'Groupe : bilan pour l''organisatrice', participants = 1 and mesures_recues = 1 and total_attendu = 15000,
  participants || ' participant(s), ' || total_attendu || ' FCFA attendus' from bilan_groupes;
select pg_temp.en_tant_que('authenticated', '00000000-0000-0000-0000-00000000b002');
create temp table vus as select count(*) as n from groupes;
select pg_temp.en_tant_que('authenticated', '00000000-0000-0000-0000-00000000d001');
insert into resultats select 'Groupe : visible par l''atelier, pas par un inconnu', (select n from vus) = 1 and count(*) = 0,
  'apprenti : ' || (select n from vus) || ', inconnu : ' || count(*) from groupes;

-- 5. Anti-fraude : déménagements répétés → contrôle
select pg_temp.en_tant_que('authenticated', '00000000-0000-0000-0000-00000000b001');
select demenager('00000000-0000-0000-0000-0000000000a1', 'Libreville', 'Q' || i, '', 0.40, 9.45, current_date + 20 + i) from generate_series(1, 3) i;
reset role;
insert into resultats select 'Anti-fraude : trop de déménagements → atelier à contrôler', a_controler, 'a_controler = ' || a_controler
  from ateliers where id = '00000000-0000-0000-0000-0000000000a1';

-- ----------------------------------------------------------------------------- 6. nouveautés : points, livraison, avis, enfants
-- Cliente connectée (compte e001) : commande, points gagnés en attente
select pg_temp.en_tant_que('authenticated', '00000000-0000-0000-0000-00000000e001');
create temp table cmd_e as select passer_commande('{"client": {"nom": "Nadège Test", "telephone": "074 00 00 01"}, "zone_id": 3,
  "lignes": [{"cle": "female/jupe-longue-wax", "taille": "L", "quantite": 1}, {"cle": "female/toigo-ballet-flats", "taille": "39", "quantite": 1}]}') as r;
grant select on cmd_e to anon, authenticated;
insert into resultats select 'Commande : référence au format du site (TIS-AAMMJJ-XXXXXX)', (r ->> 'reference') ~ '^TIS-\d{6}-[A-Z0-9]{6}$', r ->> 'reference' from cmd_e;
insert into resultats select 'Points : gagnés à la commande, en attente 7 jours',
  (r ->> 'points_gagnes')::int = 44 and (mes_points() ->> 'en_attente')::int = 44 and (mes_points() ->> 'disponibles')::int = 0,
  'gagnés : ' || (r ->> 'points_gagnes') || ', en attente : ' || (mes_points() ->> 'en_attente') from cmd_e;
do $$ begin
  perform passer_commande('{"client": {"nom": "Nadège Test", "telephone": "074 00 00 01"}, "points": 50,
    "lignes": [{"cle": "male/tee-kente-homme", "taille": "M", "quantite": 1}]}');
  insert into resultats values ('Points : en attente, pas encore utilisables', false, 'accepté !');
exception when others then insert into resultats values ('Points : en attente, pas encore utilisables', sqlerrm like 'Solde insuffisant%', sqlerrm);
end $$;
-- Délai écoulé + ajustement par l'admin : 104 points disponibles
reset role;
update points set disponible_le = now() - interval '1 day';
select pg_temp.en_tant_que('authenticated', '00000000-0000-0000-0000-00000000a001');
insert into points (client_id, points, motif, note) select id, 60, 'ajustement', 'geste commercial' from clients where compte_id = '00000000-0000-0000-0000-00000000e001';
select pg_temp.en_tant_que('authenticated', '00000000-0000-0000-0000-00000000e001');
do $$ begin
  perform passer_commande('{"client": {"nom": "Nadège Test", "telephone": "074 00 00 01"}, "points": 10,
    "lignes": [{"cle": "male/tee-kente-homme", "taille": "M", "quantite": 1}]}');
  insert into resultats values ('Points : minimum de 50 respecté', false, 'accepté !');
exception when others then insert into resultats values ('Points : minimum de 50 respecté', sqlerrm like '%minimum%', sqlerrm);
end $$;
create temp table cmd_p as select passer_commande('{"client": {"nom": "Nadège Test", "telephone": "074 00 00 01"}, "points": 104,
  "lignes": [{"cle": "male/tee-kente-homme", "taille": "M", "quantite": 1}]}') as r;
grant select on cmd_p to anon, authenticated;
-- 13 500 FCFA : plafond 50 % = 6 750 FCFA = 337 points ; 104 points demandés → 2 080 FCFA de remise
insert into resultats select 'Points : utilisés au panier, remise calculée par le serveur',
  (r ->> 'points_utilises')::int = 104 and (r ->> 'remise_points')::int = 2080 and (r ->> 'total')::int = 13500 - 2080
  and (mes_points() ->> 'disponibles')::int = 0,
  (r ->> 'points_utilises') || ' points → −' || (r ->> 'remise_points') || ' FCFA, total ' || (r ->> 'total') from cmd_p;
-- Annulation : points rendus, points gagnés retirés
select pg_temp.en_tant_que('authenticated', '00000000-0000-0000-0000-00000000a001');
select changer_statut((select id from commandes where reference = (select r ->> 'reference' from cmd_p)), 'annulee');
select pg_temp.en_tant_que('authenticated', '00000000-0000-0000-0000-00000000e001');
insert into resultats select 'Points : annulation → points rendus, gain de la commande retiré',
  (mes_points() ->> 'disponibles')::int = 104 and (mes_points() ->> 'en_attente')::int = 0,
  (mes_points() ->> 'disponibles') || ' disponibles, ' || (mes_points() ->> 'en_attente') || ' en attente';
select pg_temp.en_tant_que('anon', null);
do $$ begin
  perform passer_commande('{"client": {"nom": "Nadège Test", "telephone": "074 00 00 01"}, "points": 60,
    "lignes": [{"cle": "male/tee-kente-homme", "taille": "M", "quantite": 1}]}');
  insert into resultats values ('Points : un visiteur sans compte ne peut pas les utiliser', false, 'accepté !');
exception when others then insert into resultats values ('Points : un visiteur sans compte ne peut pas les utiliser', true, sqlerrm);
end $$;

-- Livraison par étapes : admin → lien de suivi sans compte
select pg_temp.en_tant_que('authenticated', '00000000-0000-0000-0000-00000000a001');
create temp table cmd_l as select id from commandes where reference = (select r ->> 'reference' from cmd_e);
grant select on cmd_l to anon, authenticated;
select changer_statut((select id from cmd_l), 'confirmee');
select changer_statut((select id from cmd_l), 'preparee');
select maj_livraison((select id from cmd_l), '{"creneau": "jeudi 14 h – 16 h", "livreur_nom": "Patrick", "livreur_tel": "066 11 22 33"}');
select changer_statut((select id from cmd_l), 'expediee');
do $$ begin
  perform changer_statut((select id from cmd_l), 'preparee');
  insert into resultats values ('Livraison : pas de retour en arrière', false, 'accepté !');
exception when others then insert into resultats values ('Livraison : pas de retour en arrière', true, sqlerrm);
end $$;
select pg_temp.en_tant_que('anon', null);
insert into resultats select 'Livraison : suivi lisible sans compte, étapes datées, livreur',
  s ->> 'statut' = 'expediee' and s -> 'etapes' ?& array['nouvelle', 'confirmee', 'preparee', 'expediee'] and s #>> '{livreur,nom}' = 'Patrick'
  and s ->> 'creneau' = 'jeudi 14 h – 16 h',
  (s ->> 'reference') || ' : ' || (s ->> 'statut') || ', livreur ' || (s #>> '{livreur,nom}')
  from (select suivi_livraison((select r ->> 'jeton_suivi' from cmd_e)) as s) x;
insert into resultats select 'Livraison : le suivi ne montre ni prix ni téléphone de la cliente',
  s::text !~ 'total|prix|074 00', 'champs : ' || (select string_agg(k, ', ') from jsonb_object_keys(s) k)
  from (select suivi_livraison((select r ->> 'jeton_suivi' from cmd_e)) as s) x;
insert into resultats select 'Livraison : lien inconnu → rien', suivi_livraison('faux-lien-0000000000000000000') is null, 'null';
do $$ begin
  perform 1 from commandes;
  insert into resultats values ('Livraison : un visiteur ne lit pas les commandes', (select count(*) from commandes) = 0, 'aucune ligne visible');
exception when insufficient_privilege then insert into resultats values ('Livraison : un visiteur ne lit pas les commandes', true, 'accès refusé');
end $$;

-- Avis : réservés aux acheteuses, modérés, bonus à la publication
select pg_temp.en_tant_que('authenticated', '00000000-0000-0000-0000-00000000e001');
do $$ begin
  perform donner_avis('{"cle": "female/boubou-wax-fleurs", "note": 5}');
  insert into resultats values ('Avis : refusé sans commande de l''article', false, 'accepté !');
exception when others then insert into resultats values ('Avis : refusé sans commande de l''article', sqlerrm like '%réservés%', sqlerrm);
end $$;
do $$ begin
  insert into avis (produit_id, client_id, auteur, note) select p.id, k.id, 'Nadège', 5 from produits p, clients k
   where p.cle = 'female/boubou-wax-fleurs' and k.compte_id = '00000000-0000-0000-0000-00000000e001';
  insert into resultats values ('Avis : pas d''insertion directe (on passe par donner_avis)', false, 'accepté !');
exception when others then insert into resultats values ('Avis : pas d''insertion directe (on passe par donner_avis)', true, sqlerrm);
end $$;
create temp table av as select (donner_avis('{"cle": "female/jupe-longue-wax", "note": 4, "ressenti": "juste", "texte": "Très beau tissu.", "auteur": "Nadège"}')).*;
grant select on av to anon, authenticated;
insert into resultats select 'Avis : déposé, vérifié, taille commandée reprise, en attente', verifie and not visible and taille_portee = 'L' and ressenti = 'juste',
  'taille ' || taille_portee || ', ressenti ' || ressenti from av;
select pg_temp.en_tant_que('anon', null);
insert into resultats select 'Avis : invisible avant publication', count(*) = 0, count(*) || ' visible(s)' from avis where id = (select id from av);
select pg_temp.en_tant_que('authenticated', '00000000-0000-0000-0000-00000000a001');
do $$ begin
  perform moderer_avis((select id from av), false, '');
  insert into resultats values ('Avis : refus sans motif impossible', false, 'accepté !');
exception when others then insert into resultats values ('Avis : refus sans motif impossible', true, sqlerrm);
end $$;
select moderer_avis((select id from av), true);
select pg_temp.en_tant_que('anon', null);
insert into resultats select 'Avis : publié → note moyenne et ressenti sur la fiche', n.note_moyenne = 4 and n.ressenti = 'juste',
  n.note_moyenne || '/5, taille ' || n.ressenti from notes_produits n join produits p on p.id = n.produit_id where p.cle = 'female/jupe-longue-wax';
select pg_temp.en_tant_que('authenticated', '00000000-0000-0000-0000-00000000e001');
insert into resultats select 'Avis : publication → +5 points', (select count(*) from points where motif = 'avis') = 1,
  (select sum(points) from points where motif = 'avis') || ' points';

-- Carnet de mesures complet : +5 points, une seule fois
insert into mesures (compte_id, taille_cm, poitrine, tour_taille, hanches) values ('00000000-0000-0000-0000-00000000e001', 165, 92, 74, 100);
update mesures set hanches = 101 where compte_id = '00000000-0000-0000-0000-00000000e001';
insert into resultats select 'Carnet : mesures complètes → +5 points une seule fois', count(*) = 1 and sum(points) = 5,
  count(*) || ' bonus, ' || sum(points) || ' points' from points where motif = 'carnet';

-- Collection enfants : tailles par âge
reset role;
do $$ begin
  insert into produits (cle, nom, rayon, categorie, prix, enfant) values ('admin/test-enfant', 'Ensemble Wax Petit Prince', 'male', 'outfit', 12500, true);
  insert into variantes (produit_id, taille, stock) select id, t, 2 from produits, unnest(array['2A', '8A', '16A']) t where cle = 'admin/test-enfant';
  insert into resultats values ('Enfants : tailles 2A à 16A acceptées', true, '2A, 8A, 16A');
exception when others then insert into resultats values ('Enfants : tailles 2A à 16A acceptées', false, sqlerrm);
end $$;
do $$ begin
  insert into variantes (produit_id, taille, stock) select id, '18A', 1 from produits where cle = 'admin/test-enfant';
  insert into resultats values ('Enfants : taille hors 2–16 ans refusée', false, 'acceptée !');
exception when check_violation then insert into resultats values ('Enfants : taille hors 2–16 ans refusée', true, 'refusée');
end $$;

-- ----------------------------------------------------------------------------- 7. connexion admin (API)
reset role;
insert into prive.reglages (cle, valeur) values ('jwt_secret', 'secret-de-test-0123456789-abcdefghijklmnop') on conflict do nothing;
select prive.ajouter_admin('test-gerante', 'Gérante test API', 'mot-de-passe-solide');
select pg_temp.en_tant_que('anon', null);
insert into resultats select 'Connexion admin : bon mot de passe → jeton signé', (r ->> 'jeton') ~ '^[\w-]+\.[\w-]+\.[\w-]+$' and r ->> 'nom' = 'Gérante test API',
  'jeton de ' || length(r ->> 'jeton') || ' caractères' from (select connexion_admin('Test-Gerante', 'mot-de-passe-solide') as r) x;
insert into resultats select 'Connexion admin : mauvais mot de passe refusé', r ? 'erreur' and not r ? 'jeton', r ->> 'erreur'
  from (select connexion_admin('test-gerante', 'mauvais') as r) x;
select connexion_admin('test-gerante', 'mauvais') from generate_series(1, 4);
insert into resultats select 'Connexion admin : bloquée après 5 échecs', r ->> 'erreur' like 'Trop d''essais%', r ->> 'erreur'
  from (select connexion_admin('test-gerante', 'mot-de-passe-solide') as r) x;
do $$ begin
  perform 1 from prive.reglages;
  insert into resultats values ('Connexion admin : secret JWT inaccessible au visiteur', false, 'lisible !');
exception when insufficient_privilege then insert into resultats values ('Connexion admin : secret JWT inaccessible au visiteur', true, 'accès refusé');
end $$;

reset role;
\set QUIET off
\pset format aligned
select case when ok then '✓' else '✗' end as " ", test, detail from resultats;
select case when bool_and(ok) then 'TOUS LES TESTS PASSENT (' || count(*) || ')' else 'ÉCHECS : ' || count(*) filter (where not ok) end as bilan from resultats;
rollback;
