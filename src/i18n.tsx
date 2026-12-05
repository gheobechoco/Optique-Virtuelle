import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

/**
 * Traduction FR / EN de l'interface. Les contenus du catalogue (noms, descriptions)
 * restent dans la langue saisie par la boutique.
 */
export type Lang = 'fr' | 'en';

const FR = {
  // navigation
  'nav.defile': 'Défilé', 'nav.cabine': 'Cabine', 'nav.shop': 'Collection', 'nav.ar': 'Miroir AR', 'nav.ai': 'Essayage IA',
  'nav.admin': 'Espace admin', 'nav.cart': 'Panier ({n})', 'nav.loading': 'Ouverture de la cabine…', 'nav.add': 'Ajouter',
  'pref.theme': 'Thème', 'pref.theme.system': 'Automatique', 'pref.theme.light': 'Clair', 'pref.theme.dark': 'Sombre', 'pref.lang': 'Langue',
  // catégories
  'cat.top': 'Haut', 'cat.top.pl': 'Hauts', 'cat.bottom': 'Bas', 'cat.bottom.pl': 'Pantalons & jupes', 'cat.dress': 'Robe', 'cat.dress.pl': 'Robes',
  'cat.outfit': 'Ensemble', 'cat.outfit.pl': 'Tailleurs & ensembles', 'cat.shoes': 'Chaussures', 'cat.shoes.pl': 'Chaussures',
  'cat.accessory': 'Accessoire', 'cat.accessory.pl': 'Accessoires', 'cat.all': 'Tout', 'cat.allSee': 'Tout voir',
  'gender.female': 'Femme', 'gender.male': 'Homme',
  // commun
  'common.addToCart': 'Ajouter {name} au panier', 'common.outOfStock': 'Rupture', 'common.promo': 'Promo', 'common.sizes': 'Tailles',
  'common.close': 'Fermer', 'common.pieces': '{n} pièce|{n} pièces', 'common.lowStock': 'Plus que {n}',
  // collection
  'shop.eyebrow': 'Collection Racines · 2026', 'shop.title': 'Essayez avant d’aimer.',
  'shop.intro': 'Chaque pièce existe en 3D : enfilez-la sur un mannequin réaliste, voyez-la sur vous en réalité augmentée ou sur votre photo grâce à l’IA.',
  'shop.try3d': 'Essayer {name} en 3D', 'shop.looks': 'Looks de la boutique', 'shop.addLook': 'Ajouter le look', 'shop.view3d': 'Voir en 3D',
  'shop.fineprint': 'Vêtements, avatars et textures : bibliothèque libre de droits (CC0) de la communauté MakeHuman, assemblée avec Blender.',
  'shop.new': 'Nouveau',
  // panier
  'cart.title': 'Panier', 'cart.empty': 'Votre panier est vide.', 'cart.total': 'Total', 'cart.checkout': 'Commander',
  'cart.checkoutSoon': 'Branchez ici votre paiement (Stripe Checkout, Mobile Money…).', 'cart.removeOne': 'Retirer un', 'cart.addOne': 'Ajouter un',
  // défilé
  'rw.intro': 'Imprimés bogolan, wax, kente et adire, portés par Amara et Kofi. Faites défiler les looks et ajoutez les pièces à votre panier.',
  'rw.look': 'Look {n}', 'rw.try3d': 'Essayer en 3D', 'rw.share': 'Partager ce look', 'rw.all': 'Tout le look', 'rw.prev': 'Look précédent',
  'rw.next': 'Look suivant', 'rw.like': 'Ajouter aux favoris', 'rw.pieces': 'Pièces du look',
  // cabine
  'dr.title': 'Cabine', 'dr.looks': 'Looks', 'dr.myDressing': 'Mon dressing', 'dr.wear': 'Porter cette tenue', 'dr.addOutfit': 'Ajouter la tenue au panier',
  'dr.delete': 'Supprimer la tenue', 'dr.yourLook': 'Votre look', 'dr.preparing': 'Préparation de {name}…',
  'view.full': 'Silhouette', 'view.top': 'Buste', 'view.bottom': 'Bas', 'view.face': 'Visage', 'dr.framing': 'Changer de cadrage',
  'dr.spin': 'Rotation 360°', 'dr.stopSpin': 'Arrêter la rotation', 'dr.share': 'Partager le look',
  'amb.studio': 'Studio', 'amb.jour': 'Lumière du jour', 'amb.soiree': 'Soirée', 'dr.ambiance': 'Changer d’ambiance',
  'dr.hint': 'Glissez pour tourner · double-cliquez sur le tissu pour zoomer', 'dr.overview': 'Vue d’ensemble',
  'dr.saved': 'Tenue ajoutée à votre dressing', 'dr.photoSaved': 'Photo du look enregistrée', 'dr.save': 'Enregistrer la tenue',
  'dr.mySize': 'Ma taille', 'dr.addLook': 'Ajouter le look', 'dr.added': 'Ajouté', 'dr.remove': 'Retirer {name}',
  'dr.complete': 'Complétez le look', 'dr.tryName': 'Essayer {name}', 'dr.allCollection': 'Toute la collection', 'dr.nPieces': '{n} pièces',
  'dr.cart': 'Panier', 'dr.ai': 'IA', 'dr.aiTitle': 'Essayage photo IA', 'dr.seeOnMe': 'Voir sur moi (miroir AR)',
  'dr.myLook': 'Mon look', 'dr.shareText': '{title} — essayé dans la cabine Optique Virtuelle', 'dr.prevLook': 'Look précédent', 'dr.nextLook': 'Look suivant',
  // taille
  'size.title': 'Trouver ma taille', 'size.intro': 'Taille et poids suffisent pour une estimation ; ajoutez vos tours pour plus de précision.',
  'size.height': 'Taille', 'size.weight': 'Poids', 'size.chest': 'Tour de poitrine', 'size.waist': 'Tour de taille', 'size.hips': 'Tour de hanches',
  'size.top': 'Haut', 'size.bottom': 'Bas', 'size.need': 'Renseignez au moins votre taille et votre poids.', 'size.use': 'Utiliser ce conseil',
  'size.private': 'Vos mesures restent sur cet appareil.', 'size.note.gap': 'Haut et bas très différents : privilégiez les pièces séparées plutôt que les ensembles.',
  'size.note.estimated': 'Estimation à partir de votre taille et de votre poids : mesurez vos tours pour un conseil plus précis.',
  'size.note.between': 'Entre deux tailles ? Prenez la plus grande pour une coupe ample, la plus petite pour une coupe ajustée.',
  // PWA
  'pwa.update': 'Nouvelle version disponible', 'pwa.updateBtn': 'Mettre à jour', 'pwa.install': 'Installer la cabine sur votre écran d’accueil',
  'pwa.installBtn': 'Installer', 'pwa.later': 'Plus tard', 'pwa.ignore': 'Ignorer',
  // AR
  'ar.eyebrow': 'Module C · Réalité augmentée', 'ar.title': 'Miroir magique',
  'ar.intro': 'Placez-vous face à la caméra, à 1,5 – 2 m, buste visible. {name} suit vos mouvements. Tout est calculé sur votre appareil : aucune image n’est envoyée.',
  'ar.loading': 'Chargement du détecteur de posture…', 'ar.start': 'Activer la caméra', 'ar.starting': 'Démarrage…', 'ar.photo': 'Photo', 'ar.stop': 'Arrêter',
  'ar.skeleton': 'Afficher les points de suivi', 'ar.flip': 'Changer de caméra', 'ar.hintShoulders': 'Reculez un peu : épaules non détectées',
  'ar.hintHips': 'Reculez un peu : hanches non détectées', 'ar.denied': 'Accès à la caméra refusé. Autorisez-le dans les réglages du navigateur.',
  'ar.noCamera': 'Aucune caméra détectée sur cet appareil.', 'ar.failed': 'Le détecteur de posture n’a pas pu être chargé. Vérifiez votre connexion puis réessayez.',
  'ar.https': 'Caméra non disponible : ouvrez le site en HTTPS.',
  'ar.mode': 'Mode d’essayage', 'ar.mode3d': 'Vêtement 3D', 'ar.mode2d': 'Photo à plat', 'ar.loading3d': 'Chargement des vêtements 3D…',
  'ar.no3d': 'Pas de version 3D pour cet article : affichage de la photo.', 'ar.outfit3d': 'Tenue portée : {names}',
  'ar.tip3d': 'Bougez librement : le vêtement 3D suit vos épaules, bras, hanches et jambes.',
  // IA
  'ai.eyebrow': 'Module A · IA générative', 'ai.title': 'Essayage photo réaliste',
  'ai.intro': 'Choisissez une photo en pied, face caméra : l’IA IDM-VTON habille la personne avec {name}.',
  'ai.topsOnly': 'L’espace IA gratuit est optimisé pour les hauts : pour une robe ou un bas, le rendu peut varier.',
  'ai.model': 'Mannequin', 'ai.garment': 'Vêtement', 'ai.uploadFull': 'Importez une photo en pied', 'ai.photo': 'Photo', 'ai.selfie': 'Selfie',
  'ai.aiModel': 'Mannequin IA', 'ai.otherVisual': 'Autre visuel', 'ai.try': 'Essayer cette tenue', 'ai.needPhoto': 'Ajoutez d’abord une photo',
  'ai.results': 'Vos essayages', 'ai.settings': 'Réglages IA',
  'ai.fineprint': 'Service gratuit fourni par un espace public Hugging Face : temps d’attente et quotas variables. Les photos sont envoyées à ce service uniquement au clic sur « Essayer ».',
  'ai.prep': 'Préparation des images…', 'ai.connect': 'Connexion au serveur IA gratuit…', 'ai.queue': 'En file d’attente{pos}…',
  'ai.queuePos': ' — position {n} dans la file', 'ai.generating': 'Génération de l’essayage (15 à 60 s)…',
  'ai.quota': 'Quota GPU gratuit épuisé pour le moment. Réessayez plus tard ou ajoutez un jeton Hugging Face dans les réglages.',
  'ai.unavailable': 'Le serveur IA public est indisponible ou saturé ({raw}). Réessayez dans quelques instants.',
  'ai.download': 'Télécharger', 'ai.person': 'Personne à habiller', 'ai.tryOnOf': 'Essayage {name}', 'ai.selfieTitle': 'Prendre une photo',
  'ai.selfieHint': 'Reculez pour être visible de la tête aux hanches au minimum.', 'ai.selfieBtn': 'Photo dans 3 s',
  'ai.camError': 'Caméra inaccessible : autorisez-la dans votre navigateur (HTTPS requis).',
  // admin
  'adm.title': 'Espace administrateur', 'adm.back': 'Retour à la boutique', 'adm.logout': 'Déconnexion', 'adm.pin': 'Code PIN administrateur',
  'adm.enter': 'Entrer', 'adm.badPin': 'Code incorrect', 'adm.pinNote': 'Protection locale simple : les données restent sur cet appareil.',
  'adm.tab.dashboard': 'Tableau de bord', 'adm.tab.products': 'Articles', 'adm.tab.looks': 'Looks', 'adm.tab.mannequins': 'Mannequins', 'adm.tab.backup': 'Sauvegarde',
  'adm.kpi.active': 'Articles actifs', 'adm.kpi.low': 'Stock faible (< 3)', 'adm.kpi.drafts': 'Brouillons', 'adm.kpi.value': 'Valeur du stock',
  'adm.top': 'Les plus essayés en cabine', 'adm.noTries': 'Aucun essai pour le moment : ouvrez la cabine et essayez quelques pièces.', 'adm.tries': '{n} essai|{n} essais',
  'adm.lowList': 'Articles à réapprovisionner', 'adm.allGood': 'Aucun stock faible.',
  'adm.new': 'Nouvel article', 'adm.edit': 'Modifier l’article', 'adm.name': 'Nom de l’article', 'adm.price': 'Prix (FCFA)', 'adm.promo': 'Prix promo (FCFA)',
  'adm.description': 'Description', 'adm.composition': 'Composition textile', 'adm.category': 'Catégorie', 'adm.gender': 'Rayon', 'adm.sizes': 'Tailles disponibles',
  'adm.stock': 'Stock', 'adm.status': 'Statut', 'adm.photo': 'Photo du vêtement', 'adm.glb': 'Modèle 3D (.glb, optionnel)', 'adm.save': 'Enregistrer',
  'adm.cancel': 'Annuler', 'adm.preview': 'Aperçu en direct', 'adm.preview3d': 'Aperçu 3D', 'adm.required': 'Nom, prix et photo sont requis.',
  'st.en_stock': 'En stock', 'st.rupture': 'Rupture', 'st.brouillon': 'Brouillon',
  'acat.haut': 'Haut', 'acat.bas': 'Bas', 'acat.robe': 'Robe', 'acat.chaussures': 'Chaussures', 'acat.accessoire': 'Accessoire',
  'adm.search': 'Rechercher un article…', 'adm.source.admin': 'Boutique', 'adm.source.collection': 'Collection 3D',
  'adm.duplicate': 'Dupliquer', 'adm.delete': 'Supprimer', 'adm.confirmDelete': 'Supprimer définitivement « {name} » ?', 'adm.copy': '(copie)',
  'adm.col.article': 'Article', 'adm.col.price': 'Prix', 'adm.col.promo': 'Promo', 'adm.col.stock': 'Stock', 'adm.col.status': 'Statut', 'adm.col.actions': 'Actions',
  'adm.filter.all': 'Tous', 'adm.lookName': 'Nom du look', 'adm.lookCreate': 'Créer le look', 'adm.lookPick': 'Choisissez les pièces du look',
  'adm.lookEmpty': 'Aucun look pour le moment.', 'adm.mannequinName': 'Nom', 'adm.morphology': 'Morphologie', 'adm.mannequinAdd': 'Ajouter le mannequin',
  'adm.mannequinFile': 'Photo ou modèle 3D (.glb)', 'adm.mannequinEmpty': 'Aucun mannequin ajouté.',
  'adm.export': 'Exporter la boutique (.json)', 'adm.import': 'Importer une sauvegarde (.json)', 'adm.demo': 'Charger des articles de démonstration',
  'adm.reset': 'Tout effacer', 'adm.confirmReset': 'Effacer tous les articles, looks, mannequins et statistiques de la boutique ?',
  'adm.backupNote': 'La sauvegarde contient le catalogue et tous les fichiers (photos, modèles 3D) encodés en Base64 : transférez-la vers un autre appareil pour retrouver la boutique.',
  'adm.imported': 'Sauvegarde restaurée', 'adm.exported': 'Sauvegarde téléchargée', 'adm.demoLoaded': 'Articles de démonstration ajoutés',
  'adm.try3d': 'Essayage 3D (cabine et miroir)', 'adm.try3dNote': 'Choisissez le patron 3D le plus proche de la coupe et la photo du tissu à plat : l’article s’essaie aussitôt en 3D, sur le mannequin et devant la caméra.',
  'adm.pattern': 'Patron 3D', 'adm.patternNone': 'Aucun (photo seulement)', 'adm.patternNa': 'Pas de patron pour cette catégorie',
  'adm.fabricPhoto': 'Photo du tissu (sinon : photo de l’article)', 'adm.fabricSet': 'Tissu choisi ✓', 'adm.fabricScale': 'Taille du motif', 'adm.preview3dFabric': 'Aperçu 3D du tissu',
  'dr.mode': 'Mode de la cabine', 'dr.modeReal': 'Réaliste', 'dr.mode3d': '3D',
  'real.dressing': '{who} enfile {piece}…', 'real.prep': 'Préparation des photos…', 'real.generating': 'Habillage par l’IA (20 à 60 s)…',
  'real.queue': 'En file d’attente{pos}…', 'real.failed': 'Le service d’essayage gratuit ne répond pas pour le moment.', 'real.retry': 'Réessayer',
  'real.use3d': 'Voir en 3D', 'real.pickPiece': 'Choisissez un haut pour le voir porté.', 'real.topOnly': 'Le rendu réaliste gratuit habille le haut du corps : voyez « {name} » en 3D.', 'real.before': 'Avant',
  'real.noMannequin': 'Aucun mannequin photo pour ce rayon : ajoutez-en dans l’espace admin.',
  'real.note': 'Photo par IA (IDM-VTON, service gratuit, démonstration) : le haut est porté, le bas reste celui du mannequin. Les essais restent sur cet appareil.',
  'adm.synced': 'Vitrine synchronisée', 'adm.liveHint': 'Ouvrez la boutique dans un autre onglet : chaque modification s’y affiche instantanément.',
  // styliste
  'nav.coach': 'Styliste',
  'adm.fabric': 'Matière principale', 'adm.fabricAuto': 'Automatique (d’après la composition)', 'adm.occasions': 'Occasions idéales',
  'fab.lin': 'Lin', 'fab.coton': 'Coton / wax', 'fab.laine': 'Laine / maille', 'fab.soie': 'Soie / satin / fluide', 'fab.synthetique': 'Synthétique',
  'fab.impermeable': 'Imperméable', 'fab.cuir': 'Cuir / daim',
  'occ.quotidien': 'Quotidien', 'occ.bureau': 'Bureau', 'occ.soiree': 'Soirée', 'occ.ceremonie': 'Cérémonie / mariage', 'occ.sport': 'Sport', 'occ.voyage': 'Voyage',
  'coach.eyebrow': 'Styliste · météo & agenda', 'coach.title': 'Votre tenue, selon le ciel et votre programme',
  'coach.city': 'Ville', 'coach.locate': 'Me localiser', 'coach.locating': 'Localisation…', 'coach.refresh': 'Actualiser la météo',
  'coach.offline': 'Prévisions enregistrées le {date} (hors ligne)', 'coach.error': 'Météo indisponible pour le moment : conseils basés sur une journée type.',
  'coach.geoDenied': 'Localisation refusée : choisissez votre ville.',
  'coach.humidity': 'Humidité {n} %', 'coach.wind': 'Vent {n} km/h', 'coach.rain': 'Pluie {n} %',
  'sky.clear': 'Ensoleillé', 'sky.partly': 'Éclaircies', 'sky.cloudy': 'Nuageux', 'sky.fog': 'Brouillard', 'sky.drizzle': 'Bruine', 'sky.rain': 'Pluie',
  'sky.snow': 'Neige', 'sky.storm': 'Orages',
  'coach.tip.canicule': 'Forte chaleur : lin et coton léger, coupes amples qui laissent circuler l’air, teintes claires. Évitez le polyester.',
  'coach.tip.chaud': 'Il fait chaud : fibres naturelles respirantes (lin, coton, wax) et coupes fluides.',
  'coach.tip.doux': 'Température idéale : coton ou tissu léger, une tenue équilibrée suffit.',
  'coach.tip.frais': 'Temps frais : maille fine, manches longues et jambes couvertes, sans effet volumineux.',
  'coach.tip.froid': 'Froid : règle des 3 couches — base respirante, maille chaude, protection élégante. Couvrez les extrémités.',
  'coach.tip.rain': 'Pluie annoncée : chaussures fermées, évitez le daim et les jupes longueur cheville.',
  'coach.tip.layers': 'Grand écart entre le matin et l’après-midi : superposez des couches fines faciles à retirer.',
  'coach.tip.humid': 'Air humide : privilégiez les coupes amples et les matières qui sèchent vite, évitez les tissus collants.',
  'coach.tip.wind': 'Vent soutenu : évitez les jupes très légères, préférez une coupe près du corps.',
  'coach.occ.tip.quotidien': 'Quotidien : un imprimé fort avec une pièce unie, le confort d’abord.',
  'coach.occ.tip.bureau': 'Bureau : lignes nettes et couleurs sobres ; un imprimé wax sur une seule pièce suffit.',
  'coach.occ.tip.soiree': 'Soirée : une pièce forte (satin, kente, dos nu) et des accessoires sobres.',
  'coach.occ.tip.ceremonie': 'Cérémonie : wax ou kente assortis, longueur midi ou longue ; vérifiez le code couleur de l’événement.',
  'coach.occ.tip.sport': 'Sport : matières qui évacuent la transpiration, coupe près du corps.',
  'coach.occ.tip.voyage': 'Voyage : pièces confortables qui ne se froissent pas et se combinent entre elles.',
  'coach.program': 'Quel est votre programme ?', 'coach.today': 'Aujourd’hui', 'coach.tomorrow': 'Demain',
  'coach.outfitFor': 'Tenue pour {day}', 'coach.see3d': 'Voir sur le mannequin 3D', 'coach.another': 'Autre idée', 'coach.addAll': 'Tout ajouter',
  'coach.wear': 'Je la porte', 'coach.logged': 'Tenue ajoutée à votre journal', 'coach.wornBefore': 'Déjà portée le {date} ({occ})',
  'coach.noOutfit': 'Aucune tenue disponible pour ce rayon.', 'coach.alsoShop': 'Aussi dans la boutique',
  'coach.events': 'Mes événements', 'coach.addEvent': 'Ajouter', 'coach.eventTitle': 'Nom de l’événement', 'coach.eventPlaceholder': 'Mariage de Fatou',
  'coach.noEvents': 'Ajoutez un mariage, un entretien ou un voyage : le Styliste prépare la tenue selon la météo du jour J.',
  'coach.prepare': 'Préparer', 'coach.keep': 'Garder pour {title}', 'coach.kept': 'Tenue gardée pour {title}', 'coach.ready': 'Tenue prête',
  'coach.inDays': 'Dans {n} jour|Dans {n} jours', 'coach.past': 'Passé', 'coach.noForecast': 'Météo disponible 16 jours avant', 'coach.deleteEvent': 'Supprimer l’événement',
  'coach.reminders': 'Rappel la veille', 'coach.remindersOn': 'Rappels activés',
  'coach.remindersNote': 'Le rappel s’affiche quand vous ouvrez l’application la veille de l’événement.',
  'coach.remindTitle': 'Demain : {title}', 'coach.remindBody': 'Votre tenue est prête : essayez-la en 3D.',
  'coach.remindersDenied': 'Notifications bloquées dans le navigateur.',
  'coach.journal': 'Journal de tenues', 'coach.journalEmpty': 'Notez les tenues que vous portez pour ne pas remettre la même au même événement.',
  'coach.mostWorn': 'Pièce la plus portée : {name} ({n} fois)', 'coach.deleteEntry': 'Retirer du journal',
  'coach.stories': 'Conseils express', 'coach.storyCta': 'Voir une tenue adaptée', 'coach.storyNext': 'Conseil suivant',
  'coach.fineprint': 'Météo : Open-Meteo (open-meteo.com, CC BY 4.0). Vos événements et votre journal restent sur cet appareil.',
  'coach.banner': '{city} · {temp}° — {tip}', 'coach.bannerCta': 'Ma tenue du jour',
  'story.heat.t': 'Forte chaleur', 'story.heat.b': 'Lin, gaze de coton et wax laissent respirer la peau. Coupes amples, teintes claires qui renvoient la chaleur. Le polyester garde la chaleur et colle : lisez l’étiquette.',
  'story.rain.t': 'Saison des pluies', 'story.rain.b': 'Chaussures fermées, ourlets au-dessus de la cheville, couleurs plus soutenues qui marquent moins. Le daim n’aime pas l’eau.',
  'story.layers.t': 'Mi-saison', 'story.layers.b': 'Frais le matin, chaud l’après-midi ? Trois couches fines : un haut respirant, une maille légère, une veste facile à plier.',
  'story.office.t': 'Bureau chic', 'story.office.b': 'Une seule pièce imprimée, le reste uni. Lignes nettes, chaussures fermées. Le tailleur se casse avec un t-shirt le vendredi.',
  'story.ceremony.t': 'Mariage & cérémonie', 'story.ceremony.b': 'Wax ou kente, robe midi ou longue. Demandez le code couleur (« aso ebi ») et évitez le blanc s’il est réservé aux mariés.',
  'story.colors.t': 'Associer les couleurs', 'story.colors.b': 'Imprimé fort + pièce unie reprenant une de ses couleurs. Deux imprimés ? Gardez une couleur commune et variez la taille des motifs.',
  'story.winter.t': 'Hiver en Europe', 'story.winter.b': 'Sous-couche fine, maille en laine, manteau long structuré. Le wax se porte aussi l’hiver, sur un col roulé.',
};

type Key = keyof typeof FR;

const EN: Record<Key, string> = {
  'nav.defile': 'Runway', 'nav.cabine': 'Fitting room', 'nav.shop': 'Collection', 'nav.ar': 'AR mirror', 'nav.ai': 'AI try-on',
  'nav.admin': 'Admin', 'nav.cart': 'Cart ({n})', 'nav.loading': 'Opening the fitting room…', 'nav.add': 'Add',
  'pref.theme': 'Theme', 'pref.theme.system': 'Automatic', 'pref.theme.light': 'Light', 'pref.theme.dark': 'Dark', 'pref.lang': 'Language',
  'cat.top': 'Top', 'cat.top.pl': 'Tops', 'cat.bottom': 'Bottom', 'cat.bottom.pl': 'Trousers & skirts', 'cat.dress': 'Dress', 'cat.dress.pl': 'Dresses',
  'cat.outfit': 'Set', 'cat.outfit.pl': 'Suits & sets', 'cat.shoes': 'Shoes', 'cat.shoes.pl': 'Shoes',
  'cat.accessory': 'Accessory', 'cat.accessory.pl': 'Accessories', 'cat.all': 'All', 'cat.allSee': 'View all',
  'gender.female': 'Women', 'gender.male': 'Men',
  'common.addToCart': 'Add {name} to cart', 'common.outOfStock': 'Sold out', 'common.promo': 'Sale', 'common.sizes': 'Sizes',
  'common.close': 'Close', 'common.pieces': '{n} piece|{n} pieces', 'common.lowStock': 'Only {n} left',
  'shop.eyebrow': 'Racines collection · 2026', 'shop.title': 'Try before you love.',
  'shop.intro': 'Every piece exists in 3D: put it on a realistic model, see it on yourself in augmented reality or on your photo with AI.',
  'shop.try3d': 'Try {name} in 3D', 'shop.looks': 'Shop looks', 'shop.addLook': 'Add the look', 'shop.view3d': 'View in 3D',
  'shop.fineprint': 'Garments, avatars and textures: royalty-free (CC0) library from the MakeHuman community, assembled with Blender.',
  'shop.new': 'New',
  'cart.title': 'Cart', 'cart.empty': 'Your cart is empty.', 'cart.total': 'Total', 'cart.checkout': 'Checkout',
  'cart.checkoutSoon': 'Connect your payment here (Stripe Checkout, Mobile Money…).', 'cart.removeOne': 'Remove one', 'cart.addOne': 'Add one',
  'rw.intro': 'Bogolan, wax, kente and adire prints, worn by Amara and Kofi. Scroll through the looks and add pieces to your cart.',
  'rw.look': 'Look {n}', 'rw.try3d': 'Try in 3D', 'rw.share': 'Share this look', 'rw.all': 'The whole look', 'rw.prev': 'Previous look',
  'rw.next': 'Next look', 'rw.like': 'Add to favourites', 'rw.pieces': 'Pieces of the look',
  'dr.title': 'Fitting room', 'dr.looks': 'Looks', 'dr.myDressing': 'My wardrobe', 'dr.wear': 'Wear this outfit', 'dr.addOutfit': 'Add outfit to cart',
  'dr.delete': 'Delete outfit', 'dr.yourLook': 'Your look', 'dr.preparing': 'Getting {name} ready…',
  'view.full': 'Full body', 'view.top': 'Upper body', 'view.bottom': 'Lower body', 'view.face': 'Face', 'dr.framing': 'Change framing',
  'dr.spin': '360° spin', 'dr.stopSpin': 'Stop spinning', 'dr.share': 'Share the look',
  'amb.studio': 'Studio', 'amb.jour': 'Daylight', 'amb.soiree': 'Evening', 'dr.ambiance': 'Change lighting',
  'dr.hint': 'Drag to rotate · double-click the fabric to zoom', 'dr.overview': 'Overview',
  'dr.saved': 'Outfit added to your wardrobe', 'dr.photoSaved': 'Look photo saved', 'dr.save': 'Save outfit',
  'dr.mySize': 'My size', 'dr.addLook': 'Add the look', 'dr.added': 'Added', 'dr.remove': 'Remove {name}',
  'dr.complete': 'Complete the look', 'dr.tryName': 'Try {name}', 'dr.allCollection': 'The whole collection', 'dr.nPieces': '{n} pieces',
  'dr.cart': 'Cart', 'dr.ai': 'AI', 'dr.aiTitle': 'AI photo try-on', 'dr.seeOnMe': 'See it on me (AR mirror)',
  'dr.myLook': 'My look', 'dr.shareText': '{title} — tried on in the Optique Virtuelle fitting room', 'dr.prevLook': 'Previous look', 'dr.nextLook': 'Next look',
  'size.title': 'Find my size', 'size.intro': 'Height and weight give an estimate; add your measurements for more accuracy.',
  'size.height': 'Height', 'size.weight': 'Weight', 'size.chest': 'Chest', 'size.waist': 'Waist', 'size.hips': 'Hips',
  'size.top': 'Top', 'size.bottom': 'Bottom', 'size.need': 'Enter at least your height and weight.', 'size.use': 'Use this advice',
  'size.private': 'Your measurements stay on this device.', 'size.note.gap': 'Very different top and bottom sizes: prefer separates over sets.',
  'size.note.estimated': 'Estimated from your height and weight: measure yourself for more precise advice.',
  'size.note.between': 'Between two sizes? Go up for a relaxed fit, down for a closer fit.',
  'pwa.update': 'New version available', 'pwa.updateBtn': 'Update', 'pwa.install': 'Install the fitting room on your home screen',
  'pwa.installBtn': 'Install', 'pwa.later': 'Later', 'pwa.ignore': 'Dismiss',
  'ar.eyebrow': 'Module C · Augmented reality', 'ar.title': 'Magic mirror',
  'ar.intro': 'Stand facing the camera, 1.5 – 2 m away, upper body visible. {name} follows your movements. Everything runs on your device: no image is sent.',
  'ar.loading': 'Loading the pose detector…', 'ar.start': 'Turn on the camera', 'ar.starting': 'Starting…', 'ar.photo': 'Photo', 'ar.stop': 'Stop',
  'ar.skeleton': 'Show tracking points', 'ar.flip': 'Switch camera', 'ar.hintShoulders': 'Step back a little: shoulders not detected',
  'ar.hintHips': 'Step back a little: hips not detected', 'ar.denied': 'Camera access denied. Allow it in your browser settings.',
  'ar.noCamera': 'No camera found on this device.', 'ar.failed': 'The pose detector could not be loaded. Check your connection and try again.',
  'ar.https': 'Camera unavailable: open the site over HTTPS.',
  'ar.mode': 'Try-on mode', 'ar.mode3d': '3D garment', 'ar.mode2d': 'Flat photo', 'ar.loading3d': 'Loading 3D garments…',
  'ar.no3d': 'No 3D version for this item: showing the photo.', 'ar.outfit3d': 'Wearing: {names}',
  'ar.tip3d': 'Move freely: the 3D garment follows your shoulders, arms, hips and legs.',
  'ai.eyebrow': 'Module A · Generative AI', 'ai.title': 'Realistic photo try-on',
  'ai.intro': 'Pick a full-length photo facing the camera: the IDM-VTON AI dresses the person in {name}.',
  'ai.topsOnly': 'The free AI space is optimised for tops: for a dress or bottoms, results may vary.',
  'ai.model': 'Model', 'ai.garment': 'Garment', 'ai.uploadFull': 'Upload a full-length photo', 'ai.photo': 'Photo', 'ai.selfie': 'Selfie',
  'ai.aiModel': 'AI model', 'ai.otherVisual': 'Other image', 'ai.try': 'Try this outfit', 'ai.needPhoto': 'Add a photo first',
  'ai.results': 'Your try-ons', 'ai.settings': 'AI settings',
  'ai.fineprint': 'Free service provided by a public Hugging Face space: waiting times and quotas vary. Photos are sent to this service only when you click “Try”.',
  'ai.prep': 'Preparing images…', 'ai.connect': 'Connecting to the free AI server…', 'ai.queue': 'In the queue{pos}…',
  'ai.queuePos': ' — position {n}', 'ai.generating': 'Generating the try-on (15 to 60 s)…',
  'ai.quota': 'Free GPU quota used up for now. Try again later or add a Hugging Face token in the settings.',
  'ai.unavailable': 'The public AI server is unavailable or busy ({raw}). Try again in a moment.',
  'ai.download': 'Download', 'ai.person': 'Person to dress', 'ai.tryOnOf': '{name} try-on', 'ai.selfieTitle': 'Take a photo',
  'ai.selfieHint': 'Step back so you are visible at least from head to hips.', 'ai.selfieBtn': 'Photo in 3 s',
  'ai.camError': 'Camera unavailable: allow it in your browser (HTTPS required).',
  'adm.title': 'Admin area', 'adm.back': 'Back to the shop', 'adm.logout': 'Log out', 'adm.pin': 'Admin PIN code',
  'adm.enter': 'Enter', 'adm.badPin': 'Wrong code', 'adm.pinNote': 'Simple local protection: data stays on this device.',
  'adm.tab.dashboard': 'Dashboard', 'adm.tab.products': 'Products', 'adm.tab.looks': 'Looks', 'adm.tab.mannequins': 'Models', 'adm.tab.backup': 'Backup',
  'adm.kpi.active': 'Active products', 'adm.kpi.low': 'Low stock (< 3)', 'adm.kpi.drafts': 'Drafts', 'adm.kpi.value': 'Stock value',
  'adm.top': 'Most tried in the fitting room', 'adm.noTries': 'No try-ons yet: open the fitting room and try a few pieces.', 'adm.tries': '{n} try-on|{n} try-ons',
  'adm.lowList': 'Products to restock', 'adm.allGood': 'No low stock.',
  'adm.new': 'New product', 'adm.edit': 'Edit product', 'adm.name': 'Product name', 'adm.price': 'Price (FCFA)', 'adm.promo': 'Sale price (FCFA)',
  'adm.description': 'Description', 'adm.composition': 'Fabric composition', 'adm.category': 'Category', 'adm.gender': 'Department', 'adm.sizes': 'Available sizes',
  'adm.stock': 'Stock', 'adm.status': 'Status', 'adm.photo': 'Garment photo', 'adm.glb': '3D model (.glb, optional)', 'adm.save': 'Save',
  'adm.cancel': 'Cancel', 'adm.preview': 'Live preview', 'adm.preview3d': '3D preview', 'adm.required': 'Name, price and photo are required.',
  'st.en_stock': 'In stock', 'st.rupture': 'Sold out', 'st.brouillon': 'Draft',
  'acat.haut': 'Top', 'acat.bas': 'Bottom', 'acat.robe': 'Dress', 'acat.chaussures': 'Shoes', 'acat.accessoire': 'Accessory',
  'adm.search': 'Search products…', 'adm.source.admin': 'Shop', 'adm.source.collection': '3D collection',
  'adm.duplicate': 'Duplicate', 'adm.delete': 'Delete', 'adm.confirmDelete': 'Permanently delete “{name}”?', 'adm.copy': '(copy)',
  'adm.col.article': 'Product', 'adm.col.price': 'Price', 'adm.col.promo': 'Sale', 'adm.col.stock': 'Stock', 'adm.col.status': 'Status', 'adm.col.actions': 'Actions',
  'adm.filter.all': 'All', 'adm.lookName': 'Look name', 'adm.lookCreate': 'Create look', 'adm.lookPick': 'Pick the pieces of the look',
  'adm.lookEmpty': 'No looks yet.', 'adm.mannequinName': 'Name', 'adm.morphology': 'Body type', 'adm.mannequinAdd': 'Add model',
  'adm.mannequinFile': 'Photo or 3D model (.glb)', 'adm.mannequinEmpty': 'No models added.',
  'adm.export': 'Export the shop (.json)', 'adm.import': 'Import a backup (.json)', 'adm.demo': 'Load demo products',
  'adm.reset': 'Erase everything', 'adm.confirmReset': 'Erase all products, looks, models and statistics of the shop?',
  'adm.backupNote': 'The backup contains the catalogue and all files (photos, 3D models) encoded in Base64: transfer it to another device to restore the shop.',
  'adm.imported': 'Backup restored', 'adm.exported': 'Backup downloaded', 'adm.demoLoaded': 'Demo products added',
  'adm.try3d': '3D try-on (fitting room and mirror)', 'adm.try3dNote': 'Pick the 3D pattern closest to the cut and a flat photo of the fabric: the item can be tried on in 3D right away, on the model and in front of the camera.',
  'adm.pattern': '3D pattern', 'adm.patternNone': 'None (photo only)', 'adm.patternNa': 'No pattern for this category',
  'adm.fabricPhoto': 'Fabric photo (otherwise: item photo)', 'adm.fabricSet': 'Fabric selected ✓', 'adm.fabricScale': 'Pattern size', 'adm.preview3dFabric': '3D fabric preview',
  'dr.mode': 'Fitting room mode', 'dr.modeReal': 'Realistic', 'dr.mode3d': '3D',
  'real.dressing': '{who} is putting on {piece}…', 'real.prep': 'Preparing the photos…', 'real.generating': 'AI dressing (20 to 60 s)…',
  'real.queue': 'In the queue{pos}…', 'real.failed': 'The free try-on service is not responding right now.', 'real.retry': 'Try again',
  'real.use3d': 'See in 3D', 'real.pickPiece': 'Pick a top to see it worn.', 'real.topOnly': 'The free realistic render dresses the upper body only: see “{name}” in 3D.', 'real.before': 'Before',
  'real.noMannequin': 'No photo model for this department: add some in the admin area.',
  'real.note': 'AI photo (IDM-VTON, free service, demo): the top is worn, the bottom stays the model’s own. Try-ons stay on this device.',
  'adm.synced': 'Storefront synced', 'adm.liveHint': 'Open the shop in another tab: every change shows up there instantly.',
  'nav.coach': 'Stylist',
  'adm.fabric': 'Main fabric', 'adm.fabricAuto': 'Automatic (from composition)', 'adm.occasions': 'Best occasions',
  'fab.lin': 'Linen', 'fab.coton': 'Cotton / wax', 'fab.laine': 'Wool / knit', 'fab.soie': 'Silk / satin / fluid', 'fab.synthetique': 'Synthetic',
  'fab.impermeable': 'Waterproof', 'fab.cuir': 'Leather / suede',
  'occ.quotidien': 'Everyday', 'occ.bureau': 'Office', 'occ.soiree': 'Evening', 'occ.ceremonie': 'Ceremony / wedding', 'occ.sport': 'Sport', 'occ.voyage': 'Travel',
  'coach.eyebrow': 'Stylist · weather & agenda', 'coach.title': 'Your outfit, based on the sky and your plans',
  'coach.city': 'City', 'coach.locate': 'Locate me', 'coach.locating': 'Locating…', 'coach.refresh': 'Refresh weather',
  'coach.offline': 'Forecast saved on {date} (offline)', 'coach.error': 'Weather unavailable right now: advice based on a typical day.',
  'coach.geoDenied': 'Location refused: pick your city.',
  'coach.humidity': 'Humidity {n}%', 'coach.wind': 'Wind {n} km/h', 'coach.rain': 'Rain {n}%',
  'sky.clear': 'Sunny', 'sky.partly': 'Partly cloudy', 'sky.cloudy': 'Cloudy', 'sky.fog': 'Fog', 'sky.drizzle': 'Drizzle', 'sky.rain': 'Rain',
  'sky.snow': 'Snow', 'sky.storm': 'Storms',
  'coach.tip.canicule': 'Heatwave: linen and light cotton, loose cuts that let air flow, light colours. Avoid polyester.',
  'coach.tip.chaud': 'It’s hot: breathable natural fibres (linen, cotton, wax) and fluid cuts.',
  'coach.tip.doux': 'Ideal temperature: cotton or a light fabric, a balanced outfit is enough.',
  'coach.tip.frais': 'Cool weather: fine knit, long sleeves and covered legs, without bulk.',
  'coach.tip.froid': 'Cold: the 3-layer rule — breathable base, warm knit, elegant outer layer. Cover your extremities.',
  'coach.tip.rain': 'Rain expected: closed shoes, avoid suede and ankle-length skirts.',
  'coach.tip.layers': 'Big gap between morning and afternoon: wear thin layers that are easy to take off.',
  'coach.tip.humid': 'Humid air: favour loose cuts and quick-drying fabrics, avoid clingy ones.',
  'coach.tip.wind': 'Strong wind: avoid very light skirts, prefer a closer fit.',
  'coach.occ.tip.quotidien': 'Everyday: one bold print with a plain piece, comfort first.',
  'coach.occ.tip.bureau': 'Office: clean lines and sober colours; a wax print on a single piece is enough.',
  'coach.occ.tip.soiree': 'Evening: one statement piece (satin, kente, open back) and simple accessories.',
  'coach.occ.tip.ceremonie': 'Ceremony: matching wax or kente, midi or long length; check the event’s colour code.',
  'coach.occ.tip.sport': 'Sport: sweat-wicking fabrics, close fit.',
  'coach.occ.tip.voyage': 'Travel: comfortable pieces that don’t crease and mix together.',
  'coach.program': 'What are your plans?', 'coach.today': 'Today', 'coach.tomorrow': 'Tomorrow',
  'coach.outfitFor': 'Outfit for {day}', 'coach.see3d': 'See it on the 3D model', 'coach.another': 'Another idea', 'coach.addAll': 'Add all',
  'coach.wear': 'I’m wearing it', 'coach.logged': 'Outfit added to your journal', 'coach.wornBefore': 'Already worn on {date} ({occ})',
  'coach.noOutfit': 'No outfit available in this department.', 'coach.alsoShop': 'Also in the shop',
  'coach.events': 'My events', 'coach.addEvent': 'Add', 'coach.eventTitle': 'Event name', 'coach.eventPlaceholder': 'Fatou’s wedding',
  'coach.noEvents': 'Add a wedding, an interview or a trip: the Stylist prepares the outfit for the weather on the day.',
  'coach.prepare': 'Prepare', 'coach.keep': 'Keep for {title}', 'coach.kept': 'Outfit kept for {title}', 'coach.ready': 'Outfit ready',
  'coach.inDays': 'In {n} day|In {n} days', 'coach.past': 'Past', 'coach.noForecast': 'Weather available 16 days ahead', 'coach.deleteEvent': 'Delete event',
  'coach.reminders': 'Reminder the day before', 'coach.remindersOn': 'Reminders on',
  'coach.remindersNote': 'The reminder shows when you open the app the day before the event.',
  'coach.remindTitle': 'Tomorrow: {title}', 'coach.remindBody': 'Your outfit is ready: try it on in 3D.',
  'coach.remindersDenied': 'Notifications are blocked in the browser.',
  'coach.journal': 'Outfit journal', 'coach.journalEmpty': 'Log the outfits you wear so you never repeat one at the same event.',
  'coach.mostWorn': 'Most worn piece: {name} ({n} times)', 'coach.deleteEntry': 'Remove from journal',
  'coach.stories': 'Quick tips', 'coach.storyCta': 'See a matching outfit', 'coach.storyNext': 'Next tip',
  'coach.fineprint': 'Weather: Open-Meteo (open-meteo.com, CC BY 4.0). Your events and journal stay on this device.',
  'coach.banner': '{city} · {temp}° — {tip}', 'coach.bannerCta': 'My outfit today',
  'story.heat.t': 'Heatwave', 'story.heat.b': 'Linen, cotton gauze and wax let your skin breathe. Loose cuts, light colours that reflect heat. Polyester traps heat and clings: read the label.',
  'story.rain.t': 'Rainy season', 'story.rain.b': 'Closed shoes, hems above the ankle, deeper colours that show less. Suede doesn’t like water.',
  'story.layers.t': 'In-between season', 'story.layers.b': 'Cool morning, hot afternoon? Three thin layers: a breathable top, a light knit, a jacket that folds easily.',
  'story.office.t': 'Office chic', 'story.office.b': 'One printed piece, the rest plain. Clean lines, closed shoes. Dress a suit down with a t-shirt on Fridays.',
  'story.ceremony.t': 'Weddings & ceremonies', 'story.ceremony.b': 'Wax or kente, midi or long dress. Ask for the colour code (“aso ebi”) and avoid white if it’s reserved for the couple.',
  'story.colors.t': 'Matching colours', 'story.colors.b': 'Bold print + plain piece picking up one of its colours. Two prints? Keep a shared colour and vary the pattern size.',
  'story.winter.t': 'Winter in Europe', 'story.winter.b': 'Thin base layer, wool knit, long structured coat. Wax works in winter too, over a turtleneck.',
};

const DICTS: Record<Lang, Record<Key, string>> = { fr: FR, en: EN };
export type TKey = Key;
export type T = (key: Key, vars?: Record<string, string | number>) => string;

interface LangState {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: T;
}

const LangContext = createContext<LangState | null>(null);
const KEY = 'ov-lang';

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved === 'fr' || saved === 'en') return saved;
    } catch {
      /* ignore */
    }
    return navigator.language?.toLowerCase().startsWith('fr') ? 'fr' : navigator.language ? 'en' : 'fr';
  });
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem(KEY, l);
    } catch {
      /* ignore */
    }
  }, []);
  const t = useCallback<T>(
    (key, vars) => {
      let s = DICTS[lang][key] ?? FR[key] ?? key;
      // Pluriel simple « singulier|pluriel » selon la variable n
      if (s.includes('|') && vars && typeof vars.n === 'number') s = s.split('|')[vars.n === 1 || (lang === 'fr' && vars.n === 0) ? 0 : 1];
      if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
      return s;
    },
    [lang],
  );
  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useT() {
  const ctx = useContext(LangContext);
  if (!ctx) throw new Error('useT doit être utilisé dans <LangProvider>');
  return ctx;
}
