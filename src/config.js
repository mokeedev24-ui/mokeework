// ============================================================
//  MokeeWork – configuration centrale
//  Modifie ces valeurs avant la mise en ligne sur mokeework.com
// ============================================================

export const SITE = {
  nom: 'MokeeWork',
  slogan: 'Trouve un artisan. Trouve un emploi. En RDC.',
  domaine: 'mokeework.com',
  email: 'contact@mokeework.com',
  // Numéro WhatsApp officiel de MokeeWork (format international, sans + ni espaces)
  whatsapp: '243835503235',
  telephoneAffiche: '+243 83 550 32 35',
  adresse: 'Avenue du Commerce, Gombe, Kinshasa – RDC',
}

// Numéros Mobile Money où les artisans et entreprises paient leur publication
export const PAIEMENT = {
  mokeepay: '+243 XX XXX XXXX',
  mpesa: '+243 XX XXX XXXX',
  orange: '+243 XX XXX XXXX',
  airtel: '+243 XX XXX XXXX',
  nomBeneficiaire: 'MOKEEWORK SARL',
}

// Tarifs en dollars américains. L'équivalent en francs congolais est calculé
// avec le taux du jour réglé dans la page /admin.
export const TARIFS = {
  artisanMensuel: 5, // USD / mois
  offreEmploi: 10, // USD / offre
  metier: 5, // USD : premier métier d'un artisan (validation du profil)
  reductionAjout: 0.5, // -50 % pour chaque entreprise ou métier ajouté en plus
  formation: 10, // USD / formation publiée (location de l'espace formation). Gratuit pour les apprenants.
  produit: 5, // USD / produit ou service d'une entreprise, en ligne 30 jours
  devise: 'USD',
}

// Taux par défaut (1 USD = ... CDF). Modifiable dans /admin > Réglages.
// Référence : ~2.257 CDF à l'interbancaire BCC début novembre 2026, ~2.330 au parallèle.
export const TAUX_USD_DEFAUT = 2300

// Connexion Google : colle ici l'identifiant client OAuth créé sur console.cloud.google.com
// (type « Application Web », origine autorisée https://mokeework.com).
// Vide = connexion Google simulée (démo).
export const GOOGLE_CLIENT_ID = '421518971187-0090upe6ukeol3089cmdm4e8bark35kf.apps.googleusercontent.com' // public (pas un secret)

// Adresse du script PHP qui reçoit les formulaires (fourni dans public/api/send.php).
// Laisser vide = mode démonstration (les formulaires affichent le succès sans rien envoyer).
export const FORMS_ENDPOINT = import.meta.env.VITE_FORMS_ENDPOINT ?? '/api/send.php'

// Mode démonstration : affiche un petit bandeau indiquant que les profils et offres
// sont des exemples. Passe à false dès que tes vraies données sont en ligne.
export const DEMO_MODE = true

// Code d'accès à la page cachée /admin.
// ATTENTION : tant que les données sont locales, ce code ne protège que l'interface.
// La vraie protection se fera côté serveur quand l'API sera branchée.

// Durée d'un abonnement Premium artisan et d'une offre publiée (jours)
export const DUREE_PREMIUM_JOURS = 30
export const DUREE_OFFRE_JOURS = 30
export const DUREE_PRODUIT_JOURS = 30
// 1re publication offerte, une seule fois par compte, pour chacun de ces types
export const OBJETS_GRATUITS = ['metier', 'offre', 'produit', 'formation']

// Administrateurs du site (mêmes droits). Le 1er se connecte avec Google,
// le 2e (boîte e-mail Hostinger) avec un mot de passe activé depuis /admin > Réglages.
export const ADMINS = ['mokeedev24@gmail.com', 'contact@mokeework.com']
