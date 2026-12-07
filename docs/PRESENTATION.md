# Optique Virtuelle — Présentation complète du projet

Version du 6 décembre 2026. Ce document réunit tout ce qui a été analysé et décidé : le projet, le marché, les solutions, le sur-mesure expliqué pas à pas, le modèle économique, les risques, ce qui est déjà fait et ce qui reste à faire.

**Comment le lire.** Les parties 1 et 2 expliquent le projet à quelqu'un qui le découvre. La partie 3 détaille le sur-mesure avec des exemples d'écrans. Les parties 4 et 5 parlent d'argent et de risques. La partie 6 fait le point sur l'avancement ; la dernière section liste ce qui n'est pas encore fait, et pourquoi.

---

# Partie 1 — Le projet

## Le projet en bref

Optique Virtuelle est une application web qui permet d'**essayer des vêtements depuis chez soi** avant de les acheter ou de les faire coudre, puis de commander sans se déplacer. Elle s'adresse d'abord à la mode africaine (wax, bogolan, kente, adire) et fonctionne sur un simple téléphone, sans rien installer.

Elle sert trois publics :

| Public | Ce qu'il y trouve |
| --- | --- |
| **Les clients** | Essayer, connaître sa taille, garder ses mesures, commander et suivre sa commande |
| **Les boutiques** (prêt-à-porter) | Mettre leur collection en ligne et la faire essayer à distance |
| **Les ateliers** (tailleurs, couturières) | Recevoir des commandes sur-mesure claires, les suivre étape par étape, être trouvés sur une carte |

Le projet a deux étages :

1. **Une boutique pilote** : une vitrine complète (29 articles de la collection Racines, cabine d'essayage, panier, commande WhatsApp, espace client) qui sert de démonstration et de terrain de test.
2. **Une plateforme** : chaque boutique et chaque atelier y a son espace. Ils paient un abonnement ; les paiements des clients passent par la plateforme.

**Exemple en une phrase.** Awa tient une boutique de wax au marché. Elle photographie ses robes, elles apparaissent sur son lien `…/b/chez-awa`, et Fatou, chez elle, voit la robe portée sur sa propre photo avant de commander.

**Les trois chiffres à retenir**

- Un essayage réaliste par intelligence artificielle coûte environ **43 FCFA** par image.
- La formule de démarrage technique coûte environ **5 000 FCFA par mois**.
- **3 à 4 boutiques abonnées** couvrent les frais techniques ; environ 25 à 30 paient un salaire de commercial (estimation).

**L'idée centrale.** Le vrai problème de la mode en ligne et du sur-mesure n'est pas technique : c'est la **confiance**. Tout ce qui rend les choses vérifiables fait vendre : un prix affiché, une date promise, une photo réelle, une mesure fiable, un avis vrai, un paiement protégé.

## Le marché : problèmes et besoins

### Les limites des boutiques en ligne

| Problème | Ce que ça donne |
| --- | --- |
| Pas d'essayage avant l'achat | Les tailles changent d'une marque à l'autre ; la photo ne montre pas le tissu réel |
| « Attente contre réalité » | Photos retouchées ou volées : le client craint un tissu fin, transparent ou mal coupé |
| Peur de l'arnaque | Paiement intégral demandé avant l'envoi, faux vendeurs, colis jamais livrés |
| Impossible de se projeter | Le mannequin ne ressemble pas au client (taille, formes, carrure) |
| Friction | « C'est combien ? » en message privé, des heures d'attente, négociation de la livraison |
| Pas de stock en temps réel | On paie, puis on apprend deux jours après que l'article n'est plus disponible |
| Délais, frais et retours | Retards, coûts de livraison, retours compliqués |

### Les limites des tailleurs et couturiers

| Problème | Ce que ça donne |
| --- | --- |
| Délais imprévisibles | Retards fréquents, surtout avant les fêtes et les mariages |
| Surcharge et « faux rendez-vous » | Trop de commandes acceptées ; le client se déplace plusieurs fois pour rien |
| Consignes perdues | Mesures notées sur des cahiers volants ; modèle modifié sans accord |
| Flou financier | Désaccords sur la mercerie, l'avance, le prix des retouches |
| Déplacements | Dépôt du tissu, mesures, essayage, retrait : autant de trajets |
| Trouver le bon spécialiste | Un bon tailleur de costumes peut rater une robe de soirée ; impossible de le vérifier avant |

### Ce que vivent les professionnels

- **Les clients de dernière minute** : un pagne apporté la veille de l'événement, avec un modèle compliqué.
- **Les commandes abandonnées** : pas d'acompte suffisant, tenue jamais retirée ni payée.
- **Les changements d'avis après la coupe** : tissu et temps perdus.
- **La gestion à la main** : pas d'outil simple pour les fiches clients, les mesures, les stocks et la caisse.
- **Le temps perdu en messages** : répéter cent fois le prix, les tailles, le lieu.

### Le parcours complet du client : où ça casse

| Étape | Problème | Ce qu'il faudrait |
| --- | --- | --- |
| Découverte | Photo volée ou retouchée, boutique peut-être fausse | Boutique vérifiée, vraies photos |
| Choix | Prix caché, réponse lente | Prix, stock et tailles affichés |
| Projection | Le mannequin ne lui ressemble pas | Essayage sur un avatar proche de lui ou sur sa photo |
| Taille | Hésite entre M et L | Mesures saisies une fois, taille conseillée par article |
| Paiement | Peur de l'arnaque | Acompte, paiement à la livraison ou paiement protégé |
| Attente | Pas de date, pas de suivi | Date promise avant de payer, étapes visibles |
| Réception | Tissu différent de la photo | Fiche « le tissu en vrai », vidéo, échange possible |
| Après | Retouche payante, retour refusé | Règles écrites avant l'achat |
| Fidélité | Mesures et vendeur perdus | Carnet de mesures et historique qui le suivent |

### Les besoins qu'on oublie souvent

- **L'événement d'abord.** On s'habille pour un mariage, une dot, un baptême, des funérailles, la Tabaski ou la rentrée, avec une date limite.
- **Le groupe.** Pour un mariage ou une dot, toute une famille porte le même tissu : mesures, paiements et livraison de chacun.
- **Le client qui apporte son tissu.** Le tissu suffit-il ? Combien coûte la façon seule ?
- **Voir le tissu en vrai.** Épaisseur, transparence, tombé.
- **La pudeur.** Selon la religion, l'âge ou le lieu, la même coupe ne convient pas.
- **Le budget fractionné.** Payer en plusieurs fois avant l'événement.
- **L'entretien.** Le wax dégorge-t-il ? La pièce rétrécit-elle ?
- **L'accès.** Petits forfaits, téléphones modestes, connexions instables, lecture difficile.

### Les réalités locales

| Réalité | Conséquence pour l'application |
| --- | --- |
| Paiement par Mobile Money (Airtel Money, Moov Money…) | Mobile Money, paiement à la livraison et acompte ; la carte bancaire est secondaire |
| WhatsApp est le canal principal | Chaque article, commande et étape s'envoie par un lien WhatsApp |
| Adresses imprécises | Point sur la carte, repère, appel du livreur, points de retrait |
| Data chère, réseau instable | Images légères, fonctionnement hors ligne, 3D à la demande |
| Confiance par le bouche-à-oreille | Avis vérifiés, parrainage, photos de clients avec leur accord |
| Arnaques fréquentes | Boutiques et ateliers vérifiés, badge, signalement |
| Pas de standard de tailles | Le carnet de mesures prime sur l'étiquette S/M/L |

### Les besoins classés par priorité

Note de 1 à 5 : fréquence du problème, gravité pour le client, facilité à le résoudre dans l'application.

| Besoin | Fréq. | Gravité | Faisable | Priorité |
| --- | --- | --- | --- | --- |
| Prix, stock et tailles affichés | 5 | 4 | 5 | Haute (en place) |
| Confiance : vérification, avis, vraies photos | 5 | 5 | 4 | Haute |
| Se voir dans le vêtement | 4 | 4 | 4 | Haute (en place) |
| Carnet de mesures et taille conseillée | 4 | 4 | 4 | Haute (en place) |
| Date promise et suivi par étapes | 4 | 5 | 4 | Haute (base prête) |
| Paiement protégé (acompte, à la livraison) | 5 | 5 | 3 | Haute (dépend des partenaires) |
| Recherche par occasion et date | 3 | 3 | 5 | Moyenne (en place) |
| Commandes de groupe | 3 | 4 | 3 | Moyenne (base prête) |
| « J'ai mon tissu » : métrage et façon | 4 | 3 | 4 | Moyenne (en place) |
| Outil de gestion pour l'atelier | 4 | 4 | 3 | Moyenne (base prête) |
| Vocal, langues locales | 3 | 3 | 3 | Plus tard |
| Diaspora (euros, envoi à l'étranger) | 2 | 3 | 3 | Mis de côté pour l'instant |

## La solution : ce que fait l'application

L'application réunit dans un seul lien tout ce qu'il faut pour choisir, essayer, mesurer et commander. Elle s'ouvre dans le navigateur du téléphone et s'installe sur l'écran d'accueil comme une application.

| Partie | À quoi elle sert | Exemple |
| --- | --- | --- |
| Collection | Parcourir, filtrer (occasion, matière, prix, taille, **date de l'événement**), chercher, favoris | Fatou cherche « cérémonie, pour le 20 décembre » |
| Fiche article | Photos, prix, tailles, taille conseillée, **le tissu en vrai**, retours, suggestions | « Épais, opaque ; laver à froid, la couleur peut dégorger » |
| Cabine | Essayer sur une mannequin 3D ou sur une photo réaliste | Elle fait tourner la mannequin pour voir le dos |
| Miroir AR | Se voir habillé en direct devant sa caméra | La robe suit ses mouvements |
| Essayage IA | Se voir sur sa propre photo, portant le vrai vêtement | Une photo d'elle en quelques secondes |
| Styliste | Tenue conseillée selon l'occasion et la météo | « Mariage samedi, 32 °C : coton léger » |
| Défilé | Looks complets sur mannequins réalistes | Ensemble wax + sandales |
| Panier et commande | Tailles, code promo, livraison, **date souhaitée, mode de paiement, mesures jointes**, envoi WhatsApp | Message prêt avec la référence OV-261206-0042 |
| **Mon espace** | **Carnet de mesures, commandes, favoris, calculateur de tissu, mes données** | Elle retrouve ses mesures et les envoie à son tailleur |
| Espace admin | Gérer articles, looks, commandes, statistiques | Awa ajoute une robe depuis son téléphone |

## Comment marche l'essayage

La plupart des techniques sont gratuites car elles tournent sur le téléphone du client ; seule l'IA réaliste a un coût par image.

| Technique | Ce que voit le client | Coût pour nous | Limite |
| --- | --- | --- | --- |
| Mannequin 3D (cabine) | Une mannequin 3D qui porte l'article | 0 FCFA | Rendu « jeu vidéo » |
| Miroir AR | Lui-même en direct, le vêtement suit | 0 FCFA | Moins réaliste qu'une photo |
| Photos portées | L'article porté par Amara ou Kofi | ≈ 43 FCFA une fois par article | Pas sur son propre corps |
| Aperçu rapide | Le vêtement posé sur sa photo | 0 FCFA | Montage, pas de plis naturels |
| Essayage IA | Une vraie photo de lui portant le vêtement | ≈ 43 FCFA par image | Quelques secondes, pas de vidéo |

### La cabine en 3 étapes

Un client qui aime beaucoup d'articles ne doit pas vider le budget d'IA. On reproduit la cabine d'un magasin : on prend beaucoup de pièces, on n'essaie vraiment que les finalistes.

| Étape | Ce qu'il fait | Coût |
| --- | --- | --- |
| 1. Repérer | Jusqu'à 20 pièces ; 3D, miroir AR, photos portées | Gratuit |
| 2. Comparer | Aperçu rapide sur sa photo, pièces côte à côte | Gratuit |
| 3. Rendu réaliste (IA) | Les 2 ou 3 finalistes ; 3 rendus offerts par la boutique | ≈ 43 FCFA par rendu |

Exemple : 12 robes repérées, 12 comparées, 3 rendus IA, soit ≈ 130 FCFA au lieu de ≈ 520 FCFA.

---

# Partie 2 — Le sur-mesure expliqué simplement

## Les mots à connaître

### La coupe

C'est le moment où le tailleur **découpe le tissu aux ciseaux** selon les mesures, juste avant de coudre. C'est l'étape **sans retour** :

- **avant la coupe**, on peut tout changer (modèle, longueur, manches) sans rien perdre ;
- **après la coupe**, si le client change d'avis, le tissu est souvent perdu.

C'est pour ça que le client **valide son modèle dans l'application avant la coupe**. Ensuite, tout changement est payant, et c'est écrit.

### L'atelier

L'atelier est **le lieu où travaille le tailleur** : il y prend les mesures, coupe et coud. Dans l'application, « l'atelier » désigne **le compte du tailleur**, comme « la boutique » est le compte du vendeur de prêt-à-porter.

| Compte | Ce qu'il vend | Exemple |
| --- | --- | --- |
| Boutique | Des vêtements déjà faits | « Cette robe en taille M, 45 000 FCFA » |
| Atelier | Des vêtements faits sur commande | « Je vous couds cette robe à vos mesures, prête dans 10 jours » |

## Le carnet de mesures

C'est une **fiche où le client enregistre ses mensurations une seule fois**, comme dans le cahier du tailleur, mais dans son téléphone.

| Mesure | Exemple |
| --- | --- |
| Taille (hauteur) | 165 cm |
| Tour de poitrine | 92 cm |
| Tour de taille | 74 cm |
| Tour de hanches | 102 cm |
| Tour de cou, carrure, tour de bras | 36, 39, 28 cm |
| Longueur de bras, longueur buste | 58, 42 cm |
| Taille → sol, entrejambe | 104, 78 cm |

**À quoi il sert**

- Le client **ne redonne plus ses mesures** à chaque commande : elles sont jointes automatiquement.
- Pour le prêt-à-porter, l'application **conseille la bonne taille** pour chaque article.
- L'avatar 3D peut prendre **sa silhouette**.
- S'il change de tailleur, **ses mesures le suivent**.

Le carnet indique aussi **qui a pris les mesures** (lui-même, un tailleur, sur un vêtement, par la caméra), **quand**, et si elles sont prises **près du corps ou avec aisance**, car chaque tailleur a ses habitudes. Les mesures prises par un tailleur portent le badge **« ✔ Prises par un professionnel »**.

### S'il n'a pas de mètre ruban

L'application propose trois solutions :

1. **Une ficelle et une feuille A4.** On entoure la partie à mesurer avec une ficelle, on marque, puis on pose la ficelle le long d'une feuille A4 (29,7 cm). L'application compte : « 3 feuilles et demie ≈ 104 cm ».
2. **Un vêtement qui va bien.** On le pose à plat et on mesure sa largeur ; le tour est égal à deux fois la largeur. C'est la mesure du vêtement, avec son aisance : le tailleur ajustera.
3. **Se faire mesurer par un professionnel** : rendez-vous en boutique ou en atelier en un message.

**Plus tard, la carte des ateliers proches.** Quand beaucoup d'ateliers seront inscrits, le client verra sur une carte les ateliers autour de lui : distance, horaires, avis, spécialités, prix de la prise de mesures, avec un bouton de réservation et un itinéraire.

```
┌─────────────────────────────────────┐
│        🗺️  CARTE                    │
│     📍 Vous                         │
│        ✂️ 1     ✂️ 2                │
├─────────────────────────────────────┤
│ ✂️ 1  Atelier Moussa Couture ✔      │
│    650 m · ouvert jusqu'à 19 h      │
│    ⭐ 4,7 (38 avis) · Robes, Dot     │
│    Prise de mesures : 1 000 FCFA    │
│    [ Réserver ] [ 🧭 Itinéraire ]   │
└─────────────────────────────────────┘
```

Le tailleur saisit alors les mesures **directement dans la fiche du client**, depuis son espace atelier.

**Quatre points à respecter**

1. **Le tailleur qui mesure n'est pas toujours celui qui coud** : la prise de mesures est rémunérée (gratuite ou 500 à 2 000 FCFA, fixé par l'atelier).
2. **Tous les tailleurs ne mesurent pas pareil** : une fiche standard, avec un schéma qui montre où mesurer.
3. **Vie privée** : la position du client n'est utilisée qu'avec sa permission et n'est pas gardée ; sinon il choisit son quartier.
4. **Au début, peu d'ateliers sur la carte** : les autres solutions restent disponibles.

## Le sur-mesure suivi

**Le problème aujourd'hui.** Awa dépose son pagne chez le tailleur pour un mariage. Elle ne sait pas où en est sa tenue, elle appelle, se déplace trois fois, et la veille du mariage la tenue n'est pas prête, ou elle ne ressemble pas au modèle.

**Avec l'application :**

1. Awa choisit le modèle (photo) ; ses mesures sont déjà dans son carnet. Elle voit le **prix total** et la **date promise** avant de payer.
2. Elle **valide et paie un acompte** dans l'application.
3. Le tailleur fait avancer la commande ; à chaque étape, il appuie sur un bouton et ajoute une photo :
   - ✅ Tissu reçu (photo du tissu, preuve de son état et du métrage)
   - ✂️ Coupe faite
   - 🧵 Couture en cours
   - 👗 Essayage : venez jeudi à 15 h
   - 🎉 Prête
4. Awa reçoit un message à chaque étape et suit sa tenue sans appeler ni se déplacer.
5. Elle paie le reste au retrait.

**Ce que ça apporte.** À la cliente : pas de stress, pas de déplacements inutiles, un prix clair. Au tailleur : moins d'appels, un acompte sécurisé, des preuves en cas de désaccord.

**Les règles inscrites dans la base de données**

- Le tailleur ne peut **rien commencer** tant que le client n'a pas validé le bon.
- Il ne peut **pas couper le tissu tant que l'acompte n'est pas payé**.
- À la réception, **la photo du tissu est obligatoire**.
- Les étapes se suivent **dans l'ordre**, sans en sauter.
- Si le prix ou le modèle change **avant la coupe**, le client doit **valider à nouveau**.
- **Après la coupe**, modèle et mesures sont **figés** ; une retouche devient une nouvelle commande.
- Une tenue prête et **non retirée** au-delà du délai prévu déclenche une relance.

## Compte ou simple lien ?

Un compte est **indispensable** : c'est lui qui réunit dans un espace personnel le carnet de mesures, les commandes, les favoris et les essais payés. La question est **à quel moment le demander**. Si on l'exige avant même de regarder, beaucoup de visiteurs partent ; si on le propose au moment où il apporte quelque chose, la plupart l'acceptent.

### Quand un simple lien suffit

| Situation | Pourquoi ne pas exiger de compte |
| --- | --- |
| Première visite : regarder, essayer, voir le défilé | La découverte ne doit pas être bloquée |
| Client de passage chez le tailleur | Le tailleur crée la commande et envoie le lien de suivi par WhatsApp |
| Participant à une commande de groupe | 14 invités : un compte pour chacun bloquerait la moitié du groupe |
| Commande offerte | La personne qui reçoit le cadeau suit la livraison avec un lien |

Le lien est **personnel et secret** : un code unique, impossible à deviner. Il ne montre **que ce qui concerne cette personne**. À tout moment, la personne peut appuyer sur **« Créer mon compte »** : ses mesures et sa commande y sont alors rattachées.

### Quand le compte devient nécessaire

| Fonction | Pourquoi |
| --- | --- |
| Carnet de mesures | Le retrouver sur un autre téléphone, le partager avec plusieurs tailleurs |
| Historique des commandes | Retrouver, refaire ou réclamer une commande |
| Favoris | Les garder en changeant de téléphone |
| Laisser un avis | Seul un acheteur réel peut donner un avis vérifié |
| Pass d'essayage IA | Garder les essais payés et éviter les abus |
| Organiser un groupe | Gérer les participants et les paiements |
| Boutiques et ateliers | **Toujours** avec un compte vérifié |

### Un compte par numéro de téléphone, sans mot de passe

1. Le client entre son **numéro de téléphone**.
2. Il reçoit un **code à 6 chiffres** par SMS ou WhatsApp.
3. Il le tape : il est connecté.

Tout le monde a un numéro, déjà utilisé pour le Mobile Money ; pas de mot de passe à oublier, pas d'adresse e-mail. Chaque code coûte quelques FCFA.

**Contenu de « Mon compte » :** carnet de mesures, commandes en cours et passées, favoris et articles vus, pass d'essayage IA, adresses et points de livraison, avis, et **mes données** (les télécharger ou tout supprimer).

**La règle :** celui qui **organise ou vend** a un compte ; celui qui **participe ou reçoit** peut se contenter d'un lien.

**Aujourd'hui**, « Mon espace » existe déjà dans l'application et garde tout sur le téléphone. À la création du compte, ces données seront **transférées automatiquement** dans l'espace en ligne.

## Trois cas concrets, écran par écran

### Cas 1 — Le client de passage chez le tailleur

**Personnages :** Moussa, tailleur (compte atelier) ; Awa, cliente, qui n'a jamais utilisé l'application.

**Étape 1.** Awa arrive avec son pagne pour le mariage de sa sœur. Moussa prend ses mesures et, au lieu de son cahier, remplit la commande sur son téléphone, devant elle.

**Étape 2. Moussa crée la commande (environ 2 minutes).**

```
┌─────────────────────────────────────┐
│  NOUVELLE COMMANDE                  │
├─────────────────────────────────────┤
│  Cliente : Awa · 07 XX XX XX XX     │
│  Modèle : [📷 photo montrée par Awa]│
│  Robe longue, manches courtes,      │
│  dos fermé, fente côté gauche       │
│  Tissu : apporté [📷] 4 mètres      │
│  Mesures : Poitrine 92 · Taille 74  │
│            Hanches 102 · Long. 140  │
│  Prix :                             │
│   Main-d'œuvre ........ 25 000      │
│   Doublure ............. 3 000      │
│   Fermeture ............ 1 000      │
│   TOTAL ............... 29 000 FCFA │
│   Acompte (50 %) ...... 14 500 FCFA │
│  Essayage : 10 déc. · Prête : 15 déc│
│   [ Envoyer à la cliente ]          │
└─────────────────────────────────────┘
```

**Étape 3.** Awa reçoit sur WhatsApp : « 👗 Atelier Moussa Couture. Voici le récapitulatif de votre commande n° 0142. Vérifiez et validez ici 👉 lien ». Rien à installer, aucun compte à créer.

**Étape 4. Ce que montre le lien avant validation.**

```
┌─────────────────────────────────────┐
│  Atelier Moussa Couture  ✔ vérifié  │
│  Commande n° 0142                   │
├─────────────────────────────────────┤
│  [📷 Modèle]      [📷 Votre tissu]  │
│  Vos mesures : Poitrine 92, ...     │
│  Prix total : 29 000 FCFA           │
│  Acompte à payer : 14 500 FCFA      │
│  📅 Essayage 10 déc. · Prête 15 déc.│
│  ⚠ Après la coupe du tissu, tout    │
│  changement de modèle sera facturé. │
│  [ ✔ Je valide et je paie l'acompte]│
│  [ ✏ Demander une modification ]    │
└─────────────────────────────────────┘
```

Awa vérifie que tout est juste avant que Moussa touche au tissu. Les deux ont **la même version écrite**. Elle valide et paie l'acompte par Mobile Money sans quitter la page.

**Étape 5. Moussa met à jour ; Awa est prévenue.**

| Moussa appuie sur… | Awa reçoit… |
| --- | --- |
| ✂️ Coupe faite | « Votre tissu a été coupé. » |
| 🧵 Couture en cours | « Votre robe est en couture. » + photo |
| 👗 Prête pour l'essayage | « Venez essayer le 10 décembre. » |
| 🎉 Prête | « Votre robe est prête ! Reste à payer : 14 500 FCFA. » |

**Étape 6. Le même lien pendant le travail.**

```
┌─────────────────────────────────────┐
│  Commande n° 0142 — Robe longue     │
├─────────────────────────────────────┤
│  ✅ Commande validée     2 déc.     │
│  ✅ Acompte payé         2 déc.     │
│  ✅ Coupe faite          4 déc.     │
│  🔵 Couture en cours     6 déc. 📷  │
│  ⚪ Essayage            10 déc.     │
│  ⚪ Prête               15 déc.     │
│  Payé : 14 500 · Reste : 14 500     │
│  [ 💬 Écrire à l'atelier ]          │
└─────────────────────────────────────┘
```

Awa ne vient que deux fois : pour l'essayage et pour le retrait.

**Étape 7.** Un message propose : « Gardez vos mesures pour vos prochaines commandes : créez votre compte en 30 secondes avec votre numéro. »

### Cas 2 — La commande de groupe (mariage, dot)

**Personnages :** Tante Mireille, qui organise la dot de sa nièce ; 14 membres de la famille ; Moussa, le tailleur.

**Aujourd'hui**, Mireille court après tout le monde pendant des semaines pour les mesures et l'argent ; Moussa reçoit des bouts de papier ; certains ne paient jamais.

**Avec l'application :**

1. Mireille (qui a un compte) crée la commande de groupe :

```
┌─────────────────────────────────────┐
│  COMMANDE DE GROUPE                 │
│  « Dot de Grâce — 28 décembre »     │
├─────────────────────────────────────┤
│  Atelier : Moussa Couture           │
│  Tissu : Wax bleu (fourni)          │
│  Femmes : robe ajustée   25 000     │
│  Hommes : chemise        15 000     │
│  Mesures avant le 5 déc.            │
│  Paiement avant le 8 déc.           │
│  [ Partager le lien au groupe ]     │
└─────────────────────────────────────┘
```

2. Elle partage le lien dans le groupe WhatsApp familial. Chacun l'ouvre **sans compte** : le cousin Paul choisit « Chemise », saisit ses mesures (avec le guide illustré), paie sa part de 15 000 FCFA. Il ne voit **que sa fiche**.
3. Mireille suit tout : « 11 / 14 complets ; Jules : pas payé ; Sandrine : pas de mesures ». Un bouton relance les retardataires.
4. Moussa reçoit une seule fiche propre : 14 noms, leurs mesures, le métrage total, l'argent encaissé.

### Cas 3 — La commande offerte

**Personnages :** Kevin, qui offre une robe à sa mère ; Maman Hélène, qui n'a pas l'application.

1. Kevin commande et coche « C'est un cadeau », avec le numéro de sa mère.
2. Maman Hélène reçoit : « 🎁 Kevin vous offre un cadeau ! Suivez sa livraison ici 👉 lien ».
3. Le lien montre les étapes et la date de livraison, avec un bouton pour indiquer sa position exacte ; **il ne montre pas le prix**.

### Récapitulatif

| Cas | Qui a un compte | Qui utilise un simple lien |
| --- | --- | --- |
| 1. Tailleur | Moussa (atelier) | Awa |
| 2. Groupe | Mireille + Moussa | Les 14 participants |
| 3. Cadeau | Kevin | Maman Hélène |

## L'inscription d'un atelier, et le cas du déménagement

### Ce qu'on demande à l'inscription

L'inscription se fait en **étapes courtes** ; le tailleur peut s'arrêter et reprendre.

| Étape | Informations | Pourquoi |
| --- | --- | --- |
| 1. Responsable | Nom, téléphone (confirmé par code), WhatsApp | Se connecter, recevoir les commandes |
| 2. Identité | Photo de la pièce d'identité + selfie | Badge « ✔ vérifié », contre les faux ateliers |
| 3. Atelier | Nom, logo, photo de façade et d'intérieur | Le client reconnaît le lieu |
| 4. Emplacement | Ville, quartier, repère, **point sur la carte** | Les adresses n'ont souvent ni rue ni numéro |
| 5. Type de lieu | Local · Chez moi · Je me déplace (rayon en km) | Voir ci-dessous |
| 6. Horaires | Jours, heures, pauses, jours de fermeture | « Ouvert maintenant » sur la carte |
| 7. Spécialités | Robes, costumes, traditionnel, enfants, retouches, broderie… | Trouver le bon spécialiste |
| 8. Services | Sur-mesure, retouches, prise de mesures (prix), à domicile | Ce que montre la carte |
| 9. Prix indicatifs | « Robe simple dès 15 000 », « Ourlet 1 000 » | Budget connu avant de venir |
| 10. Organisation | Capacité par semaine, délai habituel, acompte, délai de retrait | Calcul des dates promises |
| 11. Équipe | Apprentis ou gérant, avec des droits limités | Souvent, c'est l'apprenti qui tient le téléphone |
| 12. Être payé | Numéro Mobile Money de reversement | Recevoir acomptes et soldes |
| 13. Portfolio | Au moins 3 photos de vraies réalisations | Preuve de savoir-faire |
| 14. Statut légal (facultatif) | Numéro d'immatriculation (RCCM), numéro fiscal (NIF) | Peut devenir obligatoire pour les gros volumes |
| 15. Conditions | Acceptation des conditions de la plateforme | Base en cas de litige |

**Le tailleur qui travaille chez lui** n'apparaît sur la carte qu'à environ 1 km près ; l'adresse exacte n'est envoyée qu'au client qui a réservé.

**Vérification du lieu :** la photo de façade est prise sur place, et la position du téléphone est notée à ce moment-là.

### Le déménagement

Dans son espace : *Mon atelier → Emplacement → « Changer d'adresse »*. Le tailleur indique la nouvelle adresse, place le point sur la carte, prend la photo de la nouvelle façade et choisit la date : « à partir du 1er janvier » ou « dès maintenant ».

Ce que fait alors l'application :

1. **Avant la date**, la fiche affiche « 📦 Déménage le 1er janvier au quartier X ».
2. **À la date prévue**, l'atelier apparaît automatiquement au nouvel endroit.
3. Les clients qui ont une **commande ou un rendez-vous en cours** sont prévenus, avec le nouvel itinéraire.
4. **L'ancien emplacement** affiche « A déménagé → nouvelle adresse » pendant 3 mois.
5. **Avis, portfolio et historique sont conservés.**
6. Le badge devient « adresse en cours de vérification » jusqu'à la photo du nouveau local.
7. **Contre la fraude**, les anciennes adresses restent dans l'historique ; trop de déménagements en peu de temps déclenchent un contrôle.

Seuls le **propriétaire** et le **gérant** peuvent déménager l'atelier ; l'apprenti ne le peut pas.

### Les autres situations prévues

| Situation | Ce que fait l'application |
| --- | --- |
| Fermeture temporaire (congés, maladie, deuil, fêtes) | L'atelier disparaît de la carte et ne prend plus de commandes pendant la période ; les dates promises sont décalées |
| Atelier débordé | « Je ne prends plus de commandes jusqu'au… », et la prochaine date disponible recule automatiquement selon la capacité |
| Fermeture définitive | Les commandes en cours doivent être terminées ou remboursées avant |
| Plusieurs ateliers | Un compte, plusieurs adresses, chacune avec ses horaires et son équipe |
| Changement de propriétaire | Nouvelle vérification d'identité ; avis conservés, marqués « nouveau gérant depuis… » |
| Tailleur ambulant | Pas de point fixe : une zone de service autour de son quartier |
| Changement de numéro | Vérification de l'ancien et du nouveau numéro |

## « J'ai déjà mon tissu » : le calculateur

Beaucoup de clients achètent leur pagne avant d'aller chez le tailleur. Le calculateur répond à trois questions :

1. **Combien de tissu pour ce modèle ?** Selon le modèle (robe longue, ensemble 3 pièces, boubou…), la taille et la stature. Exemple : robe longue, taille M, 1,65 m → **3,5 m, soit environ 4 yards**.
2. **Mon tissu suffit-il ?** On saisit ce qu'on a, en mètres, yards, pagnes (2 yards) ou complets (6 yards) : « Votre tissu suffit (environ 2 m de marge) » ou « Il manque environ 0,5 m ».
3. **Combien coûte la façon seule ?** Prix indicatif de la boutique ou de l'atelier, puis demande de devis en un message.

Ce sont des **estimations** pour un tissu de 1,15 m de large ; le tailleur confirme toujours.

---

# Partie 3 — Le modèle économique

## Comment le projet gagne de l'argent

**Décision prise : les paiements passent par la plateforme.** Le client paie directement dans l'application ; la plateforme encaisse, puis reverse au vendeur ou au tailleur.

| Source de revenus | Qui paie | Exemple |
| --- | --- | --- |
| Abonnement mensuel | Boutiques et ateliers | Formule Essentiel : 7 500 FCFA par mois |
| Commission sur les paiements (à fixer) | Prélevée sur chaque vente | Par exemple 3 à 5 % |
| Pass d'essayage IA | Clients qui essaient beaucoup | Pass Semaine : 1 000 FCFA, remboursé en bon d'achat |
| Prise de mesures (petite part) | Client, via l'atelier | 1 000 FCFA, dont une part pour la plateforme |
| Services | Boutiques | Mise en ligne des articles par nous, photos |

### Le paiement intégré, concrètement

- On passe par un **service de paiement** spécialisé dans l'Afrique : CinetPay, FedaPay, PayDunya ou Kkiapay, selon le pays.
- Il accepte **Airtel Money, Moov Money, Orange Money, Wave** et la carte bancaire, pour environ **2 à 4 %** par paiement.
- La plateforme peut **encaisser l'acompte puis le solde**, **garder l'argent jusqu'à la confirmation de réception** avant de le reverser (ce qui rassure énormément le client), et **prélever sa commission automatiquement**.
- Le vendeur voit « payé ✔ » seulement quand l'argent est réellement reçu : c'est la fin des **fausses captures d'écran** de paiement.

**À prévoir :** une **entreprise déclarée** et des pièces d'identité pour ouvrir le compte chez le service de paiement. Garder l'argent avant de le reverser est réglementé : la formule autorisée est à vérifier avec le service de paiement.

### Pourquoi un abonnement en plus de la commission

Une place de marché qui vit seulement de commissions a besoin, dès le départ, de beaucoup de boutiques **et** beaucoup de clients. Avec l'abonnement, chaque boutique et chaque atelier amène ses propres clients en partageant son lien. L'annuaire commun et la carte des ateliers viennent quand il y a assez d'inscrits.

### Les formules boutiques et ateliers

Les prix sont des propositions de départ, à ajuster après les pilotes.

| | Découverte | Essentiel | Pro |
| --- | --- | --- | --- |
| Prix par mois | 0 FCFA | 7 500 FCFA | 20 000 FCFA |
| Articles en ligne | 15 | 150 | Illimités |
| Mannequin 3D, miroir AR, conseil de taille | Oui | Oui | Oui |
| Essais IA par mois (réserve de la boutique) | 0 | 50 | 250 |
| Photos portées par nos mannequins | Non | Oui | Oui |
| Adresse du site | …/b/chez-awa | …/b/chez-awa | Son propre nom |
| Commandes sur-mesure suivies | Non | Oui | Oui |
| Capacité, relances d'impayés, commandes de groupe | Non | Non | Oui |
| Comptes de gestion | 1 | 1 | Plusieurs (gérant, apprentis) |
| Statistiques | De base | Oui | Détaillées |
| Marge minimum (tous les essais utilisés) | 0 | ≈ 5 100 FCFA | ≈ 8 650 FCFA |

En plus : **recharge** de 100 essais IA pour 6 000 FCFA, et **mise en ligne par nous** pour environ 500 à 1 000 FCFA par article.

**Ce qui attire, ce qui fait payer.** L'essayage virtuel attire les clients. Ce qui fait payer les professionnels, c'est le suivi, la capacité et la fin des impayés : c'est là qu'ils gagnent du temps et de l'argent.

### Les essais IA : une réserve par boutique, pas par personne

Les essais IA d'une formule forment une **réserve commune** à tous les clients de la boutique pour le mois.

**Exemple.** Chez Awa, en Pro, la réserve est de 250 essais. Fatou en utilise 3, il en reste 247 ; Koffi en utilise 2, il en reste 245. Le 1er du mois, la réserve repart à 250.

Trois règles protègent la réserve : **3 rendus offerts par client** et **5 par jour au maximum** ; une **alerte à 20 essais restants** ; si la réserve est vide, **seule l'IA se met en pause**. En moyenne, 250 essais servent **60 à 120 clients** par mois.

### Les Pass pour les clients qui essaient beaucoup

| Pass | Prix | Essais | Marge minimum | Marge habituelle |
| --- | --- | --- | --- | --- |
| Pack 10 essais | 500 FCFA | 10 | ≈ 55 FCFA | ≈ 270 FCFA |
| Pass Semaine | 1 000 FCFA | 20 | ≈ 110 FCFA | ≈ 540 FCFA |
| Pass Mois | 3 000 FCFA | 60 | ≈ 330 FCFA | ≈ 1 620 FCFA |

**Exemple.** Fatou prend un Pass Semaine à 1 000 FCFA, essaie 15 robes et en commande une à 35 000 FCFA : elle ne paie que 34 000 FCFA. Pour elle, l'essai était gratuit ; pour la boutique, il a produit une vente.

### Quand le projet devient rentable

- **3 à 4 boutiques Essentiel** couvrent les frais techniques (≈ 20 000 FCFA par mois).
- **Environ 25 à 30 boutiques** paient un salaire de commercial (estimation).

**Scénario à 12 mois (hypothèse) :** 40 abonnés Essentiel et 10 Pro.

| Ligne | Montant par mois |
| --- | --- |
| Abonnements (40 × 7 500 + 10 × 20 000) | 500 000 FCFA |
| Essais IA (moitié des réserves utilisées) | − 97 000 FCFA |
| Frais de paiement (≈ 3 %) | − 15 000 FCFA |
| SMS et WhatsApp automatiques | − 20 000 FCFA (estimation) |
| Frais techniques fixes | − 20 000 FCFA |
| **Reste, avant salaires et avant commissions sur ventes** | **≈ 348 000 FCFA** |

## Les coûts en FCFA

Conversions à 1 $ ≈ 570 FCFA.

| Outil | À quoi il sert | Coût |
| --- | --- | --- |
| GitHub Pages | Héberger le site | Gratuit |
| Nom de domaine | Sa propre adresse | ≈ 6 500 à 10 000 FCFA par an |
| E-mail professionnel | contact@… | 0 à ≈ 3 500 FCFA par mois |
| Base de données Supabase | Articles, stock, commandes, comptes, ateliers, sur-mesure | Gratuit au début, puis ≈ 14 300 FCFA par mois |
| Paiement Mobile Money et carte | Acomptes, soldes, Pass, abonnements | ≈ 2 à 4 % par paiement |
| Codes de connexion par SMS | Compte par numéro de téléphone | Quelques FCFA par code |
| WhatsApp Business API | Messages automatiques (étapes, rappels) | Payant à chaque conversation ; validation Meta |
| Carte (OpenStreetMap) | Carte des ateliers | Gratuit |
| Cabine 3D, miroir AR, conseil de taille | Essayer, trouver sa taille | Gratuit (sur le téléphone) |
| Essayage IA FASHN | Photos réalistes | ≈ 43 FCFA par image |
| Relais Cloudflare Workers | Cacher la clé de l'IA, limiter les abus | Gratuit au début |
| Notifications OneSignal | « Commande prête », rappels | Gratuit au début |
| Météo Open-Meteo (commercial) | Styliste météo | ≈ 16 500 FCFA par mois, optionnel |

**Paliers de budget :** démarrage ≈ 5 000 FCFA par mois ; boutique sérieuse ≈ 36 500 FCFA par mois + commissions ; avec météo ≈ 53 000 FCFA ; premium ≈ 81 500 FCFA. Les services facturés en dollars demandent une carte Visa ou Mastercard (éventuellement prépayée).

---

# Partie 4 — Les risques, les scénarios et les angles morts

## Les scénarios anticipés

### Côté client

| Scénario | Parade |
| --- | --- |
| Photo floue, sombre, plusieurs personnes | Vérification avant l'IA ; une photo refusée ne coûte pas d'essai |
| Rendu IA raté | Bouton « Rendu raté » : nouvel essai gratuit |
| Connexion coupée pendant la génération | Le rendu continue sur le serveur ; jamais de double décompte |
| Photo de quelqu'un d'autre | Case « c'est moi ou j'ai son accord », mention « Essayage virtuel », signalement |
| Mineur | IA réservée aux adultes ; enfants en 3D seulement |
| Pudeur, refus de mettre sa photo | Mannequin à ses mesures au lieu de la photo |
| Lingerie, maillot | Pas d'IA : jamais de personne dénudée |
| Comptes multiples | Limites par numéro, appareil et réseau |
| Déçu à la réception | « Aperçu indicatif », taille conseillée, fiche « le tissu en vrai », règles de retour |
| Vieux téléphone | Mode léger ; 3D à la demande |
| Pas de mètre ruban | Ficelle + feuille A4, vêtement à plat, prise de mesures en atelier |

### Côté boutique et atelier

| Scénario | Parade |
| --- | --- |
| Photos d'articles inutilisables | Guide photo, service de mise en ligne |
| Article vendu en magasin mais affiché en ligne | Bouton « Vendu en boutique », stock par taille en direct |
| Fausse boutique ou faux atelier | Vérification d'identité et du lieu, badge, signalement, suspension |
| Contrefaçon, photos volées | Conditions d'utilisation, retrait rapide |
| Vendeuse ou apprenti parti en mauvais termes | Accès retiré en un clic, journal des actions |
| Atelier débordé avant les fêtes | Capacité par semaine : la date disponible recule automatiquement |
| Client qui change d'avis après la coupe | Bon validé avant la coupe ; modèle et mesures figés ensuite |
| Tenue jamais retirée | Acompte avant la coupe, délai de retrait écrit, relances |
| Déménagement, congés | Nouvelle adresse à date d'effet, fermeture temporaire, clients prévenus |
| Abonné qui ne paie plus | 15 jours de grâce, vitrine en pause, données gardées 6 mois et exportables |

### Côté technique et argent

| Scénario | Parade |
| --- | --- |
| Vidéo virale, milliers d'essais | Plafond de dépense IA par jour, avec alerte |
| Clé de l'IA volée | Clé cachée sur le relais |
| Fournisseur d'IA en panne ou plus cher | Aperçu rapide gratuit ; code prévu pour changer de fournisseur |
| Fausse capture d'écran de paiement | Paiement par la plateforme : « payé » seulement à réception réelle |
| Vol de compte par duplication de carte SIM | Confirmation renforcée pour changer le numéro de reversement ; alerte sur nouvel appareil |
| Paiement échoué ou en double | Confirmation par le prestataire ; un seul encaissement |
| Commande sans réponse | Annulation automatique après 48 h, stock remis en vente |
| WhatsApp change ses règles | Notifications de l'application et SMS en secours |

## Les angles morts identifiés

### 1. Juridique et conformité (avant le lancement)

| Sujet | Pourquoi | Que faire |
| --- | --- | --- |
| Statut légal de la plateforme | Indispensable pour encaisser, signer avec le service de paiement, facturer | Créer l'entreprise |
| Conditions d'utilisation et de vente, mentions légales | La règle du jeu entre plateforme, vendeurs et clients | Les rédiger, relues par un juriste |
| Données personnelles | Mesures, photos, numéros et positions sont des données personnelles | Politique de confidentialité, consentement, suppression ; au Gabon, se renseigner auprès de la CNPDCP |
| Mineurs | Photos d'adolescents pour l'IA | Âge minimum ou accord parental |
| Droit d'auteur sur les modèles | Copie à l'identique d'une création vue sur Instagram | Avertissement dans les conditions |
| Imprimés protégés | Certains motifs de wax de marque sont protégés | Déclaration du vendeur, bouton de signalement |
| Rôle de la plateforme | Qui est responsable d'une robe ratée ? | La plateforme est **intermédiaire** ; le vendeur ou le tailleur répond de son travail |
| Impôts | Commissions, abonnements, peut-être TVA | Comptable dès les premiers revenus |
| Marque | Protéger le nom | Dépôt auprès de l'OAPI |

### 2. Le tissu confié par le client

Le client confie souvent un **tissu cher**. S'il est abîmé, raté, perdu ou échangé :

- **photo obligatoire à la réception**, avec le métrage (déjà imposé par la base de données) ;
- **règle écrite** : qui rembourse, et combien, si l'atelier gâche le tissu ;
- **chutes** : le client indique s'il veut les récupérer.

### 3. Litiges et service après-vente

| Sujet | Proposition |
| --- | --- |
| Tenue ratée | Réclamation avec photos, réponse de l'atelier sous 48 h, puis arbitrage de la plateforme |
| Retard de l'atelier | Compensation prévue : réduction, ou remboursement de l'acompte au-delà de X jours |
| Annulation par le client | Avant la coupe : remboursement moins des frais ; après : acompte perdu |
| Qui répond aux clients ? | Un service client (WhatsApp, horaires annoncés) ; au début, toi |
| Faux avis | Seuls les acheteurs réels notent ; le vendeur peut répondre ; modération |

### 4. Livraison et retrait

Qui livre (livreurs partenaires, vendeur, sociétés locales), combien ça coûte (calcul par zone ou distance), comment gérer les adresses floues (point sur la carte, appel, points de retrait), combien de temps garder une tenue non retirée, et qui paie les retours.

### 5. Les acteurs oubliés

| Acteur | Pourquoi l'intégrer |
| --- | --- |
| Vendeurs de tissus | Le client achète souvent son tissu avant le tailleur : « tissu + façon » en une commande |
| Brodeurs, perleurs, plisseurs | Sous-traitants des ateliers |
| Livreurs | Indispensables |
| Photographes | Service photo pour les boutiques |
| Location de tenues | Marché à part entière pour les cérémonies |
| Seconde main | Revente des tenues portées une fois |

### 6. Les clients oubliés

Enfants (toute la famille s'habille pour une cérémonie), grandes tailles et morphologies variées, femmes enceintes, tenues religieuses et couvrantes, et le **calendrier des fêtes locales** pour anticiper les pics.

### 7. Technique et accès

| Sujet | Solution |
| --- | --- |
| Messages WhatsApp automatiques | WhatsApp Business API payante et validée par Meta ; au début, notifications et SMS |
| Notifications sur iPhone | Il faut ajouter l'application à l'écran d'accueil (l'application l'explique désormais) |
| Téléphones modestes | 3D optionnelle, photos légères |
| Tailleur sans smartphone | Un apprenti ou un proche gère le compte |
| Lecture difficile | Icônes, vocal, langues locales plus tard |
| Sauvegardes | Sauvegardes automatiques ; export des données par l'atelier |
| Propriété des données | Un atelier qui part peut exporter ses fiches clients |

### 8. Économie et lancement

Coûts réels par commande (paiement, SMS, IA, hébergement) inférieurs à la commission ; problème de la poule et de l'œuf (commencer par **un seul quartier ou une seule ville**, recruter les ateliers à la main) ; marketing (réseaux sociaux, ambassadeurs, organisatrices de mariages, parrainage) ; concurrence (Instagram, groupes WhatsApp, Facebook Marketplace, autres applications) ; indicateurs suivis dès le départ ; et **ton temps** (support, vérifications, modération).

### 9. Le nom du projet

« Optique Virtuelle » évoque les **lunettes** plus que la mode. Mieux vaut y réfléchir **avant** le lancement public, le dépôt de marque et l'achat du nom de domaine.

### Priorités

| Priorité | Sujets |
| --- | --- |
| 🔴 Avant le lancement | Statut légal, conditions et confidentialité, paiement par la plateforme, règles sur le tissu confié, procédure de litige, vérification des ateliers, nom |
| 🟠 Au lancement | Inscription complète des ateliers, livraison et retrait, service client, une seule ville de départ |
| 🟢 Ensuite | Vendeurs de tissus, location, enfants, avatars variés, WhatsApp automatique, langues locales |

---

# Partie 5 — Lancement et décisions

## Le plan de lancement

On ne fait payer qu'après avoir prouvé, avec des pilotes gratuits, que l'outil apporte des commandes et fait gagner du temps.

| Phase | Quand | Contenu |
| --- | --- | --- |
| 1. Préparer | Maintenant | Base en ligne, comptes, garde-fous, entreprise, service de paiement |
| 2. Pilotes | Mois 1 à 3 | 3 à 5 boutiques et **2 ou 3 ateliers** gratuits, dans une seule ville |
| Porte | Fin du mois 3 | Les pilotes ont-ils généré des commandes et réduit les déplacements ? |
| 3. Lancer | Mois 3 | Formules payantes, Pass clients, paiement intégré |
| 4. Grandir | Ensuite | Démarchage, vidéos, carte des ateliers et annuaire dès 30 inscrits |

### Le test sur le terrain avec 2 ou 3 ateliers

Avant de passer des semaines à tout programmer, on vérifie dans la vraie vie que tailleurs et clients veulent ce système.

1. **Trouver 2 ou 3 tailleurs** de l'entourage ou du quartier, qui acceptent d'essayer gratuitement.
2. **Leur faire utiliser une version simple pendant environ 4 semaines** : bon de commande, suivi par étapes, lien envoyé au client.
3. **Observer et mesurer** : ont-ils mis à jour les étapes ? Les clients ont-ils moins appelé et moins fait de déplacements ? Moins de disputes et d'impayés ? Seraient-ils prêts à **payer**, et combien ?
4. **Corriger**, puis ouvrir à d'autres ateliers.

On découvre vite ce qu'on n'avait pas imaginé (« mon tailleur n'a pas de smartphone, c'est son apprenti qui gère »), on évite de construire ce dont personne ne se servira, et ces premiers tailleurs deviennent les premiers clients et témoignages.

**Avant même de coder**, interroger une quinzaine de clients (« Racontez votre dernière tenue achetée ou commandée : qu'est-ce qui a mal tourné ? ») et 8 professionnels (« Combien de temps par jour en messages ? Combien de tenues jamais payées l'an dernier ? Comment notez-vous les mesures ? »).

## Les décisions à prendre

| Décision | Options | Recommandation |
| --- | --- | --- |
| Hébergement de la base | A. Mettre en pause un projet Supabase actif ; B. Réutiliser un projet inactif ; C. Supabase Pro (≈ 14 300 FCFA par mois) | B : gratuit, aucun projet actif coupé |
| Service de paiement | CinetPay, FedaPay, PayDunya, Kkiapay | Selon le pays et les opérateurs couverts |
| Commission sur les ventes | 0 %, 3 %, 5 % | À tester avec les pilotes |
| Garder l'argent jusqu'à réception | Oui (rassure) ou reversement immédiat | Oui, si le service de paiement l'autorise |
| Acompte par défaut du sur-mesure | 30 %, 50 %, prix du tissu | 50 %, réglable par atelier |
| Délai de retrait d'une tenue prête | 15, 30 ou 60 jours | 30 jours |
| Vérification des ateliers et boutiques | Pièce d'identité seule, ou aussi visite ou registre du commerce | Pièce + photo du lieu prise sur place |
| Ville de départ | Libreville, Port-Gentil, autre | Une seule ville |
| Conservation des photos des clients | Après le rendu, 7 jours, 30 jours | 30 jours |
| Âge minimum pour l'IA | 18 ans, ou 16 ans avec accord parental | À décider |
| Nom du projet | Garder « Optique Virtuelle » ou changer | À décider avant le dépôt de marque |

---

# Partie 6 — Où en est le projet

## Ce qui est fait

| Partie | État |
| --- | --- |
| Vitrine : collection, fiche article, recherche, filtres, favoris, partage | Terminée |
| Cabine 3D avec 6 mannequins, dont Amara et Kofi | Terminée ; personnages toujours habillés |
| 29 articles en 3D de la collection Racines et 11 looks | Terminés |
| Défilé avec de vrais mannequins détourés | Terminé |
| Miroir AR en temps réel, en 2D et en 3D | Terminé |
| Conseil de taille, mesure par la caméra, Styliste | Terminés |
| **Vitrine en vraies photos uniquement** : les rendus 3D génériques sont retirés de la collection (ils restent dans la cabine 3D). 5 photos du stock, 15 photos libres de droit créditées (dont 10 tenues africaines : kente, adire, ankara), visages recadrés | **Nouveau, terminé** ; à remplacer par les photos du stock de la boutique |
| Panier, codes promo, zones de livraison, commande WhatsApp | Terminé |
| **Commande WhatsApp structurée** : date de l'événement, mode de paiement, mesures jointes, alerte si la livraison arrive trop tard | **Nouveau, terminé** |
| **Mon espace** : carnet de mesures, commandes, favoris, calculateur de tissu, mes données (télécharger, tout effacer) | **Nouveau, terminé** (sur le téléphone) |
| **Carnet de mesures complet** : 12 mesures, schéma numéroté, explication de chaque mesure, qui les a prises et quand, envoi au tailleur | **Nouveau, terminé** |
| **« Je n'ai pas de mètre ruban »** : ficelle + feuille A4, vêtement à plat, rendez-vous en un message | **Nouveau, terminé** |
| **Calculateur « J'ai déjà mon tissu »** : métrage, yards, pagnes, façon indicative, demande de devis | **Nouveau, terminé** |
| **Le tissu en vrai** sur la fiche article (épaisseur, transparence, entretien) et règles de retour | **Nouveau, terminé** |
| **Filtre « Pour mon événement le… »** : articles en stock et zones livrées à temps | **Nouveau, terminé** |
| **Aide à l'installation sur iPhone** | **Nouveau, terminé** |
| Espace admin : articles, patron 3D et tissu, looks, mannequins | Terminé, mais local |
| Base de données : catalogue, stock par taille, commandes, promos, avis | Écrite et testée |
| **Base de données des ateliers et du sur-mesure** : inscription, équipe et rôles, déménagement à date d'effet, fermetures, ateliers proches, bon validé avant la coupe, acompte avant la coupe, photo du tissu, étapes, lien de suivi, cadeau sans prix, capacité, commandes de groupe, tenues non retirées, anti-fraude | **Nouveau : écrite et testée (48 tests sur 48 réussis)**, pas encore en ligne |
| **Bon de commande de l'atelier + lien de suivi** (`#atelier`) : mesures, prix, acompte, dates, validation par la cliente, étapes dans l'ordre, photo du tissu et acompte exigés avant la coupe, commande figée après la coupe | **Nouveau, terminé** (version par lien, sans base en ligne) |
| **Commande cadeau** : lien sans prix pour la personne qui reçoit, partage de sa position pour la livraison | **Nouveau, terminé** |
| **Commande de groupe simple** : l'organisateur crée le groupe, partage le lien, chacun envoie sa fiche de mesures, suivi des paiements et relances, récapitulatif pour l'atelier | **Nouveau, terminé** |
| **« Devenir atelier partenaire »** (`#partenaire`) : inscription complète en 6 blocs, position GPS, brouillon, envoi par WhatsApp | **Nouveau, terminé** |
| **Filtre « Tenue couvrante »** dans la collection | **Nouveau, terminé** (renseigné pour les articles photo, déduit pour les autres) |
| **Règles du sur-mesure et projet de conditions d'utilisation** (page Infos) | **Nouveau : projets de textes**, à faire relire par un juriste |
| **Calendrier des fêtes** dans le Styliste : prochaines fêtes, date limite pour commander en sur-mesure ou en prêt-à-porter | **Nouveau, terminé** |
| Analyse des besoins du marché | Faite (ce document et `ANALYSE-BESOINS.md`) |

## Glossaire

| Terme | Ce que ça veut dire |
| --- | --- |
| Acompte | Partie du prix payée à la commande, avant la coupe |
| Admin (espace admin) | Partie réservée à la boutique pour gérer articles, stock, looks, commandes |
| AR (réalité augmentée) | Image ajoutée en direct sur la vidéo de la caméra |
| Atelier | Le lieu, et le compte, du tailleur ou de la couturière |
| Base de données | Le registre central : articles, stock, commandes, comptes, ateliers |
| Bon de commande | Récapitulatif (modèle, mesures, prix, dates) que le client valide avant la coupe |
| Carnet de mesures | Fiche des mensurations du client, saisie une fois, réutilisée partout |
| Coupe | Le moment où le tissu est découpé : après, le modèle ne peut plus changer |
| Date d'effet | Date à partir de laquelle une nouvelle adresse d'atelier s'applique |
| Essai IA (rendu) | Photo réaliste générée par l'IA, ≈ 43 FCFA |
| FASHN | Service d'IA payant qui habille une personne sur photo |
| Lien de suivi | Lien secret qui montre l'avancement d'une commande, sans compte |
| Mon espace | Partie de l'application qui réunit mesures, commandes, favoris et outils du client |
| Pass client | Essais IA achetés par un client, déduits de sa prochaine commande |
| Patron 3D | Forme de vêtement en 3D sur laquelle on pose la photo d'un tissu |
| Plateforme | Le service commun qui héberge boutiques et ateliers |
| PWA (site installable) | Site qui s'installe sur l'écran d'accueil comme une application |
| Relais | Petit serveur qui cache la clé de l'IA et compte les essais |
| Service de paiement | Société qui encaisse le Mobile Money et la carte pour la plateforme |
| Supabase | Service qui héberge la base de données et gère la connexion des comptes |
| Yard, pagne, complet | Unités des vendeurs de tissu : 1 yard ≈ 0,91 m ; un pagne = 2 yards ; un complet = 6 yards |

## Ce qui n'est pas encore fait, et pourquoi

Tout ce qui pouvait être construit **sans serveur en ligne, sans partenaire et sans décision de ta part** a été fait. Le reste dépend de l'un de ces trois éléments.

### En attente de la base de données en ligne (ta décision A, B ou C sur Supabase)

| Élément | Pourquoi ce n'est pas encore fait |
| --- | --- |
| Compte client par numéro + code | Il faut un serveur pour vérifier le code et garder les données ; l'envoi des codes par SMS ou WhatsApp est un service payant à brancher |
| Synchronisation automatique du sur-mesure suivi | Les écrans existent déjà en version « lien » : chaque mise à jour est un nouveau lien envoyé par WhatsApp. Avec la base en ligne, le même lien se mettra à jour tout seul |
| Annuaire des ateliers, déménagement, fermetures | L'inscription est faite (envoyée par WhatsApp) ; l'annuaire public demande que ces informations soient visibles par tous |
| Commandes de groupe partagées en direct | La version simple existe (fiches envoyées à l'organisateur) ; pour que tous voient la même liste, il faut la base en ligne |
| Admin en ligne et multi-boutiques | Aujourd'hui l'admin enregistre dans le navigateur de la personne qui l'utilise |
| Transfert automatique de « Mon espace » vers le compte | Dépend du compte |

### En attente d'un partenaire ou d'un service payant

| Élément | Pourquoi |
| --- | --- |
| Paiement intégré Mobile Money (acompte, solde, Pass, abonnements) | Il faut une **entreprise déclarée**, un contrat avec un service de paiement et ses clés d'accès ; le choix dépend du pays |
| Messages WhatsApp automatiques à chaque étape | WhatsApp Business API : validation par Meta et coût par conversation |
| Essayage IA réel (FASHN) derrière le relais | Clé payante à créer et à ranger comme secret ; l'IA de test interdit l'usage commercial |
| Livraison par des livreurs partenaires et points de retrait | Partenariats à négocier sur le terrain |
| Vérification d'identité des ateliers | Stockage sécurisé des pièces d'identité, procédure de contrôle, respect de la loi sur les données |

### En attente de vrais ateliers et de vrais clients

| Élément | Pourquoi |
| --- | --- |
| Carte des ateliers proches | Une carte vide n'aurait aucun intérêt : elle viendra avec les premiers ateliers inscrits. La recherche par distance est déjà prête dans la base |
| Avis vérifiés | Il faut de vraies commandes passées par la plateforme |
| Photos du stock de la boutique | La vitrine n'affiche plus que de vraies photos, mais 15 sont des illustrations libres de droit (créditées) : seule la boutique peut photographier ce qu'elle vend vraiment |
| Prix de façon réels | Les prix du calculateur sont indicatifs (`src/data/boutique.json`) et doivent être fixés par chaque atelier |
| Test sur le terrain | À organiser avec 2 ou 3 ateliers : c'est une action humaine |

### Tes décisions et démarches

| Élément | Pourquoi |
| --- | --- |
| Statut légal, démarches auprès de la CNPDCP, dépôt de marque à l'OAPI, relecture des textes | Démarches officielles à faire par toi ; les projets de conditions d'utilisation, de règles du sur-mesure et de confidentialité sont prêts dans la page Infos, à faire relire par un juriste |
| Nom du projet | Choix de marque à faire avant le lancement public |
| Publication du site (GitHub Pages) et numéro WhatsApp de la boutique | Réglages à activer de ton côté |
| Décisions de la partie 5 (commission, acompte, délai de retrait, ville de départ…) | Choix d'entreprise |

### Volontairement remis à plus tard

| Élément | Pourquoi |
| --- | --- |
| Diaspora (prix en euros, envoi à l'étranger) | Mis de côté à ta demande |
| Avatars enfants et morphologies plus variées | Gros travail de modélisation 3D ; à faire après la validation du sur-mesure |
| Fiche « le tissu en vrai » saisie par la boutique, avec vidéo | Aujourd'hui déduite automatiquement de la matière ; la saisie et les vidéos viendront avec l'admin en ligne |
| Location, seconde main, vendeurs de tissus | Nouveaux métiers à ajouter une fois le cœur validé |
| Estimation des mesures par photo | Peu fiable aujourd'hui ; la mesure par la caméra existe déjà comme point de départ |
| Vocal et langues locales | Après les premiers retours des utilisateurs |
