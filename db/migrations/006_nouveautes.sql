-- =============================================================================
-- Nouveautés de décembre 2026 : points fidélité, avis vérifiés et modérés,
-- suivi de livraison par étapes (lien sans compte), bonus carnet de mesures.
-- Les colonnes correspondantes sont dans 001_schema.sql (avis, commandes, produits.enfant).
-- =============================================================================
set search_path = boutique, public;

-- ----------------------------------------------------------------------------- fidélité : réglages
-- Paramètre « fidelite » (même forme que boutique.json) ; valeurs par défaut si absent.
create or replace function reglages_fidelite() returns jsonb
language sql stable security definer set search_path = boutique, public as $$
  select '{"actif": true, "fcfaParPoint": 1000, "valeurPoint": 20, "minimum": 50, "plafond": 50,
           "delaiJours": 7, "bonusAvis": 5, "bonusCarnet": 5}'::jsonb
         || coalesce((select valeur from parametres where cle = 'fidelite'), '{}'::jsonb)
$$;

-- ----------------------------------------------------------------------------- fidélité : mouvements
-- Un registre : chaque gain (+) ou usage (−) est une ligne. Le solde se calcule, il n'est jamais stocké.
create table points (
  id            bigserial primary key,
  client_id     uuid not null references clients (id) on delete cascade,
  points        integer not null check (points <> 0),
  motif         text not null check (motif in ('commande', 'avis', 'carnet', 'utilisation', 'annulation', 'ajustement')),
  commande_id   uuid references commandes (id) on delete set null,
  avis_id       uuid references avis (id) on delete set null,
  note          text not null default '',
  disponible_le timestamptz not null default now(),       -- gain d'une commande : après le délai de retour
  cree_le       timestamptz not null default now()
);
create index points_client on points (client_id, disponible_le);
create unique index points_une_fois_commande on points (commande_id, motif) where motif in ('commande', 'utilisation');
create unique index points_une_fois_avis on points (avis_id) where motif = 'avis';
create unique index points_une_fois_carnet on points (client_id) where motif = 'carnet';

create or replace function solde_points(p_client uuid, out disponibles integer, out en_attente integer)
language sql stable security definer set search_path = boutique, public as $$
  select greatest(coalesce(sum(points) filter (where disponible_le <= now()), 0), 0)::integer,
         coalesce(sum(points) filter (where disponible_le > now()), 0)::integer
    from points where client_id = p_client
$$;

-- Points utilisables sur un montant : le plus possible sans dépasser le plafond (% du montant) ni le solde
create or replace function utiliser_points(p_client uuid, p_commande uuid, p_demandes integer, p_montant integer)
returns jsonb
language plpgsql volatile security definer set search_path = boutique, public as $$
declare
  r jsonb := reglages_fidelite();
  v_solde integer;
  v_max integer;
  v_pts integer;
begin
  if not (r ->> 'actif')::boolean then raise exception 'Programme de fidélité désactivé' using errcode = '22023'; end if;
  perform 1 from clients where id = p_client for update;                  -- deux commandes en même temps : pas de double usage
  select disponibles into v_solde from solde_points(p_client);
  if p_demandes > v_solde then
    raise exception 'Solde insuffisant : % point(s) disponible(s)', v_solde using errcode = 'P0001';
  end if;
  v_max := floor(greatest(p_montant, 0) * (r ->> 'plafond')::numeric / 100 / (r ->> 'valeurPoint')::numeric);
  v_pts := least(p_demandes, v_max);
  if v_pts < (r ->> 'minimum')::integer then
    raise exception 'Les points s''utilisent par % au minimum', r ->> 'minimum' using errcode = '22023';
  end if;
  insert into points (client_id, points, motif, commande_id) values (p_client, -v_pts, 'utilisation', p_commande);
  return jsonb_build_object('utilises', v_pts, 'remise', v_pts * (r ->> 'valeurPoint')::integer);
end $$;

-- Gain d'une commande : 1 point par tranche de « fcfaParPoint » payés (hors livraison), disponibles après « delaiJours »
create or replace function crediter_commande(c commandes) returns integer
language plpgsql volatile security definer set search_path = boutique, public as $$
declare
  r jsonb := reglages_fidelite();
  v_pts integer;
begin
  if not (r ->> 'actif')::boolean then return 0; end if;
  v_pts := floor(greatest(c.sous_total - c.remise, 0) / (r ->> 'fcfaParPoint')::numeric);
  if v_pts <= 0 then return 0; end if;
  insert into points (client_id, points, motif, commande_id, disponible_le)
  values (c.client_id, v_pts, 'commande', c.id, now() + make_interval(days => (r ->> 'delaiJours')::integer));
  return v_pts;
end $$;

-- Annulation : les points utilisés sont rendus tout de suite ; les points gagnés sont retirés
-- (à la même date de disponibilité, pour qu'ils quittent aussi la ligne « en attente »).
create or replace function annuler_points(p_commande uuid) returns void
language plpgsql volatile security definer set search_path = boutique, public as $$
declare g points; u points;
begin
  if exists (select 1 from points where commande_id = p_commande and motif = 'annulation') then return; end if;
  select * into g from points where commande_id = p_commande and motif = 'commande';
  select * into u from points where commande_id = p_commande and motif = 'utilisation';
  if g.id is not null then
    insert into points (client_id, points, motif, commande_id, disponible_le, note)
    values (g.client_id, -g.points, 'annulation', p_commande, g.disponible_le, 'points gagnés retirés');
  end if;
  if u.id is not null then
    insert into points (client_id, points, motif, commande_id, note)
    values (u.client_id, -u.points, 'annulation', p_commande, 'points utilisés rendus');
  end if;
end $$;

-- Pour la cliente connectée : solde et derniers mouvements
create or replace function mes_points() returns jsonb
language plpgsql stable security definer set search_path = boutique, public as $$
declare v_client uuid; s record;
begin
  select id into v_client from clients where compte_id = utilisateur_courant();
  if v_client is null then return jsonb_build_object('disponibles', 0, 'en_attente', 0, 'mouvements', '[]'::jsonb); end if;
  select * into s from solde_points(v_client);
  return jsonb_build_object('disponibles', s.disponibles, 'en_attente', s.en_attente,
    'mouvements', coalesce((select jsonb_agg(jsonb_build_object('points', m.points, 'motif', m.motif,
        'reference', c.reference, 'disponible_le', m.disponible_le, 'le', m.cree_le) order by m.cree_le desc)
      from (select * from points where client_id = v_client order by cree_le desc limit 50) m
      left join commandes c on c.id = m.commande_id), '[]'::jsonb));
end $$;

-- Bonus carnet de mesures complet (une seule fois par cliente)
create or replace function bonus_carnet() returns trigger
language plpgsql security definer set search_path = boutique, public as $$
declare v_client uuid; r jsonb := reglages_fidelite();
begin
  if new.taille_cm is null or new.poitrine is null or new.tour_taille is null or new.hanches is null then return new; end if;
  select id into v_client from clients where compte_id = new.compte_id;
  if v_client is not null and (r ->> 'actif')::boolean and (r ->> 'bonusCarnet')::integer > 0 then
    insert into points (client_id, points, motif) values (v_client, (r ->> 'bonusCarnet')::integer, 'carnet')
    on conflict do nothing;
  end if;
  return new;
end $$;
create trigger mesures_bonus after insert or update on mesures for each row execute function bonus_carnet();

-- ----------------------------------------------------------------------------- avis
-- Déposé par une cliente connectée qui a commandé l'article (commande non annulée) ; invisible jusqu'à modération.
-- Entrée : {"cle": "female/robe-ankara-fuchsia", "note": 4, "ressenti": "juste", "texte": "...", "auteur": "Awa"}
create or replace function donner_avis(p jsonb) returns avis
language plpgsql volatile security definer set search_path = boutique, public as $$
declare v_client clients; v_prod produits; v_taille text; a avis;
begin
  select * into v_client from clients where compte_id = utilisateur_courant();
  if not found then raise exception 'Connectez-vous pour donner votre avis' using errcode = '42501'; end if;
  select * into v_prod from produits where cle = p ->> 'cle';
  if not found then raise exception 'Article introuvable' using errcode = 'P0002'; end if;
  select l.taille into v_taille from lignes_commande l join commandes c on c.id = l.commande_id
   where c.client_id = v_client.id and l.produit_id = v_prod.id and c.statut <> 'annulee'
   order by c.cree_le desc limit 1;
  if v_taille is null then
    raise exception 'Les avis sont réservés aux personnes qui ont commandé cet article.' using errcode = '42501';
  end if;
  insert into avis (produit_id, client_id, auteur, note, texte, taille_portee, ressenti, verifie)
  values (v_prod.id, v_client.id, coalesce(nullif(trim(p ->> 'auteur'), ''), 'Cliente'), (p ->> 'note')::smallint,
          left(coalesce(p ->> 'texte', ''), 1000), v_taille, nullif(p ->> 'ressenti', ''), true)
  on conflict (produit_id, client_id) where client_id is not null do update
    set note = excluded.note, texte = excluded.texte, ressenti = excluded.ressenti, auteur = excluded.auteur,
        visible = false, motif_refus = null, modere_le = null, cree_le = now()
  returning * into a;
  return a;
end $$;

-- Modération (admin) : publier, ou refuser avec un motif. Publier un avis vérifié rapporte le bonus avis.
create or replace function moderer_avis(p_avis uuid, p_publier boolean, p_motif text default null) returns avis
language plpgsql volatile security definer set search_path = boutique, public as $$
declare a avis; r jsonb := reglages_fidelite();
begin
  if not est_admin() then raise exception 'Réservé aux administrateurs' using errcode = '42501'; end if;
  if not p_publier and coalesce(trim(p_motif), '') = '' then
    raise exception 'Indiquez le motif du refus' using errcode = '22023';
  end if;
  update avis set visible = p_publier, motif_refus = case when p_publier then null else trim(p_motif) end, modere_le = now()
   where id = p_avis returning * into a;
  if not found then raise exception 'Avis introuvable' using errcode = 'P0002'; end if;
  if p_publier and a.verifie and a.client_id is not null and (r ->> 'actif')::boolean and (r ->> 'bonusAvis')::integer > 0 then
    insert into points (client_id, points, motif, avis_id) values (a.client_id, (r ->> 'bonusAvis')::integer, 'avis', a.id)
    on conflict do nothing;
  end if;
  return a;
end $$;

-- Note moyenne et ressenti de taille le plus fréquent (fiche article)
create or replace view notes_produits with (security_invoker = true) as
  select produit_id, round(avg(note), 1) as note_moyenne, count(*) as nombre_avis,
         mode() within group (order by ressenti) filter (where ressenti is not null) as ressenti
    from avis where visible group by produit_id;

-- ----------------------------------------------------------------------------- livraison
-- Admin : créneau, livreur, retrait. L'étape se change avec changer_statut().
create or replace function maj_livraison(p_commande uuid, p jsonb) returns commandes
language plpgsql volatile security definer set search_path = boutique, public as $$
declare c commandes;
begin
  if not est_admin() then raise exception 'Réservé aux administrateurs' using errcode = '42501'; end if;
  update commandes set
    creneau     = coalesce(left(p ->> 'creneau', 80), creneau),
    livreur_nom = coalesce(left(p ->> 'livreur_nom', 80), livreur_nom),
    livreur_tel = coalesce(left(p ->> 'livreur_tel', 30), livreur_tel),
    retrait     = coalesce((p ->> 'retrait')::boolean, retrait),
    adresse     = coalesce(p ->> 'adresse', adresse)
   where id = p_commande returning * into c;
  if not found then raise exception 'Commande introuvable' using errcode = 'P0002'; end if;
  return c;
end $$;

-- Page de suivi ouverte par la cliente avec son lien secret (sans compte). Ni prix ni téléphone de la cliente.
create or replace function suivi_livraison(p_jeton text) returns jsonb
language sql stable security definer set search_path = boutique, public as $$
  select jsonb_build_object(
    'reference', c.reference, 'statut', c.statut, 'retrait', c.retrait, 'creneau', c.creneau,
    'livreur', case when c.livreur_nom <> '' then jsonb_build_object('nom', c.livreur_nom, 'tel', c.livreur_tel) end,
    'client', split_part(k.nom, ' ', 1),
    'etapes', (select jsonb_object_agg(h.vers, h.le) from (select distinct on (vers) vers, le from historique_commandes
                where commande_id = c.id order by vers, le desc) h),
    'articles', (select jsonb_agg(jsonb_build_object('nom', l.nom, 'taille', l.taille, 'quantite', l.quantite))
                   from lignes_commande l where l.commande_id = c.id),
    'maj', c.modifie_le)
  from commandes c join clients k on k.id = c.client_id
  where c.jeton_suivi = p_jeton and length(p_jeton) >= 24
$$;

-- ----------------------------------------------------------------------------- droits
alter table points enable row level security;
grant select on points to authenticated;
create policy les_miens on points for select to authenticated
  using (est_admin() or client_id in (select id from clients where compte_id = utilisateur_courant()));
grant insert on points to authenticated;   -- ajustements manuels par l'admin
create policy ajustement on points for insert to authenticated with check (est_admin() and motif = 'ajustement');
grant usage on sequence points_id_seq to authenticated;

-- Les avis passent par donner_avis() (vérification de la commande) : plus d'insertion directe par les clientes
drop policy if exists deposer on avis;
grant update (creneau, livreur_nom, livreur_tel, retrait) on commandes to authenticated;
grant select on notes_produits to anon, authenticated;

revoke all on function reglages_fidelite(), solde_points(uuid), utiliser_points(uuid, uuid, integer, integer),
  crediter_commande(commandes), annuler_points(uuid) from public;
grant execute on function suivi_livraison(text) to anon, authenticated;
grant execute on function mes_points(), donner_avis(jsonb), moderer_avis(uuid, boolean, text),
  maj_livraison(uuid, jsonb) to authenticated;
