-- =============================================================================
-- Ateliers (tailleurs) et sur-mesure suivi.
--   • inscription d'un atelier : identité, emplacement, horaires, spécialités, services, capacité ;
--   • déménagement (nouvel emplacement à une date d'effet, ancien conservé), fermetures temporaires ;
--   • recherche des ateliers proches (distance calculée en SQL, sans extension) ;
--   • commande sur-mesure : bon validé par le client AVANT la coupe, étapes, lien de suivi secret ;
--   • commande de groupe (mariage, dot) : un lien par participant, sans compte.
-- =============================================================================
set search_path = boutique, public;

create type type_lieu as enum ('local', 'domicile', 'ambulant');
create type statut_atelier as enum ('en_attente', 'verifie', 'suspendu', 'ferme');
create type role_atelier as enum ('proprietaire', 'gerant', 'apprenti');
create type etape_sur_mesure as enum
  ('brouillon', 'envoyee', 'validee', 'tissu_recu', 'coupe', 'couture', 'essayage', 'prete', 'retiree', 'annulee');

-- Jeton secret d'un lien (impossible à deviner) : 32 caractères aléatoires (122 bits), sans extension
create or replace function nouveau_jeton() returns text language sql volatile as $$
  select replace(gen_random_uuid()::text, '-', '')
$$;

-- ----------------------------------------------------------------------------- ateliers
create table ateliers (
  id               uuid primary key default gen_random_uuid(),
  nom              text not null check (length(trim(nom)) > 1),
  telephone        text not null,
  whatsapp         text,
  type_lieu        type_lieu not null default 'local',
  rayon_km         smallint check (rayon_km between 1 and 100),    -- atelier ambulant / à domicile
  specialites      text[] not null default '{}',                   -- robes, costumes, traditionnel, enfants…
  services         text[] not null default '{sur_mesure}'
                   check (services <@ array['sur_mesure', 'retouches', 'prise_mesures', 'domicile']),
  prix_prise_mesures integer not null default 0 check (prix_prise_mesures >= 0),
  capacite_semaine smallint not null default 10 check (capacite_semaine between 1 and 500),
  delai_jours      smallint not null default 7 check (delai_jours between 1 and 120),
  acompte_pct      smallint not null default 50 check (acompte_pct between 0 and 100),
  jours_retrait    smallint not null default 30 check (jours_retrait between 7 and 365), -- tenue non retirée
  numero_reversement text,                                         -- Airtel Money / Mobicash (jamais public)
  identite_verifiee boolean not null default false,
  statut           statut_atelier not null default 'en_attente',
  a_controler      boolean not null default false,                 -- alerte anti-fraude
  cree_le          timestamptz not null default now(),
  modifie_le       timestamptz not null default now(),
  constraint rayon_si_mobile check (type_lieu = 'local' or rayon_km is not null)
);
create trigger ateliers_maj before update on ateliers for each row execute function maj_horodatage();

create table membres_atelier (
  atelier_id uuid not null references ateliers (id) on delete cascade,
  compte_id  uuid not null,
  role       role_atelier not null,
  primary key (atelier_id, compte_id)
);
create unique index un_proprietaire on membres_atelier (atelier_id) where role = 'proprietaire';

-- Emplacements successifs : le déménagement ajoute une ligne avec sa date d'effet, l'historique reste.
create table adresses_atelier (
  id          bigserial primary key,
  atelier_id  uuid not null references ateliers (id) on delete cascade,
  ville       text not null,
  quartier    text not null,
  repere      text not null default '',                  -- « face à la pharmacie… »
  lat         double precision not null check (lat between -90 and 90),
  lng         double precision not null check (lng between -180 and 180),
  photo_facade text,
  photo_lat   double precision,                           -- position du téléphone lors de la photo
  photo_lng   double precision,
  date_effet  date not null default current_date,
  verifiee    boolean not null default false,
  cree_le     timestamptz not null default now(),
  unique (atelier_id, date_effet)
);

create table horaires_atelier (
  atelier_id uuid not null references ateliers (id) on delete cascade,
  jour       smallint not null check (jour between 1 and 7),   -- 1 = lundi
  ouvre      time not null,
  ferme      time not null check (ferme > ouvre),
  primary key (atelier_id, jour, ouvre)
);

create table fermetures_atelier (
  id          bigserial primary key,
  atelier_id  uuid not null references ateliers (id) on delete cascade,
  du          date not null,
  au          date,                                       -- null : fermeture définitive
  motif       text not null default '',
  check (au is null or au >= du)
);

-- ----------------------------------------------------------------------------- carnet de mesures complet
alter table mesures
  add column cou smallint check (cou between 25 and 70),
  add column carrure smallint check (carrure between 25 and 80),
  add column tour_bras smallint check (tour_bras between 15 and 70),
  add column longueur_bras smallint check (longueur_bras between 40 and 95),
  add column longueur_buste smallint check (longueur_buste between 25 and 70),
  add column taille_sol smallint check (taille_sol between 70 and 140),
  add column entrejambe smallint check (entrejambe between 50 and 110),
  add column source text check (source in ('moi', 'tailleur', 'vetement', 'camera')),
  add column pris_par uuid references ateliers (id) on delete set null,   -- badge « pris par un professionnel »
  add column pris_le date,
  add column ajustement text check (ajustement in ('pres', 'aisance'));

-- ----------------------------------------------------------------------------- commandes de groupe
create table groupes (
  id              uuid primary key default gen_random_uuid(),
  atelier_id      uuid not null references ateliers (id),
  organisateur    uuid not null,                          -- compte de l'organisatrice
  titre           text not null,
  date_evenement  date not null,
  limite_mesures  date not null,
  limite_paiement date not null,
  modeles         jsonb not null check (jsonb_typeof(modeles) = 'array'), -- [{ "modele": "Robe", "prix": 25000 }]
  jeton           text not null unique default nouveau_jeton(),
  cree_le         timestamptz not null default now(),
  check (limite_mesures <= date_evenement and limite_paiement <= date_evenement)
);

create table participants_groupe (
  id         uuid primary key default gen_random_uuid(),
  groupe_id  uuid not null references groupes (id) on delete cascade,
  nom        text not null,
  telephone  text,
  modele     text not null,
  mesures    jsonb not null default '{}',
  part       integer not null check (part >= 0),
  paye       integer not null default 0 check (paye >= 0),
  jeton      text not null unique default nouveau_jeton(),  -- chacun ne voit que sa fiche
  cree_le    timestamptz not null default now()
);

-- ----------------------------------------------------------------------------- commandes sur-mesure
create sequence sur_mesure_numero;
create table commandes_sur_mesure (
  id             uuid primary key default gen_random_uuid(),
  reference      text not null unique default ('SM-' || lpad(nextval('boutique.sur_mesure_numero')::text, 5, '0')),
  atelier_id     uuid not null references ateliers (id),
  client_nom     text not null,
  client_tel     text not null,
  client_compte  uuid,                                    -- rempli si le client crée son compte
  destinataire_tel text,                                  -- commande offerte : suit sans voir le prix
  groupe_id      uuid references groupes (id) on delete set null,
  modele_photo   text,
  description    text not null,
  tissu_fourni   boolean not null default true,
  tissu_photo    text,                                    -- preuve de l'état du tissu confié
  tissu_metres   numeric(4, 2) check (tissu_metres > 0),
  garder_chutes  boolean not null default true,
  mesures        jsonb not null default '{}',
  lignes         jsonb not null default '[]' check (jsonb_typeof(lignes) = 'array'), -- [{ "libelle", "prix" }]
  total          integer not null default 0 check (total >= 0),
  acompte        integer not null default 0 check (acompte >= 0),
  paye           integer not null default 0 check (paye >= 0),
  date_essayage  date,
  date_promise   date not null,
  etape          etape_sur_mesure not null default 'brouillon',
  valide_le      timestamptz,                             -- validation du bon par le client
  coupe_le       timestamptz,                             -- après : modèle et mesures figés
  prete_le       timestamptz,
  jeton          text not null unique default nouveau_jeton(),
  cree_le        timestamptz not null default now(),
  modifie_le     timestamptz not null default now(),
  check (acompte <= total and paye <= total)
);
create index sur_mesure_atelier on commandes_sur_mesure (atelier_id, etape, date_promise);
create trigger sur_mesure_maj before update on commandes_sur_mesure for each row execute function maj_horodatage();

create table etapes_sur_mesure (
  id          bigserial primary key,
  commande_id uuid not null references commandes_sur_mesure (id) on delete cascade,
  etape       etape_sur_mesure not null,
  photo       text,
  note        text not null default '',
  par         uuid,
  le          timestamptz not null default now()
);

-- Total = somme des lignes (main-d'œuvre, doublure, mercerie…), calculé par le serveur
create or replace function calcul_total_sur_mesure() returns trigger language plpgsql set search_path = boutique, public as $$
begin
  new.total := coalesce((select sum((l ->> 'prix')::integer) from jsonb_array_elements(new.lignes) l), 0);
  if tg_op = 'INSERT' and new.acompte = 0 then
    new.acompte := round(new.total * (select acompte_pct from ateliers where id = new.atelier_id) / 100.0 / 100) * 100;
  end if;
  return new;
end $$;
create trigger sur_mesure_total before insert or update of lignes on commandes_sur_mesure
  for each row execute function calcul_total_sur_mesure();

-- Règle « avant la coupe » : une fois le bon validé, modèle, mesures et prix ne changent plus sans
-- nouvelle validation ; une fois le tissu coupé, plus du tout.
create or replace function figer_apres_validation() returns trigger language plpgsql as $$
begin
  if (new.description, new.mesures, new.lignes, new.modele_photo) is distinct from
     (old.description, old.mesures, old.lignes, old.modele_photo) then
    if old.coupe_le is not null then
      raise exception 'Tissu déjà coupé : le modèle et les mesures ne peuvent plus changer (une retouche est une nouvelle commande).';
    elsif old.valide_le is not null then
      -- modification avant la coupe : le client doit valider à nouveau
      new.valide_le := null;
      new.etape := 'envoyee';
    end if;
  end if;
  return new;
end $$;
create trigger sur_mesure_figee before update on commandes_sur_mesure
  for each row execute function figer_apres_validation();

-- ----------------------------------------------------------------------------- fonctions
-- Rôle de l'utilisateur courant dans un atelier (null s'il n'en est pas membre)
create or replace function role_dans(p_atelier uuid) returns role_atelier
language sql stable security definer set search_path = boutique, public as $$
  select role from membres_atelier where atelier_id = p_atelier and compte_id = utilisateur_courant()
$$;

-- Emplacement en vigueur à une date (le plus récent dont la date d'effet est passée)
create or replace function adresse_a(p_atelier uuid, p_le date default current_date) returns adresses_atelier
language sql stable as $$
  select * from adresses_atelier where atelier_id = p_atelier and date_effet <= p_le
  order by date_effet desc limit 1
$$;

-- Ouvert ce jour-là ? (pas de fermeture temporaire ou définitive en cours)
create or replace function ouvert_le(p_atelier uuid, p_le date default current_date) returns boolean
language sql stable as $$
  select not exists (select 1 from fermetures_atelier
                     where atelier_id = p_atelier and du <= p_le and (au is null or au >= p_le))
$$;

-- Distance en km entre deux points (formule de haversine)
create or replace function distance_km(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
returns double precision language sql immutable as $$
  select 2 * 6371 * asin(sqrt(power(sin(radians(lat2 - lat1) / 2), 2)
       + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)))
$$;

-- Prochaine date de livraison tenable, selon la capacité de l'atelier et ses commandes en cours
create or replace function date_disponible(p_atelier uuid) returns date
language plpgsql stable security definer set search_path = boutique, public as $$
declare a ateliers; en_cours integer; d date;
begin
  select * into a from ateliers where id = p_atelier;
  select count(*) into en_cours from commandes_sur_mesure
   where atelier_id = p_atelier and etape in ('validee', 'tissu_recu', 'coupe', 'couture', 'essayage');
  d := current_date + a.delai_jours + 7 * (en_cours / a.capacite_semaine);
  -- décaler après une fermeture temporaire qui tombe pendant le travail
  select greatest(d, max(au) + a.delai_jours) into d from fermetures_atelier
   where atelier_id = p_atelier and au is not null and du <= d and au >= current_date;
  return coalesce(d, current_date + a.delai_jours + 7 * (en_cours / a.capacite_semaine));
end $$;

-- Ateliers vérifiés et ouverts autour d'un point. Un atelier « à domicile » n'est montré qu'à
-- ~1 km près (vie privée) : son adresse exacte n'est donnée qu'au client qui a réservé.
create or replace function ateliers_proches(p_lat double precision, p_lng double precision,
  p_rayon_km double precision default 10, p_service text default null)
returns table (atelier_id uuid, nom text, quartier text, ville text, repere text, lat double precision, lng double precision,
               distance_km numeric, type_lieu type_lieu, specialites text[], prix_prise_mesures integer, prochaine_date date,
               adresse_verifiee boolean, demenage_le date)
language sql stable security definer set search_path = boutique, public as $$
  select a.id, a.nom, ad.quartier, ad.ville,
         case when a.type_lieu = 'local' then ad.repere else '' end,
         case when a.type_lieu = 'local' then ad.lat else round(ad.lat::numeric, 2)::double precision end,
         case when a.type_lieu = 'local' then ad.lng else round(ad.lng::numeric, 2)::double precision end,
         round(distance_km(p_lat, p_lng, ad.lat, ad.lng)::numeric, 1),
         a.type_lieu, a.specialites, a.prix_prise_mesures, date_disponible(a.id), ad.verifiee,
         (select min(date_effet) from adresses_atelier f where f.atelier_id = a.id and f.date_effet > current_date)
    from ateliers a
    cross join lateral adresse_a(a.id) ad
   where a.statut = 'verifie' and ad.id is not null and ouvert_le(a.id)
     and (p_service is null or p_service = any (a.services))
     and distance_km(p_lat, p_lng, ad.lat, ad.lng) <= p_rayon_km + coalesce(a.rayon_km, 0)
   order by distance_km(p_lat, p_lng, ad.lat, ad.lng)
$$;

-- Déménagement : nouvel emplacement à une date d'effet (aujourd'hui ou plus tard). L'ancien reste
-- dans l'historique ; la nouvelle adresse est « à vérifier » ; trop de déménagements → contrôle.
-- Renvoie le nombre de commandes en cours dont les clients doivent être prévenus.
create or replace function demenager(p_atelier uuid, p_ville text, p_quartier text, p_repere text,
  p_lat double precision, p_lng double precision, p_date_effet date default current_date, p_photo text default null)
returns integer language plpgsql security definer set search_path = boutique, public as $$
declare n integer;
begin
  if role_dans(p_atelier) not in ('proprietaire', 'gerant') or role_dans(p_atelier) is null then
    raise exception 'Seul le propriétaire ou le gérant peut changer l''emplacement de l''atelier.';
  end if;
  if p_date_effet < current_date then raise exception 'La date de déménagement ne peut pas être passée.'; end if;
  insert into adresses_atelier (atelier_id, ville, quartier, repere, lat, lng, photo_facade, date_effet)
  values (p_atelier, p_ville, p_quartier, p_repere, p_lat, p_lng, p_photo, p_date_effet)
  on conflict (atelier_id, date_effet) do update
    set ville = excluded.ville, quartier = excluded.quartier, repere = excluded.repere,
        lat = excluded.lat, lng = excluded.lng, photo_facade = excluded.photo_facade, verifiee = false;
  if (select count(*) from adresses_atelier where atelier_id = p_atelier and cree_le > now() - interval '90 days') > 3 then
    update ateliers set a_controler = true where id = p_atelier;
  end if;
  select count(*) into n from commandes_sur_mesure
   where atelier_id = p_atelier and etape not in ('brouillon', 'retiree', 'annulee');
  return n;
end $$;

-- Lien de suivi (sans compte) : ce que voit la personne qui détient le jeton.
-- Le destinataire d'un cadeau ne voit pas les prix.
create or replace function suivi(p_jeton text) returns jsonb
language plpgsql stable security definer set search_path = boutique, public as $$
declare c commandes_sur_mesure; cadeau boolean := false; r jsonb;
begin
  select * into c from commandes_sur_mesure where jeton = p_jeton;
  if not found then return null; end if;
  cadeau := c.destinataire_tel is not null;
  r := jsonb_build_object(
    'reference', c.reference, 'etape', c.etape, 'description', c.description, 'modele_photo', c.modele_photo,
    'date_essayage', c.date_essayage, 'date_promise', c.date_promise, 'valide_le', c.valide_le,
    'atelier', (select jsonb_build_object('nom', a.nom, 'verifie', a.statut = 'verifie', 'whatsapp', a.whatsapp,
                        'quartier', ad.quartier, 'repere', ad.repere, 'lat', ad.lat, 'lng', ad.lng)
                  from ateliers a cross join lateral adresse_a(a.id) ad where a.id = c.atelier_id),
    'etapes', (select coalesce(jsonb_agg(jsonb_build_object('etape', e.etape, 'le', e.le, 'photo', e.photo, 'note', e.note)
                                order by e.le), '[]') from etapes_sur_mesure e where e.commande_id = c.id),
    'conditions', (select jsonb_build_object('jours_retrait', jours_retrait) from ateliers where id = c.atelier_id));
  if not cadeau then
    r := r || jsonb_build_object('mesures', c.mesures, 'lignes', c.lignes, 'total', c.total,
                                 'acompte', c.acompte, 'paye', c.paye, 'reste', c.total - c.paye,
                                 'tissu_photo', c.tissu_photo, 'tissu_metres', c.tissu_metres);
  end if;
  return r;
end $$;

-- Le client valide le bon (modèle, mesures, prix, dates) depuis son lien, avant toute coupe
create or replace function valider_bon(p_jeton text) returns etape_sur_mesure
language plpgsql security definer set search_path = boutique, public as $$
declare c commandes_sur_mesure;
begin
  select * into c from commandes_sur_mesure where jeton = p_jeton for update;
  if not found then raise exception 'Lien inconnu.'; end if;
  if c.etape <> 'envoyee' then raise exception 'Ce bon n''est pas en attente de validation (étape : %).', c.etape; end if;
  update commandes_sur_mesure set etape = 'validee', valide_le = now() where id = c.id;
  insert into etapes_sur_mesure (commande_id, etape) values (c.id, 'validee');
  return 'validee';
end $$;

-- L'atelier fait avancer la commande (dans l'ordre), avec une photo facultative
create or replace function avancer_etape(p_commande uuid, p_etape etape_sur_mesure, p_photo text default null, p_note text default '')
returns etape_sur_mesure language plpgsql security definer set search_path = boutique, public as $$
declare c commandes_sur_mesure;
  ordre constant etape_sur_mesure[] := array['brouillon', 'envoyee', 'validee', 'tissu_recu', 'coupe', 'couture', 'essayage', 'prete', 'retiree']::etape_sur_mesure[];
begin
  select * into c from commandes_sur_mesure where id = p_commande for update;
  if not found or role_dans(c.atelier_id) is null then raise exception 'Commande introuvable.'; end if;
  if p_etape = 'annulee' then
    if c.coupe_le is not null then raise exception 'Tissu déjà coupé : l''annulation se règle selon les conditions (acompte conservé).'; end if;
  elsif array_position(ordre, p_etape) is distinct from array_position(ordre, c.etape) + 1
        and not (c.etape = 'validee' and p_etape = 'coupe' and not c.tissu_fourni) then
    raise exception 'Étape suivante attendue : % (demandé : %).', ordre[array_position(ordre, c.etape) + 1], p_etape;
  end if;
  if p_etape in ('tissu_recu', 'coupe') and c.valide_le is null then
    raise exception 'Le client n''a pas encore validé le bon : impossible de commencer.';
  end if;
  if p_etape = 'tissu_recu' and p_photo is null then
    raise exception 'Photographiez le tissu à sa réception (preuve de son état et du métrage).';
  end if;
  if p_etape = 'coupe' and c.paye < c.acompte then
    raise exception 'Acompte non réglé (% FCFA attendus, % payés) : ne coupez pas le tissu.', c.acompte, c.paye;
  end if;
  update commandes_sur_mesure set etape = p_etape,
         coupe_le = case when p_etape = 'coupe' then now() else coupe_le end,
         prete_le = case when p_etape = 'prete' then now() else prete_le end
   where id = c.id;
  insert into etapes_sur_mesure (commande_id, etape, photo, note, par) values (c.id, p_etape, p_photo, p_note, utilisateur_courant());
  return p_etape;
end $$;

-- Tenues prêtes et non retirées au-delà du délai prévu (relance, puis règle des conditions)
create or replace view tenues_non_retirees with (security_invoker = true) as
  select c.id, c.reference, c.atelier_id, c.client_nom, c.client_tel, c.prete_le, c.total - c.paye as reste,
         (current_date - c.prete_le::date) as jours_depuis_prete, a.jours_retrait,
         (current_date - c.prete_le::date) >= a.jours_retrait as delai_depasse
    from commandes_sur_mesure c join ateliers a on a.id = c.atelier_id
   where c.etape = 'prete' and c.prete_le < now() - interval '7 days';

-- Commande de groupe : un participant s'inscrit avec le lien du groupe (sans compte) et reçoit son propre lien
create or replace function rejoindre_groupe(p_jeton_groupe text, p_nom text, p_telephone text, p_modele text, p_mesures jsonb)
returns text language plpgsql security definer set search_path = boutique, public as $$
declare g groupes; prix integer; j text;
begin
  select * into g from groupes where jeton = p_jeton_groupe;
  if not found then raise exception 'Lien de groupe inconnu.'; end if;
  if current_date > g.limite_mesures then raise exception 'La date limite des mesures est passée : contactez l''organisatrice.'; end if;
  select (m ->> 'prix')::integer into prix from jsonb_array_elements(g.modeles) m where m ->> 'modele' = p_modele;
  if prix is null then raise exception 'Modèle inconnu pour ce groupe : %.', p_modele; end if;
  insert into participants_groupe (groupe_id, nom, telephone, modele, mesures, part)
  values (g.id, p_nom, p_telephone, p_modele, coalesce(p_mesures, '{}'), prix) returning jeton into j;
  return j;
end $$;

-- Bilan pour l'organisatrice et l'atelier : qui a donné ses mesures, qui a payé
create or replace view bilan_groupes with (security_invoker = true) as
  select g.id as groupe_id, g.titre, g.atelier_id, g.organisateur,
         count(p.id) as participants,
         count(p.id) filter (where p.mesures <> '{}') as mesures_recues,
         count(p.id) filter (where p.paye >= p.part) as parts_payees,
         coalesce(sum(p.part), 0) as total_attendu, coalesce(sum(p.paye), 0) as total_encaisse
    from groupes g left join participants_groupe p on p.groupe_id = g.id
   group by g.id;

-- ----------------------------------------------------------------------------- sécurité
revoke all on all functions in schema boutique from public;
grant execute on function nouveau_jeton(), maj_horodatage() to anon, authenticated;
do $$ declare t text; begin
  foreach t in array array['ateliers', 'membres_atelier', 'adresses_atelier', 'horaires_atelier', 'fermetures_atelier',
                           'groupes', 'participants_groupe', 'commandes_sur_mesure', 'etapes_sur_mesure'] loop
    execute format('alter table boutique.%I enable row level security', t);
  end loop;
end $$;

-- Fiche publique d'un atelier vérifié (sans numéro de reversement ni alertes internes)
create or replace view ateliers_publics with (security_barrier) as
  select a.id, a.nom, a.whatsapp, a.type_lieu, a.rayon_km, a.specialites, a.services, a.prix_prise_mesures,
         a.delai_jours, a.acompte_pct, a.jours_retrait
    from ateliers a where a.statut = 'verifie';
grant select on ateliers_publics, horaires_atelier to anon, authenticated;
create policy publics on horaires_atelier for select using (true);

-- Membres de l'atelier : lecture de leur atelier ; seuls propriétaire et gérant le modifient.
-- (Le numéro de reversement est lisible par l'apprenti au niveau de la table : l'application
--  ne l'affiche qu'au propriétaire ; une colonne séparée pourra le cacher complètement.)
grant select, update on ateliers to authenticated;
grant insert on ateliers to authenticated;
create policy membres on ateliers for select to authenticated using (role_dans(id) is not null or est_admin());
create policy gestion on ateliers for update to authenticated
  using (role_dans(id) in ('proprietaire', 'gerant') or est_admin())
  with check (role_dans(id) in ('proprietaire', 'gerant') or est_admin());
create policy inscription on ateliers for insert to authenticated with check (statut = 'en_attente' and not identite_verifiee);

grant select on membres_atelier, adresses_atelier, fermetures_atelier to authenticated;
grant insert, delete on membres_atelier, fermetures_atelier to authenticated;
create policy equipe on membres_atelier for select to authenticated using (role_dans(atelier_id) is not null or est_admin());
create policy equipe_gestion on membres_atelier for insert to authenticated
  with check (role_dans(atelier_id) = 'proprietaire' and role <> 'proprietaire');
create policy equipe_retrait on membres_atelier for delete to authenticated using (role_dans(atelier_id) = 'proprietaire' and role <> 'proprietaire');
create policy adresses on adresses_atelier for select to authenticated using (role_dans(atelier_id) is not null or est_admin());
create policy fermetures on fermetures_atelier for select to authenticated using (role_dans(atelier_id) is not null or est_admin());
create policy fermetures_gestion on fermetures_atelier for insert to authenticated with check (role_dans(atelier_id) in ('proprietaire', 'gerant'));
create policy fermetures_retrait on fermetures_atelier for delete to authenticated using (role_dans(atelier_id) in ('proprietaire', 'gerant'));

grant select, insert, update on commandes_sur_mesure to authenticated;
grant usage on sequence sur_mesure_numero to authenticated;
grant select on etapes_sur_mesure to authenticated;
create policy atelier on commandes_sur_mesure for select to authenticated
  using (role_dans(atelier_id) is not null or client_compte = utilisateur_courant() or est_admin());
create policy creer on commandes_sur_mesure for insert to authenticated with check (role_dans(atelier_id) is not null);
create policy modifier on commandes_sur_mesure for update to authenticated
  using (role_dans(atelier_id) in ('proprietaire', 'gerant')) with check (role_dans(atelier_id) in ('proprietaire', 'gerant'));
create policy historique on etapes_sur_mesure for select to authenticated
  using (commande_id in (select id from commandes_sur_mesure));

grant select, insert on groupes to authenticated;
grant select on participants_groupe, bilan_groupes, tenues_non_retirees to authenticated;
create policy organiser on groupes for insert to authenticated with check (organisateur = utilisateur_courant());
create policy voir on groupes for select to authenticated
  using (organisateur = utilisateur_courant() or role_dans(atelier_id) is not null or est_admin());
create policy voir on participants_groupe for select to authenticated using (groupe_id in (select id from groupes));

grant execute on function ateliers_proches(double precision, double precision, double precision, text), suivi(text),
  valider_bon(text), rejoindre_groupe(text, text, text, text, jsonb), date_disponible(uuid), distance_km(double precision, double precision, double precision, double precision)
  to anon, authenticated;
grant execute on function demenager(uuid, text, text, text, double precision, double precision, date, text),
  avancer_etape(uuid, etape_sur_mesure, text, text), role_dans(uuid), adresse_a(uuid, date), ouvert_le(uuid, date) to authenticated;
