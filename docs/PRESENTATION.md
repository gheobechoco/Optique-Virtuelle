# Optique Virtuelle — Présentation du projet et enjeux

Version du 6 décembre 2026. Document de référence pour comprendre le projet, son modèle économique et ses risques.

## Le projet en bref

Optique Virtuelle est une application web qui permet d'**essayer des vêtements depuis chez soi** avant de les acheter, puis de commander en un message WhatsApp. Elle s'adresse d'abord à la mode africaine (wax, bogolan, kente, adire) et fonctionne sur un simple téléphone, sans rien installer.

Le projet a deux étages :

1. **Une boutique pilote** : une vitrine complète (29 articles de la collection Racines, cabine d'essayage, panier, commande WhatsApp) qui sert de démonstration et de terrain de test.
2. **Une plateforme pour les boutiques** : chaque boutique physique met sa collection en ligne sur Optique Virtuelle, et ses clientes l'essaient depuis chez elles. La boutique paie un abonnement mensuel.

**Exemple en une phrase.** Awa tient une boutique de wax au marché. Elle photographie ses robes avec son téléphone, elles apparaissent sur son lien `…/b/chez-awa`, et Fatou, chez elle, voit la robe portée sur sa propre photo avant de commander sur WhatsApp.

**Les trois chiffres à retenir**

- Un essayage réaliste par intelligence artificielle coûte environ **43 FCFA** par image.
- La formule de démarrage technique coûte environ **5 000 FCFA par mois**.
- **3 à 4 boutiques abonnées** couvrent les frais techniques ; environ 25 à 30 paient un salaire de commercial (estimation).

## Le problème

Aujourd'hui, acheter un vêtement à distance est un pari : la cliente voit une photo, mais ne sait pas si le vêtement lui ira.

**Comment vendent les boutiques.** La plupart passent par les statuts et le catalogue WhatsApp, Instagram, Facebook ou TikTok. Le paiement se fait en Mobile Money ou à la livraison. Très peu ont un site, car c'est cher, compliqué et sans intérêt évident pour elles.

**Exemple côté cliente.** Fatou voit une robe wax à 35 000 FCFA sur un statut WhatsApp. Elle se demande si la coupe ira à sa morphologie et quelle taille prendre. Elle a trois choix, tous mauvais :

- se déplacer jusqu'à la boutique pour essayer (temps, transport) ;
- commander au hasard et risquer de renvoyer le colis ;
- ne rien acheter.

**Exemple côté boutique.** Awa reçoit dix messages « c'est quelle taille ? », « ça donne quoi porté ? » pour chaque nouveauté. Une partie des colis est refusée à la livraison parce que la cliente est déçue. Chaque refus lui coûte le transport aller-retour.

**Le cas du sur-mesure.** Beaucoup achètent un pagne puis le confient à un tailleur. Si le modèle choisi ne leur va pas, le tissu est déjà coupé : l'erreur coûte le tissu et la façon.

Le besoin est donc simple : **voir le vêtement sur soi, connaître sa taille, et commander sans se déplacer.**

## La solution : ce que fait l'application

L'application réunit dans un seul lien tout ce qu'il faut pour choisir, essayer et commander. Elle s'ouvre dans le navigateur du téléphone et peut s'installer sur l'écran d'accueil comme une application.

| Partie du site | À quoi elle sert | Exemple |
| --- | --- | --- |
| Collection | Parcourir les articles, filtrer, chercher, mettre en favori | Fatou filtre « robes, wax, moins de 40 000 FCFA » |
| Fiche article | Photos, matière, prix, tailles, guide des tailles, suggestions | Elle voit la robe portée par Amara, la mannequin |
| Cabine | Essayer sur une mannequin 3D ou sur une photo réaliste | Elle fait tourner la mannequin pour voir le dos |
| Miroir AR | Se voir habillée en direct devant sa caméra | Elle bouge devant son téléphone, la robe suit |
| Essayage IA | Se voir sur sa propre photo, portant le vrai vêtement | Une photo d'elle, robe portée, en quelques secondes |
| Trouver ma taille | Taille conseillée d'après ses mesures | « Prends M ; hanches à l'aise, taille ajustée » |
| Styliste | Tenue conseillée selon l'occasion et la météo | « Mariage samedi, 32 °C : lin ou coton léger » |
| Défilé | Looks complets présentés sur mannequins | Un ensemble wax + sandales + sac |
| Panier et commande | Choisir tailles, code promo, zone de livraison, envoyer sur WhatsApp | Message prêt avec référence OV-261206-0042 |
| Espace admin | Ajouter, modifier, supprimer articles et looks, suivre les commandes | Awa ajoute une robe depuis son téléphone |

**Le parcours de Fatou, de bout en bout**

1. Elle ouvre le lien de la boutique reçu sur WhatsApp.
2. Elle ajoute quatre robes à « Ma cabine ».
3. Elle les compare sur sa photo, puis garde deux finalistes.
4. L'IA lui montre ces deux robes portées, de façon réaliste.
5. Elle entre ses mesures : l'application lui conseille la taille M.
6. Elle ajoute au panier, choisit « Centre-ville, 1 500 FCFA » et envoie la commande sur WhatsApp.
7. Awa confirme, expédie, et Fatou reçoit la notification « commande expédiée ».

## Comment marche l'essayage

L'essayage combine plusieurs techniques : la plupart sont gratuites car elles tournent sur le téléphone de la cliente ; seule l'IA réaliste a un coût par image.

| Technique | Ce que voit la cliente | Coût pour nous | Limite |
| --- | --- | --- | --- |
| Mannequin 3D (Cabine) | Une mannequin en 3D qui porte l'article, qu'on fait tourner | 0 FCFA | Rendu « jeu vidéo », pas une photo |
| Miroir AR | Elle-même en direct devant la caméra, le vêtement suit ses mouvements | 0 FCFA | Moins réaliste qu'une photo |
| Photos portées | L'article porté par Amara ou Kofi, nos mannequins photo | ≈ 43 FCFA une seule fois par article | Pas sur son propre corps |
| Aperçu rapide | Le vêtement posé sur sa photo, en quelques secondes | 0 FCFA | Un montage : pas de plis ni de tombé naturel |
| Essayage IA | Une vraie photo d'elle portant le vêtement | ≈ 43 FCFA par image | Quelques secondes d'attente, pas de vidéo |

**Temps réel ou photo ?** Le temps réel, c'est le miroir AR. L'IA produit une photo en quelques secondes ; une IA qui habille en vidéo coûterait beaucoup plus cher et n'est pas prévue.

### La cabine en 3 étapes

Une cliente qui aime beaucoup d'articles ne doit pas vider le budget d'IA. On reproduit donc la cabine d'un magasin : on prend beaucoup de pièces, on n'essaie vraiment que les finalistes.

| Étape | Ce qu'elle fait | Coût |
| --- | --- | --- |
| 1. Repérer | Jusqu'à 20 pièces dans « Ma cabine » ; 3D, miroir AR, photos portées | Gratuit, illimité |
| 2. Comparer | Aperçu rapide sur sa photo, toutes les pièces côte à côte | Gratuit, sur le téléphone |
| 3. Rendu réaliste (IA) | Les 2 ou 3 finalistes ; 3 rendus offerts par la boutique | ≈ 43 FCFA par rendu |

Exemple : 12 robes repérées, 12 comparées, 3 rendus IA, soit ≈ 130 FCFA au lieu de ≈ 520 FCFA.

Si elle veut plus de rendus réalistes : +5 offerts dès qu'elle commande, ou un Pass Cliente déduit de sa prochaine commande (voir le modèle économique).

### Essayer à ses mesures de tailleur

La cliente entre les mesures prises par son tailleur (poitrine, taille, bassin, épaules, longueurs, hauteur). L'application les utilise à trois niveaux.

1. **Fiche de mesures et conseil zone par zone.** Exemple : « Taille M ; poitrine à l'aise ; taille ajustée de 2 cm ; hanches serrées, prends L ». La fiche peut être envoyée au tailleur par WhatsApp, ou jointe à une commande « sur mesure ».
2. **Mannequin 3D à ses mesures.** La mannequin prend ses proportions et la robe suit. Une carte de couleurs montre où ça serre (rouge) et où c'est ample (bleu). Cela montre la silhouette, pas le tombé exact du tissu.
3. **Photo réaliste.** L'IA part d'une photo, pas des mesures : pour un rendu fidèle à son corps, la cliente se prend en photo en pied.

## Le modèle économique

Optique Virtuelle gagne de l'argent en vendant **l'outil** aux boutiques par abonnement mensuel, pas en prenant une commission sur leurs ventes. Le client paie la boutique directement (WhatsApp, Mobile Money) : la plateforme ne touche pas à l'argent des ventes et n'a pas à gérer les litiges de livraison.

### Pourquoi un abonnement plutôt qu'une place de marché

Une place de marché (tout le monde dans une seule appli, commission sur les ventes) demande d'avoir **à la fois** beaucoup de boutiques et beaucoup de clientes dès le départ. Avec un abonnement, chaque boutique amène ses propres clientes en partageant son lien. Quand 30 boutiques ou plus seront inscrites, on ajoutera un annuaire commun (« boutiques près de chez toi »).

### Les formules boutiques

Les prix sont des propositions de départ, à ajuster après les boutiques pilotes.

| | Découverte | Essentiel | Pro |
| --- | --- | --- | --- |
| Prix par mois | 0 FCFA | 7 500 FCFA | 20 000 FCFA |
| Articles en ligne | 15 | 150 | Illimités |
| Mannequin 3D, miroir AR, conseil de taille | Oui | Oui | Oui |
| Essais IA par mois (réserve de la boutique) | 0 | 50 | 250 |
| Photos portées par nos mannequins | Non | Oui | Oui |
| Adresse du site | …/b/chez-awa | …/b/chez-awa | Son propre nom (chezawa.com) |
| Commande sur mesure | Non | Non | Oui |
| Comptes de gestion | 1 | 1 | Plusieurs (gérante + vendeuses) |
| Statistiques | De base | Oui | Détaillées |
| Marge minimum (tous les essais utilisés) | 0 | ≈ 5 100 FCFA | ≈ 8 650 FCFA |

En plus : **recharge** de 100 essais IA pour 6 000 FCFA, et **mise en ligne par nous** (photos, détourage, patron 3D) pour environ 500 à 1 000 FCFA par article (estimation).

### Les essais IA : une réserve par boutique, pas par personne

Les essais IA d'une formule forment une **réserve commune** à toutes les clientes de la boutique pour le mois.

**Exemple.** Chez Awa, en formule Pro, la réserve est de 250 essais. Fatou en utilise 3 : il en reste 247. Koffi en utilise 2 : il en reste 245. Le 1er du mois suivant, la réserve repart à 250.

Trois règles protègent cette réserve :

- **3 rendus offerts par cliente** et **5 par jour au maximum**, réglables par la boutique, pour qu'une seule curieuse ne vide pas tout ;
- une **alerte à 20 essais restants**, avec recharge possible ;
- **réserve vide** : seule l'IA se met en pause ; la 3D, le miroir AR, les photos portées et les commandes continuent.

En moyenne, une cliente fait 2 à 4 essais IA : 250 essais servent donc environ **60 à 120 clientes** par mois.

### Les Pass pour les clientes qui essaient beaucoup

Une cliente peut aussi acheter ses propres essais, **remboursés en bon d'achat** si elle commande ensuite.

| Pass | Prix | Essais | Marge minimum | Marge habituelle (moitié des essais utilisés) |
| --- | --- | --- | --- | --- |
| Pack 10 essais | 500 FCFA | 10 | ≈ 55 FCFA | ≈ 270 FCFA |
| Pass Semaine | 1 000 FCFA | 20 | ≈ 110 FCFA | ≈ 540 FCFA |
| Pass Mois | 3 000 FCFA | 60 | ≈ 330 FCFA | ≈ 1 620 FCFA |

**Exemple.** Fatou prend un Pass Semaine à 1 000 FCFA et essaie 15 robes. Elle en commande une à 35 000 FCFA : elle ne paie que 34 000 FCFA. Pour elle, l'essai était finalement gratuit ; pour la boutique, il a produit une vente.

Les Pass intéressent surtout trois publics : celle qui veut voir son modèle **avant de faire coudre son pagne**, les **familles qui choisissent une tenue commune** pour un mariage ou une dot, et les **tailleurs** qui montrent des modèles à leurs clientes.

### Quand le projet devient rentable

- **3 à 4 boutiques Essentiel** couvrent les frais techniques (≈ 20 000 FCFA par mois).
- **Environ 25 à 30 boutiques** paient un salaire de commercial (selon le salaire local, estimation).

**Scénario à 12 mois (hypothèse, pas une promesse) :** 40 boutiques Essentiel et 10 Pro.

| Ligne | Montant par mois |
| --- | --- |
| Abonnements (40 × 7 500 + 10 × 20 000) | 500 000 FCFA |
| Essais IA (moitié des réserves utilisées) | − 97 000 FCFA |
| Commissions Mobile Money (≈ 3 %) | − 15 000 FCFA |
| Frais techniques fixes | − 20 000 FCFA |
| **Reste, avant salaires** | **≈ 368 000 FCFA** |

## Les coûts en FCFA

La plupart des outils sont gratuits au démarrage ; les coûts réels viennent de l'IA (à l'usage), de la base de données (quand on passe à l'échelle) et des commissions de paiement. Conversions faites à 1 $ ≈ 570 FCFA (taux BCEAO de fin juillet 2026).

| Outil | À quoi il sert, où | Coût |
| --- | --- | --- |
| GitHub Pages | Héberger et publier le site | Gratuit |
| Nom de domaine | Avoir sa propre adresse (maboutique.com) | ≈ 6 500 à 10 000 FCFA par an |
| E-mail professionnel | contact@… pour la page Infos et les factures | 0 à ≈ 3 500 FCFA par mois |
| Statistiques Cloudflare | Nombre de visites, pages vues, pays, appareils | Gratuit |
| Base de données Supabase (PostgreSQL) | Articles, stock par taille, commandes, comptes, admin en ligne | Gratuit au début, puis ≈ 14 300 FCFA par mois (Pro) |
| Paiement Mobile Money et carte (CinetPay, PayDunya ou FedaPay) | Payer en ligne dans le panier, payer les Pass et les abonnements | ≈ 2 à 3,5 % par paiement, sans abonnement |
| Cabine 3D, miroir AR, conseil de taille | Essayer et trouver sa taille | Gratuit (calculé sur le téléphone) |
| Essayage IA FASHN | Photos réalistes, sur mannequin ou sur la cliente | ≈ 43 FCFA par image ; ≈ 7 000 FCFA une fois pour toute la collection pilote |
| Relais Cloudflare Workers | Garder la clé FASHN secrète, limiter les abus | Gratuit (≈ 2 900 FCFA par mois au-delà de 100 000 essais par jour) |
| WhatsApp Business | Recevoir les commandes et les questions | Gratuit |
| Notifications OneSignal | « Commande expédiée », promos, retour en stock | Gratuit au début, ≈ 5 100 FCFA par mois au-delà |
| Météo Open-Meteo (usage commercial) | Conseils de tenue selon la météo dans le Styliste | ≈ 16 500 FCFA par mois, optionnel |
| CLO 3D ou Marvelous Designer | Modéliser ses propres coupes en 3D | ≈ 22 200 à 28 500 FCFA par mois, optionnel |

**Les paliers de budget**

- **Démarrage, ≈ 5 000 FCFA par mois** (+ ≈ 7 000 FCFA une fois) : nom de domaine, base gratuite, IA à l'usage. Le site vend, enregistre les commandes et habille de façon réaliste.
- **Boutique sérieuse, ≈ 36 500 FCFA par mois** + commissions : base Pro, paiement en ligne, notifications.
- **Avec météo, ≈ 53 000 FCFA par mois** : conseils de tenue selon la météo réelle.
- **Premium, ≈ 81 500 FCFA par mois** : modélisation de ses propres coupes en 3D.

Les services facturés en dollars (Supabase, FASHN, Open-Meteo, CLO, OneSignal) demandent une carte Visa ou Mastercard, ou une carte prépayée ou virtuelle. Le paiement mobile se règle localement.

## Les risques et les scénarios anticipés

La difficulté principale n'est pas technique : c'est de **convaincre les boutiques et de mettre leurs articles en ligne**. Les autres risques ont chacun une parade prévue dès la conception.

### Côté cliente

| Scénario | Parade |
| --- | --- |
| Photo floue, sombre, coupée ou avec plusieurs personnes | Vérification automatique avant l'IA ; une photo refusée ne consomme pas d'essai |
| Rendu IA raté (mains déformées, motif wax mal reproduit) | Bouton « Rendu raté » : un nouvel essai gratuit, et suivi de la qualité par article |
| Connexion coupée pendant la génération | Le rendu continue sur le serveur et apparaît au retour ; jamais de double décompte |
| Photo de quelqu'un d'autre (amie, célébrité) | Case « c'est moi ou j'ai son accord », mention « Essayage virtuel » sur chaque image, signalement |
| Mineure ou photo d'enfant | IA réservée aux adultes ; vêtements d'enfants en 3D seulement |
| Pudeur, voile, refus de mettre sa photo | Mannequin à ses mesures au lieu de la photo |
| Lingerie ou maillot de bain | Pas d'IA sur ces catégories : jamais de personne dénudée |
| Comptes multiples pour les essais gratuits | Limite par numéro, par appareil et par réseau ; perte maximale ≈ 130 FCFA |
| Déçue à la réception, retour du colis | Mention « aperçu indicatif », taille conseillée, suivi des retours par article |
| Vieux téléphone ou forfait internet limité | Mode léger automatique : photos et IA, 3D à la demande |

### Côté boutique

| Scénario | Parade |
| --- | --- |
| Photos d'articles inutilisables (froissé, fond chargé) | Guide photo, contrôle automatique, service de mise en ligne payant |
| Article vendu en magasin mais encore affiché en ligne | Bouton « Vendu en boutique », réservation 24 h, rappel après 7 jours sans mise à jour |
| Fausse boutique qui encaisse sans livrer | Vérification d'identité, badge « Boutique vérifiée », signalements, suspension |
| Contrefaçon, photos volées sur Instagram | Conditions d'utilisation, retrait rapide |
| Vendeuse partie en mauvais termes | Accès retiré en un clic, journal de qui a fait quoi |
| Boutique qui ne paie plus | 15 jours de grâce, vitrine en pause, données gardées 6 mois et exportables |
| Boutique qui ne voit pas de résultat | Bilan mensuel : visites, essais, commandes et montant générés |

### Côté technique et argent

| Scénario | Parade |
| --- | --- |
| Vidéo virale : des milliers d'essais en une nuit | Plafond de dépense IA par jour pour toute la plateforme, avec alerte |
| Clé FASHN volée | Clé cachée sur le relais, jamais dans le site |
| FASHN en panne, augmente ses prix ou ferme | Aperçu rapide gratuit en attendant ; code prévu pour changer de fournisseur d'IA |
| Le dollar monte | Suivi de la marge, prix en FCFA ajustables |
| Commande WhatsApp sans réponse | Annulation automatique après 48 h, stock remis en vente |
| Paiement échoué ou payé deux fois | Confirmation par le prestataire, un seul encaissement par achat, remboursement |
| WhatsApp bloque un numéro ou change ses règles | Commande aussi possible sur le site, par e-mail ou SMS |

### Côté légal

- **Photos des clientes = données personnelles.** Accord explicite, suppression automatique après 30 jours, aucune réutilisation pour entraîner une IA, déclaration à l'autorité du pays (ARTCI en Côte d'Ivoire, CDP au Sénégal, APDP au Bénin).
- **Licence de l'IA.** L'IA gratuite utilisée pour les tests (IDM-VTON) interdit l'usage commercial : passage à FASHN obligatoire avant toute vente. Les conditions de FASHN sur la revente et la conservation des photos restent à vérifier.
- **Météo.** La version gratuite d'Open-Meteo est réservée à l'usage non commercial.
- **Entreprise.** Statut juridique, factures, conditions générales d'utilisation et de vente.

### Les 8 garde-fous indispensables avant le lancement

1. Vérifier la photo avant l'IA ; une photo refusée ne coûte rien.
2. Plafond de dépense IA par jour et clé FASHN cachée.
3. Compteurs d'essais sur le serveur, limites par cliente et par appareil.
4. IA interdite aux mineurs et aux catégories dénudées.
5. Accord photo, suppression après 30 jours, mention « Essayage virtuel ».
6. Vérification des boutiques et badge « Boutique vérifiée ».
7. Annulation automatique des commandes après 48 h, avec remise en stock.
8. Passage de l'IA de test à FASHN.

## Où en est le projet

La boutique pilote fonctionne de bout en bout sur le téléphone ; ce qui manque, c'est de la **brancher sur une base de données en ligne** et de la **publier**.

### Déjà fait

| Partie | État |
| --- | --- |
| Vitrine : collection, fiche article, recherche, filtres, favoris, partage | Terminée |
| Cabine 3D avec 6 mannequins, dont Amara et Kofi (morphologies africaines) | Terminée ; personnages toujours habillés |
| 29 articles en 3D de la collection Racines (wax, bogolan, kente, adire, batik) et 11 looks | Terminés |
| Miroir AR en temps réel, en 2D et en 3D | Terminé |
| Mode réaliste avec photos portées par Amara et Kofi | Terminé pour les hauts (IA de test) |
| Conseil de taille, mesure par la caméra | Terminé |
| Styliste (occasion et météo) | Terminé |
| Panier, tailles, codes promo, zones de livraison, commande WhatsApp, « Mes commandes » | Terminé |
| Espace admin : articles, patron 3D et tissu, looks, mannequins, sauvegarde | Terminé, mais local (voir ci-dessous) |
| Base de données PostgreSQL : catalogue, stock par taille, commandes, promos, avis | Écrite et testée (21 tests sur 21 réussis), pas encore en ligne |

### La limite actuelle de l'admin

Aujourd'hui, l'admin enregistre tout **dans le navigateur de celle qui l'utilise**. Exemple : Awa ajoute une robe depuis son téléphone ; la robe n'apparaît que sur son téléphone, jamais chez ses clientes. Le code d'accès (PIN) est aussi visible dans le code du site. La base en ligne règle ces deux points.

### Reste à faire

- [ ] Activer la publication du site sur GitHub Pages
- [ ] Renseigner le numéro WhatsApp, les zones de livraison et les contacts de la boutique
- [ ] Mettre la base de données en ligne sur Supabase et brancher l'admin dessus (connexion par e-mail, stock par taille, commandes)
- [ ] Passer la base en plusieurs boutiques (chaque boutique isolée des autres)
- [ ] Ajouter « Ma cabine », l'aperçu rapide et la fiche de mesures du tailleur
- [ ] Brancher FASHN derrière le relais, avec compteurs d'essais et plafond de dépense
- [ ] Ajouter le paiement Mobile Money (Pass et abonnements)
- [ ] Mannequin 3D à ses mesures avec carte d'aisance
- [ ] Remplacer les articles de démonstration par de vrais articles et de vraies photos

## Plan de lancement et décisions à prendre

Le lancement se fait en quatre phases, et l'on ne fait payer les boutiques qu'après avoir prouvé, avec des pilotes gratuits, que l'outil leur apporte des commandes.

| Phase | Quand | Contenu |
| --- | --- | --- |
| 1. Préparer | Maintenant | Base multi-boutiques, les 8 garde-fous, test FASHN (≈ 7 000 FCFA) |
| 2. Pilotes | Mois 1 à 3 | 3 à 5 boutiques gratuites, mise en ligne par nous, mesurer les ventes |
| Porte | Fin du mois 3 | Les pilotes ont-ils généré des commandes ? |
| 3. Lancer | Mois 3 | Formules payantes, Pass clientes, résultats des pilotes comme preuve |
| 4. Grandir | Ensuite | Démarchage, vidéos TikTok, annuaire commun dès 30 boutiques |

**Exemple de preuve attendue à la porte :** « Ce mois-ci, la boutique d'Awa a eu 340 visites, 95 essayages et 23 commandes WhatsApp. » Avec ces chiffres, on peut démarcher d'autres boutiques.

### Décisions à prendre

| Décision | Options | Recommandation |
| --- | --- | --- |
| Où héberger la base de données | A. Mettre en pause un projet Supabase actif ; B. Réutiliser un projet inactif ; C. Supabase Pro (≈ 14 300 FCFA par mois) | B : gratuit, aucun projet actif coupé |
| Portée des Pass clientes | Valables dans une seule boutique, ou dans toutes | Une seule boutique : l'argent va directement à la boutique |
| Vérification des boutiques | Pièce d'identité seule, ou aussi registre du commerce ou visite | À décider |
| Conservation des photos des clientes | Suppression après le rendu, après 7 jours ou après 30 jours | 30 jours |
| Âge minimum pour l'IA | 18 ans, ou 16 ans avec accord d'un parent | À décider |
| Budget mensuel de départ | Démarrage, Boutique sérieuse, avec météo, Premium | À décider |

## Glossaire

| Terme | Ce que ça veut dire |
| --- | --- |
| Admin (espace admin) | La partie réservée à la boutique pour gérer articles, stock, looks et commandes |
| AR (réalité augmentée) | Image ajoutée en direct sur la vidéo de la caméra : ici, le vêtement posé sur soi |
| Aperçu rapide | Montage du vêtement sur la photo de la cliente, calculé sur son téléphone, gratuit |
| Base de données (PostgreSQL) | Le registre central de la boutique : articles, stock, commandes, clients |
| Carte d'aisance | Couleurs sur le vêtement 3D : rouge où ça serre, bleu où c'est ample |
| Essai IA (rendu) | Une photo réaliste générée par l'IA, coût ≈ 43 FCFA |
| FASHN | Le service d'IA payant qui habille une personne sur photo ; licence compatible avec la vente |
| Formule (abonnement) | Ce que paie la boutique chaque mois : Découverte, Essentiel ou Pro |
| Mannequin 3D | Personnage virtuel qui porte les vêtements dans la cabine (Amara, Kofi…) |
| Pass Cliente | Essais IA achetés par une cliente, déduits de sa prochaine commande |
| Patron 3D | Forme de vêtement en 3D (robe, chemise…) sur laquelle on pose la photo d'un tissu |
| Plateforme | Le service commun qui héberge plusieurs boutiques, chacune avec sa vitrine |
| PWA (site installable) | Site web qui s'installe sur l'écran d'accueil comme une application, sans magasin d'applications |
| Relais | Petit serveur qui cache la clé FASHN et vérifie les essais restants avant chaque rendu |
| Réserve d'essais | Nombre d'essais IA d'une boutique pour le mois, partagé par toutes ses clientes |
| Supabase | Service qui héberge la base de données et gère la connexion des comptes |
| Vitrine | La partie publique du site qu'on voit en tant que cliente |
