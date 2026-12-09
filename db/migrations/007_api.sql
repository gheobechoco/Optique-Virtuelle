-- =============================================================================
-- API du site : rôle de connexion de PostgREST et connexion des administrateurs.
-- Le navigateur ne parle jamais à PostgreSQL directement : il passe par PostgREST, qui se connecte avec le
-- rôle « authenticator » puis prend le rôle « anon » (visiteur) ou « authenticated » (jeton valide).
-- Sur Supabase, la connexion passe par Supabase Auth : ce fichier sert à un serveur PostgreSQL + PostgREST.
-- =============================================================================
set search_path = boutique, public;

-- Sur Supabase, pgcrypto est déjà installée dans le schéma « extensions » (gardé dans les search_path ci-dessous).
create extension if not exists pgcrypto with schema public;

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'authenticator') then
    create role authenticator login noinherit;   -- mot de passe posé par « npm run db:install »
  end if;
end $$;
grant anon, authenticated to authenticator;

-- ----------------------------------------------------------------------------- schéma privé (jamais exposé par l'API)
create schema if not exists prive;
revoke all on schema prive from public;

create table if not exists prive.reglages (cle text primary key, valeur text not null);   -- jwt_secret

create table if not exists prive.comptes_admin (
  compte_id    uuid primary key references boutique.admins (compte_id) on delete cascade,
  identifiant  text not null unique check (identifiant = lower(identifiant) and length(identifiant) >= 3),
  mot_de_passe text not null,                          -- empreinte bcrypt, jamais le mot de passe
  cree_le      timestamptz not null default now()
);

create table if not exists prive.tentatives (
  identifiant text not null,
  reussie     boolean not null,
  le          timestamptz not null default now()
);
create index if not exists tentatives_recentes on prive.tentatives (identifiant, le desc);

-- ----------------------------------------------------------------------------- jeton JWT (HS256), signé dans la base
create or replace function prive.b64url(b bytea) returns text language sql immutable as $$
  select translate(rtrim(encode(b, 'base64'), '='), E'+/\n', '-_')
$$;

create or replace function prive.signer_jwt(p_claims jsonb) returns text
language plpgsql stable set search_path = prive, public, extensions as $$
declare
  v_secret text := (select valeur from prive.reglages where cle = 'jwt_secret');
  v_data text;
begin
  if v_secret is null or length(v_secret) < 32 then
    raise exception 'Secret JWT absent : lancez « npm run db:install »';
  end if;
  v_data := prive.b64url(convert_to('{"alg":"HS256","typ":"JWT"}', 'utf8')) || '.' || prive.b64url(convert_to(p_claims::text, 'utf8'));
  return v_data || '.' || prive.b64url(hmac(convert_to(v_data, 'utf8'), convert_to(v_secret, 'utf8'), 'sha256'));
end $$;

-- Créer ou changer un compte admin (à lancer par le propriétaire de la base : npm run db:admin)
create or replace function prive.ajouter_admin(p_identifiant text, p_nom text, p_mot_de_passe text) returns uuid
language plpgsql set search_path = prive, boutique, public, extensions as $$
declare v_id uuid;
begin
  if length(coalesce(p_mot_de_passe, '')) < 10 then raise exception 'Mot de passe trop court (10 caractères minimum)'; end if;
  select compte_id into v_id from prive.comptes_admin where identifiant = lower(trim(p_identifiant));
  if v_id is null then
    v_id := gen_random_uuid();
    insert into boutique.admins (compte_id, nom) values (v_id, p_nom);
    insert into prive.comptes_admin (compte_id, identifiant, mot_de_passe)
    values (v_id, lower(trim(p_identifiant)), crypt(p_mot_de_passe, gen_salt('bf', 10)));
  else
    update prive.comptes_admin set mot_de_passe = crypt(p_mot_de_passe, gen_salt('bf', 10)) where compte_id = v_id;
    update boutique.admins set nom = p_nom where compte_id = v_id;
  end if;
  return v_id;
end $$;

-- ----------------------------------------------------------------------------- connexion (appelée par le site)
-- Renvoie {jeton, nom, expire} ou {erreur}. Pas d'exception sur un mauvais mot de passe : la tentative doit
-- rester enregistrée (une exception annulerait la transaction). 5 échecs en 15 minutes bloquent l'identifiant.
create or replace function connexion_admin(identifiant text, mot_de_passe text) returns jsonb
language plpgsql volatile security definer set search_path = prive, boutique, public, extensions as $$
declare
  v_ident text := lower(trim(coalesce(identifiant, '')));
  c prive.comptes_admin;
  v_nom text;
  v_exp bigint := extract(epoch from now() + interval '12 hours')::bigint;
begin
  if (select count(*) from prive.tentatives t
       where t.identifiant = v_ident and not t.reussie and t.le > now() - interval '15 minutes') >= 5 then
    return jsonb_build_object('erreur', 'Trop d''essais. Réessayez dans 15 minutes.');
  end if;
  select * into c from prive.comptes_admin a where a.identifiant = v_ident;
  if not found or c.mot_de_passe <> crypt(coalesce(mot_de_passe, ''), c.mot_de_passe) then
    insert into prive.tentatives (identifiant, reussie) values (v_ident, false);
    return jsonb_build_object('erreur', 'Identifiant ou mot de passe incorrect.');
  end if;
  insert into prive.tentatives (identifiant, reussie) values (v_ident, true);
  select nom into v_nom from boutique.admins where compte_id = c.compte_id;
  return jsonb_build_object('nom', v_nom, 'expire', v_exp,
    'jeton', prive.signer_jwt(jsonb_build_object('role', 'authenticated', 'sub', c.compte_id,
                                                  'iat', extract(epoch from now())::bigint, 'exp', v_exp)));
end $$;

revoke all on function connexion_admin(text, text) from public;
grant execute on function connexion_admin(text, text) to anon, authenticated;
revoke all on all functions in schema prive from public;
