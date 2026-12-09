-- =============================================================================
-- Logique métier côté serveur (PL/pgSQL) : rien de ce qui compte (prix, stock,
-- remise, frais) n'est calculé par le navigateur.
-- =============================================================================
set search_path = boutique, public;

-- Identifiant de l'utilisateur connecté, lu dans le jeton JWT transmis par l'API
-- (Supabase / PostgREST renseignent « request.jwt.claims »). Null pour un visiteur anonyme.
create or replace function utilisateur_courant() returns uuid
language sql stable as $$
  select nullif(coalesce(
    current_setting('request.jwt.claim.sub', true),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
  ), '')::uuid
$$;

create or replace function est_admin() returns boolean
language sql stable security definer set search_path = boutique, public as $$
  select exists (select 1 from admins where compte_id = utilisateur_courant())
$$;

-- Prix de vente effectif
create or replace function prix_effectif(p produits) returns integer
language sql immutable as $$ select coalesce(p.prix_promo, p.prix) $$;

-- ----------------------------------------------------------------------------- code promo
create or replace function verifier_code_promo(p_code text, p_sous_total integer)
returns table (valide boolean, remise integer, message text)
language plpgsql stable security definer set search_path = boutique, public as $$
declare
  c codes_promo;
begin
  select * into c from codes_promo where code = upper(trim(p_code));
  if not found or not c.actif then return query select false, 0, 'Code inconnu.'; return; end if;
  if c.debut is not null and now() < c.debut then return query select false, 0, 'Ce code n''est pas encore valable.'; return; end if;
  if c.fin is not null and now() > c.fin then return query select false, 0, 'Ce code a expiré.'; return; end if;
  if c.usages_max is not null and c.usages >= c.usages_max then return query select false, 0, 'Ce code a déjà été utilisé le nombre maximum de fois.'; return; end if;
  if p_sous_total < c.minimum then return query select false, 0, format('Ce code est valable dès %s FCFA d''achat.', c.minimum); return; end if;
  return query select true,
    case c.type
      when 'pourcent' then (round(p_sous_total * c.valeur / 100.0 / 100) * 100)::integer  -- arrondi à 100 FCFA
      else least(c.valeur, p_sous_total)
    end,
    c.description;
end $$;

-- ----------------------------------------------------------------------------- passer commande
-- Entrée (JSON) :
-- { "client": {"nom": "...", "telephone": "...", "email": "..."},
--   "zone_id": 2, "adresse": "...", "note": "...", "code_promo": "BIENVENUE",
--   "retrait": false, "points": 55,      -- points fidélité à utiliser (cliente connectée seulement)
--   "lignes": [ {"cle": "female/pull-kente", "taille": "M", "quantite": 1}, ... ] }
-- Sortie : { "reference", "jeton_suivi", "sous_total", "remise", "remise_points", "points_utilises",
--            "points_gagnes", "frais_livraison", "total", "lignes": [...] }
create or replace function passer_commande(p jsonb)
returns jsonb
language plpgsql volatile security definer set search_path = boutique, public as $$
declare
  v_client   uuid;
  v_compte   uuid := utilisateur_courant();
  v_zone     zones_livraison;
  v_seuil    integer;
  v_cmd      commandes;
  v_sous     integer := 0;
  v_remise   integer := 0;
  v_frais    integer := 0;
  v_code     text := nullif(upper(trim(coalesce(p ->> 'code_promo', ''))), '');
  v_promo    record;
  l          jsonb;
  v_prod     produits;
  v_var      variantes;
  v_lignes   jsonb := '[]';
  v_points   jsonb := '{"utilises": 0, "remise": 0}';
  v_gagnes   integer := 0;
begin
  if coalesce(trim(p #>> '{client,nom}'), '') = '' or coalesce(trim(p #>> '{client,telephone}'), '') = '' then
    raise exception 'Nom et téléphone obligatoires' using errcode = '22023';
  end if;
  if jsonb_typeof(p -> 'lignes') <> 'array' or jsonb_array_length(p -> 'lignes') = 0 then
    raise exception 'Panier vide' using errcode = '22023';
  end if;
  if jsonb_array_length(p -> 'lignes') > 30 then
    raise exception 'Trop d''articles dans une seule commande' using errcode = '22023';
  end if;

  -- Client : réutilisé par compte ou par téléphone, sinon créé
  select id into v_client from clients
   where (v_compte is not null and compte_id = v_compte)
      or (compte_id is null and telephone = trim(p #>> '{client,telephone}') and nom = trim(p #>> '{client,nom}'))
   limit 1;
  if v_client is null then
    insert into clients (compte_id, nom, telephone, email)
    values (v_compte, trim(p #>> '{client,nom}'), trim(p #>> '{client,telephone}'), nullif(trim(p #>> '{client,email}'), ''))
    returning id into v_client;
  end if;

  insert into commandes (client_id, zone_id, adresse, note, sous_total, retrait)
  values (v_client, (p ->> 'zone_id')::smallint, coalesce(p ->> 'adresse', ''), left(coalesce(p ->> 'note', ''), 500), 0,
          coalesce((p ->> 'retrait')::boolean, false))
  returning * into v_cmd;

  -- Lignes : prix et stock lus en base, stock verrouillé puis décrémenté (réservation)
  for l in select * from jsonb_array_elements(p -> 'lignes') loop
    select * into v_prod from produits where cle = l ->> 'cle';
    if not found or v_prod.statut = 'brouillon' then
      raise exception 'Article introuvable : %', l ->> 'cle' using errcode = 'P0002';
    end if;
    if v_prod.statut = 'rupture' then
      raise exception 'Article en rupture : %', v_prod.nom using errcode = 'P0001';
    end if;
    select * into v_var from variantes
     where produit_id = v_prod.id and taille = coalesce(nullif(l ->> 'taille', ''), 'unique')
     for update;
    if not found then
      raise exception 'Taille % indisponible pour %', coalesce(l ->> 'taille', '?'), v_prod.nom using errcode = 'P0001';
    end if;
    if v_var.stock < (l ->> 'quantite')::integer then
      raise exception 'Stock insuffisant pour % (taille %) : % restant(s)', v_prod.nom, v_var.taille, v_var.stock using errcode = 'P0001';
    end if;
    update variantes set stock = stock - (l ->> 'quantite')::integer
     where produit_id = v_prod.id and taille = v_var.taille;
    insert into lignes_commande (commande_id, produit_id, taille, quantite, prix_unitaire, nom)
    values (v_cmd.id, v_prod.id, v_var.taille, (l ->> 'quantite')::integer, prix_effectif(v_prod), v_prod.nom)
    on conflict (commande_id, produit_id, taille) do update set quantite = lignes_commande.quantite + excluded.quantite;
    v_sous := v_sous + prix_effectif(v_prod) * (l ->> 'quantite')::integer;
    v_lignes := v_lignes || jsonb_build_object('nom', v_prod.nom, 'taille', v_var.taille,
      'quantite', (l ->> 'quantite')::integer, 'prix_unitaire', prix_effectif(v_prod));
  end loop;

  -- Code promo (compté une fois la commande validée)
  if v_code is not null then
    select * into v_promo from verifier_code_promo(v_code, v_sous);
    if not v_promo.valide then
      raise exception '%', v_promo.message using errcode = '22023';
    end if;
    v_remise := v_promo.remise;
    update codes_promo set usages = usages + 1 where code = v_code;
  end if;

  -- Livraison : frais de la zone, offerts au-delà du seuil (paramètre « livraison_gratuite_des »)
  if v_cmd.zone_id is not null then
    select * into v_zone from zones_livraison where id = v_cmd.zone_id and actif;
    if not found then raise exception 'Zone de livraison inconnue' using errcode = '22023'; end if;
    select (valeur #>> '{}')::integer into v_seuil from parametres where cle = 'livraison_gratuite_des';
    v_frais := case when v_seuil > 0 and v_sous >= v_seuil then 0 else v_zone.frais end;
  end if;

  -- Points fidélité (006_nouveautes.sql) : utilisés seulement par une cliente connectée, plafonnés côté serveur
  if coalesce((p ->> 'points')::integer, 0) > 0 then
    if v_compte is null then
      raise exception 'Connectez-vous pour utiliser vos points' using errcode = '42501';
    end if;
    v_points := utiliser_points(v_client, v_cmd.id, (p ->> 'points')::integer, v_sous - v_remise);
    v_remise := v_remise + (v_points ->> 'remise')::integer;
  end if;

  update commandes set sous_total = v_sous, remise = v_remise, remise_points = (v_points ->> 'remise')::integer,
         code_promo = v_code, frais_livraison = v_frais
   where id = v_cmd.id returning * into v_cmd;
  insert into historique_commandes (commande_id, de, vers, par) values (v_cmd.id, null, 'nouvelle', v_compte);
  v_gagnes := crediter_commande(v_cmd);

  return jsonb_build_object(
    'reference', v_cmd.reference, 'jeton_suivi', v_cmd.jeton_suivi, 'sous_total', v_cmd.sous_total,
    'remise', v_cmd.remise, 'remise_points', v_cmd.remise_points, 'points_utilises', (v_points ->> 'utilises')::integer,
    'points_gagnes', v_gagnes, 'frais_livraison', v_cmd.frais_livraison, 'total', v_cmd.total, 'zone', v_zone.nom,
    'delai', v_zone.delai, 'lignes', v_lignes);
end $$;

-- ----------------------------------------------------------------------------- suivi des commandes (admin)
-- nouvelle → confirmee → preparee → expediee (« en route ») → livree ; « preparee » peut être sautée.
-- Annulation possible avant livraison : stock, code promo et points fidélité restitués.
create or replace function changer_statut(p_commande uuid, p_statut statut_commande)
returns commandes
language plpgsql volatile security definer set search_path = boutique, public as $$
declare
  c commandes;
  ok boolean;
  v_ancien statut_commande;
begin
  if not est_admin() then raise exception 'Réservé aux administrateurs' using errcode = '42501'; end if;
  select * into c from commandes where id = p_commande for update;
  if not found then raise exception 'Commande introuvable' using errcode = 'P0002'; end if;
  ok := case c.statut
    when 'nouvelle'  then p_statut in ('confirmee', 'annulee')
    when 'confirmee' then p_statut in ('preparee', 'expediee', 'annulee')
    when 'preparee'  then p_statut in ('expediee', 'annulee') or (p_statut = 'livree' and c.retrait) -- retrait : directement « retirée »
    when 'expediee'  then p_statut in ('livree', 'annulee')
    else false
  end;
  if not ok then raise exception 'Passage de « % » à « % » impossible', c.statut, p_statut using errcode = '22023'; end if;
  if p_statut = 'annulee' then
    update variantes v set stock = v.stock + l.quantite
      from lignes_commande l where l.commande_id = c.id and v.produit_id = l.produit_id and v.taille = l.taille;
    if c.code_promo is not null then
      update codes_promo set usages = greatest(usages - 1, 0) where code = c.code_promo;
    end if;
    perform annuler_points(c.id);
  end if;
  v_ancien := c.statut;
  update commandes set statut = p_statut where id = c.id returning * into c;
  insert into historique_commandes (commande_id, de, vers, par) values (c.id, v_ancien, p_statut, utilisateur_courant());
  return c;
end $$;

-- Rupture automatique : un article dont toutes les tailles sont à 0 passe en « rupture » (et inversement)
create or replace function maj_rupture() returns trigger language plpgsql set search_path = boutique, public as $$
declare
  v_id uuid := coalesce(new.produit_id, old.produit_id);
  v_total integer;
begin
  select coalesce(sum(stock), 0) into v_total from variantes where produit_id = v_id;
  update produits set statut = case when v_total = 0 then 'rupture'::statut_article else 'en_stock'::statut_article end
   where id = v_id and statut <> 'brouillon'
     and statut <> case when v_total = 0 then 'rupture'::statut_article else 'en_stock'::statut_article end;
  return null;
end $$;
create trigger variantes_rupture after insert or update of stock or delete on variantes
  for each row execute function maj_rupture();
