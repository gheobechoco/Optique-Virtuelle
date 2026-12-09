-- =============================================================================
-- Tissoir — schéma PostgreSQL (version 15 ou plus récente)
-- Catalogue, stock par taille, looks, clients, commandes, codes promo, avis.
-- Portable : Supabase, Neon, ou tout serveur PostgreSQL.
-- Montants en francs CFA (XOF), entiers : pas de centimes.
-- =============================================================================

create schema if not exists boutique;
set search_path = boutique, public;

-- ----------------------------------------------------------------------------- types
create type rayon as enum ('female', 'male');
create type categorie as enum ('top', 'bottom', 'dress', 'outfit', 'shoes', 'accessory');
create type statut_article as enum ('en_stock', 'rupture', 'brouillon');
create type matiere as enum ('lin', 'coton', 'laine', 'soie', 'synthetique', 'impermeable', 'cuir');
create type occasion as enum ('quotidien', 'bureau', 'soiree', 'ceremonie', 'sport', 'voyage');
-- confirmee → preparee (colis prêt) → expediee (« en route » sur le site) → livree
create type statut_commande as enum ('nouvelle', 'confirmee', 'preparee', 'expediee', 'livree', 'annulee');
create type type_remise as enum ('pourcent', 'montant');

-- Horodatage automatique des mises à jour
create or replace function maj_horodatage() returns trigger language plpgsql as $$
begin
  new.modifie_le := now();
  return new;
end $$;

-- ----------------------------------------------------------------------------- catalogue
create table produits (
  id            uuid primary key default gen_random_uuid(),
  cle           text not null unique,                 -- « female/pull-kente » ou « admin/<id> »
  nom           text not null check (length(trim(nom)) > 0),
  description   text not null default '',
  composition   text not null default '',
  rayon         rayon not null,
  categorie     categorie not null,
  prix          integer not null check (prix > 0),
  prix_promo    integer check (prix_promo > 0),
  statut        statut_article not null default 'en_stock',
  matiere       matiere,                               -- null : déduite côté site
  occasions     occasion[] not null default '{}',
  imprime       text,                                  -- imprimé de la collection Racines
  modele_3d     text,                                  -- chemin du .glb (cabine)
  modele_ar     text,                                  -- chemin du .glb articulé (miroir 3D)
  patron_cle    text references produits (cle) on update cascade on delete set null, -- patron 3D d'un article admin
  tissu_url     text,                                  -- photo du tissu posée sur le patron
  tissu_repetitions numeric(4, 1) check (tissu_repetitions between 1 and 8),
  photo_url     text,                                  -- photo catalogue
  enfant        boolean not null default false,        -- collection jeunes et enfants (tailles 2A…16A, pas d'essayage)
  ordre         integer not null default 0,            -- ordre d'affichage
  cree_le       timestamptz not null default now(),
  modifie_le    timestamptz not null default now(),
  constraint promo_inferieure check (prix_promo is null or prix_promo < prix)
);
create index produits_vitrine on produits (rayon, categorie, ordre) where statut <> 'brouillon';
create trigger produits_maj before update on produits for each row execute function maj_horodatage();

-- Stock par taille (XS…XL pour les vêtements, 36…45 pour les chaussures, « unique » sinon)
create table variantes (
  produit_id uuid not null references produits (id) on delete cascade,
  taille     text not null check (taille ~ '^(XXS|XS|S|M|L|XL|XXL|[0-9]{2}|([2-9]|1[0-6])A|unique)$'),
  stock      integer not null default 0 check (stock >= 0),
  ordre      smallint not null default 0,
  primary key (produit_id, taille)
);

-- Photos et modèles 3D supplémentaires (galerie de la fiche article)
create table medias (
  id         uuid primary key default gen_random_uuid(),
  produit_id uuid not null references produits (id) on delete cascade,
  url        text not null,
  genre      text not null default 'photo' check (genre in ('photo', 'porte', 'modele_3d')),
  ordre      smallint not null default 0
);
create index medias_produit on medias (produit_id, ordre);

create table looks (
  id        uuid primary key default gen_random_uuid(),
  cle       text unique,                               -- identifiant des looks du défilé
  nom       text not null,
  rayon     rayon not null,
  avatar    text,
  photo_url text,
  publie    boolean not null default true,
  ordre     integer not null default 0,
  cree_le   timestamptz not null default now()
);

create table looks_produits (
  look_id    uuid not null references looks (id) on delete cascade,
  produit_id uuid not null references produits (id) on delete cascade,
  ordre      smallint not null default 0,
  primary key (look_id, produit_id)
);

-- ----------------------------------------------------------------------------- livraison et promotions
create table zones_livraison (
  id      smallserial primary key,
  nom     text not null unique,
  frais   integer not null default 0 check (frais >= 0),
  delai   text not null default '',
  actif   boolean not null default true,
  ordre   smallint not null default 0
);

create table parametres (
  cle    text primary key,
  valeur jsonb not null
);

create table codes_promo (
  code           text primary key check (code = upper(code)),
  type           type_remise not null,
  valeur         integer not null check (valeur > 0),
  minimum        integer not null default 0 check (minimum >= 0),
  description    text not null default '',
  debut          timestamptz,
  fin            timestamptz,
  usages_max     integer check (usages_max > 0),
  usages         integer not null default 0,
  actif          boolean not null default true,
  constraint pourcentage_valide check (type <> 'pourcent' or valeur <= 90)
);

-- ----------------------------------------------------------------------------- clients et commandes
-- Un client peut commander sans compte (téléphone) ; compte_id le relie à un compte s'il en a un.
create table clients (
  id        uuid primary key default gen_random_uuid(),
  compte_id uuid unique,                               -- auth.users.id (Supabase) ou identifiant de connexion
  nom       text not null,
  telephone text not null,
  email     text,
  cree_le   timestamptz not null default now()
);
create index clients_telephone on clients (telephone);

create sequence commandes_numero;
create table commandes (
  id           uuid primary key default gen_random_uuid(),
  -- Même format que le site : TIS-AAMMJJ-XXXXXX (6 caractères : impossible de deviner la commande d'une autre)
  reference    text not null unique default (
                 'TIS-' || to_char(now(), 'YYMMDD') || '-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6))),
  client_id    uuid not null references clients (id),
  statut       statut_commande not null default 'nouvelle',
  zone_id      smallint references zones_livraison (id),
  adresse      text not null default '',
  note         text not null default '',
  sous_total   integer not null check (sous_total >= 0),
  remise       integer not null default 0 check (remise >= 0),
  code_promo   text references codes_promo (code),
  frais_livraison integer not null default 0 check (frais_livraison >= 0),
  total        integer generated always as (sous_total - remise + frais_livraison) stored,
  canal        text not null default 'whatsapp',
  -- Livraison (suivi par étapes)
  jeton_suivi  text not null unique default replace(gen_random_uuid()::text, '-', ''), -- lien de suivi sans compte
  creneau      text not null default '',                 -- « jeudi 14 h – 16 h »
  livreur_nom  text not null default '',
  livreur_tel  text not null default '',
  retrait      boolean not null default false,           -- retrait en boutique ou point relais
  remise_points integer not null default 0 check (remise_points >= 0), -- part de « remise » payée en points fidélité
  cree_le      timestamptz not null default now(),
  modifie_le   timestamptz not null default now(),
  constraint remise_plafonnee check (remise <= sous_total)
);
create index commandes_statut on commandes (statut, cree_le desc);
create index commandes_client on commandes (client_id, cree_le desc);
create trigger commandes_maj before update on commandes for each row execute function maj_horodatage();

create table lignes_commande (
  commande_id   uuid not null references commandes (id) on delete cascade,
  produit_id    uuid not null references produits (id),
  taille        text not null default 'unique',
  quantite      integer not null check (quantite between 1 and 20),
  prix_unitaire integer not null check (prix_unitaire > 0),  -- prix figé au moment de la commande
  nom           text not null,                               -- nom figé (l'article peut changer ensuite)
  primary key (commande_id, produit_id, taille)
);

-- Historique des statuts (qui a confirmé, expédié… et quand)
create table historique_commandes (
  id          bigserial primary key,
  commande_id uuid not null references commandes (id) on delete cascade,
  de          statut_commande,
  vers        statut_commande not null,
  par         uuid,
  le          timestamptz not null default now()
);

-- ----------------------------------------------------------------------------- avis, favoris, mesures
create table avis (
  id         uuid primary key default gen_random_uuid(),
  produit_id uuid not null references produits (id) on delete cascade,
  client_id  uuid references clients (id) on delete set null,
  auteur     text not null,
  note       smallint not null check (note between 1 and 5),
  texte      text not null default '' check (length(texte) <= 1000),
  taille_portee text,
  ressenti   text check (ressenti in ('petit', 'juste', 'grand')), -- « taille plutôt petite / juste / grande »
  verifie    boolean not null default false,             -- l'auteur a commandé l'article (« Commandé sur Tissoir »)
  visible    boolean not null default false,             -- modération : publié par un admin
  motif_refus text,                                      -- rempli quand la boutique refuse l'avis
  modere_le  timestamptz,
  cree_le    timestamptz not null default now()
);
create index avis_produit on avis (produit_id) where visible;
create unique index avis_un_par_client on avis (produit_id, client_id) where client_id is not null;

create table favoris (
  compte_id  uuid not null,
  produit_id uuid not null references produits (id) on delete cascade,
  cree_le    timestamptz not null default now(),
  primary key (compte_id, produit_id)
);

create table mesures (
  compte_id  uuid primary key,
  taille_cm  smallint check (taille_cm between 120 and 230),
  poids_kg   smallint check (poids_kg between 30 and 250),
  poitrine   smallint check (poitrine between 50 and 180),
  tour_taille smallint check (tour_taille between 40 and 180),
  hanches    smallint check (hanches between 50 and 190),
  modifie_le timestamptz not null default now()
);

-- ----------------------------------------------------------------------------- administrateurs
create table admins (
  compte_id uuid primary key,
  nom       text not null,
  role      text not null default 'gerant' check (role in ('gerant', 'vendeur')),
  cree_le   timestamptz not null default now()
);
