import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

/**
 * Traduction FR / EN de l'interface. Les contenus du catalogue (noms, descriptions)
 * restent dans la langue saisie par la boutique.
 */
export type Lang = 'fr' | 'en';

const FR = {
  // navigation
  'nav.defile': 'Défilé', 'nav.cabine': 'Cabine 3D', 'nav.shop': 'Collection', 'nav.ar': 'Miroir AR', 'nav.ai': 'Essayage IA',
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
  'adm.synced': 'Vitrine synchronisée', 'adm.liveHint': 'Ouvrez la boutique dans un autre onglet : chaque modification s’y affiche instantanément.',
};

type Key = keyof typeof FR;

const EN: Record<Key, string> = {
  'nav.defile': 'Runway', 'nav.cabine': '3D fitting room', 'nav.shop': 'Collection', 'nav.ar': 'AR mirror', 'nav.ai': 'AI try-on',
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
  'adm.synced': 'Storefront synced', 'adm.liveHint': 'Open the shop in another tab: every change shows up there instantly.',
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
