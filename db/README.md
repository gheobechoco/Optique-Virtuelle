# Base de données PostgreSQL de Tissoir

PostgreSQL 15 ou plus récent. Schéma `boutique` : catalogue, **stock par taille**, looks, zones de livraison,
codes promo, clients, **commandes** (avec historique des statuts et suivi de livraison), avis vérifiés et modérés,
**points fidélité**, favoris, mesures, administrateurs, ateliers et sur-mesure.

| Fichier | Contenu |
|---|---|
| `migrations/001_schema.sql` | Types, tables, contraintes, index |
| `migrations/002_fonctions.sql` | Logique métier en PL/pgSQL : `passer_commande(jsonb)` (prix, stock, code promo et livraison calculés par le serveur), `verifier_code_promo`, `changer_statut` (suivi et annulation avec restitution du stock), rupture automatique |
| `migrations/003_securite.sql` | Row Level Security : vitrine publique, commandes visibles par leur client et les admins seulement, codes promo cachés |
| `migrations/004_vues.sql` | Tableau de bord : ventes par jour, meilleures ventes, stock faible, notes moyennes |
| `migrations/005_ateliers.sql` | **Ateliers et sur-mesure** : inscription (identité, emplacement, horaires, spécialités, services, capacité, équipe avec rôles), **déménagement** à date d'effet avec historique et contrôle anti-fraude, fermetures temporaires ou définitives, recherche des **ateliers proches** (distance en SQL ; atelier à domicile affiché à ~1 km près), carnet de mesures complet, **commande sur-mesure** (bon validé par le client avant la coupe, acompte avant la coupe, photo du tissu confié, étapes dans l'ordre, lien de suivi secret sans compte, cadeau sans prix), capacité → date disponible, **commandes de groupe** (un lien par participant), tenues non retirées |
| `migrations/006_nouveautes.sql` | **Points fidélité** (registre des gains et usages, solde disponible / en attente, plafond et minimum vérifiés par le serveur, points rendus à l'annulation, bonus avis et carnet), **avis** réservés aux acheteuses (`donner_avis`) et modérés (`moderer_avis`, motif de refus obligatoire), **suivi de livraison** (créneau, livreur, retrait ; page de suivi par lien secret sans prix ni téléphone : `suivi_livraison`) |
| `seed.sql` | Catalogue actuel du site (généré : `node scripts/db-seed.mjs [stock par taille]`) |
| `tests.sql` | 70 tests (sécurité, commande, stock, promo, statuts, ateliers, déménagement, sur-mesure, groupes, points, livraison, avis, carnet, tailles enfants) ; tout est annulé à la fin |
| `docker-compose.yml` | PostgreSQL 16 local (Docker Desktop) |

## Installer en local

1. Lancer PostgreSQL, au choix :
   - avec **Docker Desktop** : `docker compose -f db/docker-compose.yml up -d` (base `tissoir`, mot de passe local `tissoir`) ;
   - ou avec PostgreSQL installé sur l'ordinateur (version 15 ou plus) : créer une base `tissoir`, puis indiquer
     son adresse dans `DATABASE_URL` (ex. `postgres://postgres:motdepasse@localhost:5432/tissoir`).
2. Installer le schéma et le catalogue, puis lancer les tests :

```bash
npm run db:install
npm run db:test
```

`db:install` repart de zéro : il supprime seulement le schéma `boutique`, puis charge les migrations dans l'ordre et
`seed.sql`. Après un changement du catalogue du site (`src/data/boutique.json`, garde-robe), régénérer `seed.sql`
avec `npm run db:seed`.

## Installer sur un serveur

Les mêmes fichiers, dans l'ordre, sur la base du serveur :

```bash
for f in db/migrations/*.sql db/seed.sql; do psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$f"; done
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/tests.sql
```

Premier administrateur (identifiant du compte de connexion) :
`insert into boutique.admins (compte_id, nom) values ('<uuid du compte>', 'Gérante');`

## Pourquoi une couche entre le site et PostgreSQL

Un navigateur ne se connecte jamais directement à PostgreSQL (le mot de passe serait public). Les règles d'accès
s'appuient sur les rôles `anon` / `authenticated` et sur l'identifiant du jeton de connexion (`request.jwt.claims`),
c'est-à-dire le fonctionnement standard de **PostgREST**, l'API REST générée automatiquement à partir du schéma.

| Hébergement | PostgreSQL | API pour le site | Connexion des comptes | Gratuit |
|---|---|---|---|---|
| **Supabase** (recommandé) | PostgreSQL 17 géré | PostgREST inclus (exposer le schéma `boutique`) | Incluse | Oui (2 projets actifs, pause après 7 jours sans visite) |
| Neon | PostgreSQL serverless | Data API (PostgREST) à activer | Neon Auth ou externe | Oui |
| Serveur personnel / VPS | Installé soi-même | PostgREST à installer | À ajouter | Coût du serveur |

Sur Supabase : *Settings › API › Exposed schemas* → ajouter `boutique`.
