// ============================================================
//  Offres d'emploi – données de démonstration (entreprises fictives)
//  Remplaçable par une API : fetch('/api/emplois').then(r => r.json())
//  salaire = montant en CDF ; periode = 'mois' | 'jour'
//  joursDepuis = ancienneté de l'offre (0 = aujourd'hui)
//  experience = années d'expérience demandées (0 = sans expérience)
// ============================================================

export const EMPLOIS = [
  {
    id: 1,
    titre: 'Développeur web React',
    entreprise: 'Congo Digital Hub',
    couleur: '#2563EB',
    domaine: 'Informatique',
    type: 'CDI',
    experience: 2, // années d'expérience demandées (0 = débutant accepté)
    quartier: 'Gombe',
    lieu: 'Gombe, boulevard du 30 Juin',
    salaire: 2200000,
    periode: 'mois',
    joursDepuis: 1,
    description:
      "Tu rejoins une équipe de 8 développeurs qui crée des applications de paiement et de gestion pour des PME kinoises. Tu développes les interfaces web et tu participes aux choix techniques.",
    competences: ['React', 'JavaScript', 'Git', 'API REST', 'Français écrit'],
  },
  {
    id: 2,
    titre: 'Vendeur(se) en boutique',
    entreprise: 'Kin Market Express',
    couleur: '#F59E0B',
    domaine: 'Vente',
    type: 'CDD',
    experience: 0, // années d'expérience demandées (0 = débutant accepté)
    quartier: 'Kalamu',
    lieu: 'Kalamu, rond-point Victoire',
    salaire: 450000,
    periode: 'mois',
    joursDepuis: 0,
    description:
      "Accueil des clients, mise en rayon, encaissement et suivi du stock dans notre supermarché de Victoire. Contrat de 6 mois renouvelable. Horaires : 8 h – 17 h, un samedi sur deux.",
    competences: ['Accueil client', 'Caisse', 'Lingala et français', 'Ponctualité'],
  },
  {
    id: 3,
    titre: 'Comptable junior',
    entreprise: 'Cabinet Lumière Audit & Conseil',
    couleur: '#0EA5E9',
    domaine: 'Comptabilité',
    type: 'CDI',
    experience: 1, // années d'expérience demandées (0 = débutant accepté)
    quartier: 'Gombe',
    lieu: 'Gombe, avenue de la Justice',
    salaire: 1300000,
    periode: 'mois',
    joursDepuis: 2,
    description:
      "Saisie comptable, rapprochements bancaires, déclarations fiscales (DGI) et sociales (CNSS) pour un portefeuille de 15 clients PME. Encadré(e) par un expert-comptable.",
    competences: ['Licence en comptabilité', 'SYSCOHADA', 'Excel', 'Sage ou Tompro'],
  },
  {
    id: 4,
    titre: 'Chargé(e) de marketing digital',
    entreprise: 'Mama Africa Cosmétiques',
    couleur: '#DB2777',
    domaine: 'Marketing',
    type: 'CDI',
    experience: 1, // années d'expérience demandées (0 = débutant accepté)
    quartier: 'Limete',
    lieu: 'Limete, 7e rue',
    salaire: 1100000,
    periode: 'mois',
    joursDepuis: 3,
    description:
      "Tu gères nos pages Facebook, Instagram et TikTok, tu crées les publicités et tu suis les ventes en ligne de nos produits de beauté fabriqués à Kinshasa.",
    competences: ['Réseaux sociaux', 'Canva', 'Publicité Facebook', 'Rédaction'],
  },
  {
    id: 5,
    titre: 'Stagiaire assistant(e) administratif(ve)',
    entreprise: 'Fleuve Assurances Courtage',
    couleur: '#7C3AED',
    domaine: 'Comptabilité',
    type: 'Stage',
    experience: 0, // années d'expérience demandées (0 = débutant accepté)
    quartier: 'Gombe',
    lieu: 'Gombe, avenue Colonel Ebeya',
    salaire: 250000,
    periode: 'mois',
    joursDepuis: 4,
    description:
      "Stage de 3 mois : classement, accueil téléphonique, préparation des contrats et suivi des dossiers clients. Indemnité de stage + transport. Possibilité d'embauche.",
    competences: ['Graduat ou licence', 'Word / Excel', 'Bonne présentation', 'Organisation'],
  },
  {
    id: 6,
    titre: 'Aide-maçon (chantier)',
    entreprise: 'Bâtir Congo Construction',
    couleur: '#EA580C',
    domaine: 'Bâtiment',
    type: 'Journalier',
    experience: 1, // années d'expérience demandées (0 = débutant accepté)
    quartier: 'Ngaliema',
    lieu: 'Ngaliema, chantier Binza Pigeon',
    salaire: 20000,
    periode: 'jour',
    joursDepuis: 0,
    description:
      "Nous recrutons 10 aides-maçons pour un immeuble R+4. Paiement chaque samedi. Repas de midi offert. Début lundi, 7 h sur le chantier.",
    competences: ['Bonne condition physique', 'Expérience chantier', 'Ponctualité'],
  },
  {
    id: 7,
    titre: 'Infirmier(ère) diplômé(e)',
    entreprise: 'Centre Médical Bon Samaritain',
    couleur: '#10B981',
    domaine: 'Santé',
    type: 'CDI',
    experience: 2, // années d'expérience demandées (0 = débutant accepté)
    quartier: 'Lemba',
    lieu: 'Lemba, avenue de l’Université',
    salaire: 1400000,
    periode: 'mois',
    joursDepuis: 5,
    description:
      "Soins aux patients hospitalisés et en consultation, gestion de la pharmacie du service, gardes de nuit par rotation (prime de garde en plus).",
    competences: ['Diplôme A1 ou A2', 'Inscription à l’ordre', '2 ans d’expérience'],
  },
  {
    id: 8,
    titre: 'Chauffeur-livreur moto',
    entreprise: 'Tukutu Livraison',
    couleur: '#EF4444',
    domaine: 'Logistique',
    type: 'CDD',
    experience: 0, // années d'expérience demandées (0 = débutant accepté)
    quartier: 'Limete',
    lieu: 'Limete, boulevard Lumumba',
    salaire: 500000,
    periode: 'mois',
    joursDepuis: 1,
    description:
      "Livraison de colis et de repas dans toute la ville. Moto, casque et carburant fournis. Prime de 1.000 CDF par livraison au-delà de 15 par jour.",
    competences: ['Permis A', 'Bonne connaissance de Kinshasa', 'Smartphone'],
  },
  {
    id: 9,
    titre: 'Magasinier(ère)',
    entreprise: 'Entrepôts du Pool Malebo',
    couleur: '#0A1931',
    domaine: 'Logistique',
    type: 'CDI',
    experience: 1, // années d'expérience demandées (0 = débutant accepté)
    quartier: 'Limete',
    lieu: 'Limete, zone industrielle',
    salaire: 650000,
    periode: 'mois',
    joursDepuis: 6,
    description:
      "Réception et contrôle des marchandises, rangement, préparation des commandes et inventaires mensuels dans un entrepôt de produits alimentaires.",
    competences: ['Expérience en entrepôt', 'Excel de base', 'Rigueur'],
  },
  {
    id: 10,
    titre: 'Technicien(ne) support informatique',
    entreprise: 'NetKin Solutions',
    couleur: '#14B8A6',
    domaine: 'Informatique',
    type: 'CDD',
    experience: 1, // années d'expérience demandées (0 = débutant accepté)
    quartier: 'Kintambo',
    lieu: 'Kintambo Magasin',
    salaire: 900000,
    periode: 'mois',
    joursDepuis: 8,
    description:
      "Installation et dépannage d'ordinateurs, imprimantes et réseaux Wi-Fi chez nos clients (banques, écoles, ONG). Contrat 12 mois renouvelable.",
    competences: ['Windows', 'Réseaux', 'Permis A ou B apprécié', 'Sens du service'],
  },
  {
    id: 11,
    titre: 'Commercial(e) terrain Mobile Money',
    entreprise: 'KinPay Distribution',
    couleur: '#16A34A',
    domaine: 'Vente',
    type: 'CDI',
    experience: 1, // années d'expérience demandées (0 = débutant accepté)
    quartier: 'Masina',
    lieu: 'Masina, marché de la Liberté',
    salaire: 600000,
    periode: 'mois',
    joursDepuis: 2,
    description:
      "Tu recrutes et suis les points de vente Mobile Money à Masina, Ndjili et Kimbanseke. Salaire fixe + commissions sur chaque nouvel agent actif.",
    competences: ['Vente terrain', 'Lingala', 'Moto (atout)', 'Objectifs chiffrés'],
  },
  {
    id: 12,
    titre: 'Stage community manager',
    entreprise: 'Studio Mboka Créa',
    couleur: '#9333EA',
    domaine: 'Marketing',
    type: 'Stage',
    experience: 0, // années d'expérience demandées (0 = débutant accepté)
    quartier: 'Bandal',
    lieu: 'Bandal, avenue Kasa-Vubu',
    salaire: 200000,
    periode: 'mois',
    joursDepuis: 10,
    description:
      "Stage de 4 mois dans une agence créative : publications, petites vidéos, réponses aux messages des clients. Idéal pour un(e) étudiant(e) en communication.",
    competences: ['Créativité', 'CapCut / Canva', 'Bon français', 'Curiosité'],
  },
]
