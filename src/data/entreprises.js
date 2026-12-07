// ============================================================
//  Entreprises d'exemple : photos (façade, rue, intérieur, équipe),
//  présentation et infos. Reliées aux offres par le nom de l'entreprise.
//  Les vraies entreprises ajoutent leurs propres photos à l'inscription.
// ============================================================
const BUREAU = { facade: 'photo-1486406146926-c627a92ad1ab', rue: 'photo-1449824913935-59a10b8d2000', interieur: 'photo-1497366216548-37526070297c', equipe: 'photo-1522071820081-009f0129c71c' }
const BOUTIQUE = { facade: 'photo-1604719312566-8912e9227c6a', rue: 'photo-1449824913935-59a10b8d2000', interieur: 'photo-1441986300917-64674bd600d8', equipe: 'photo-1556761175-5973dc0f32e7' }
const ENTREPOT = { facade: 'photo-1586528116311-ad8dd3c8310d', rue: 'photo-1449824913935-59a10b8d2000', interieur: 'photo-1553413077-190dd305871c', equipe: 'photo-1522071820081-009f0129c71c' }
const CHANTIER = { facade: 'photo-1504307651254-35680f356dfd', rue: 'photo-1449824913935-59a10b8d2000', interieur: 'photo-1503387762-592deb58ef4e', equipe: 'photo-1581092160562-40aa08e78837' }
const SANTE = { facade: 'photo-1519494026892-80bbd2d6fd0d', rue: 'photo-1449824913935-59a10b8d2000', interieur: 'photo-1538108149393-fbbd81895907', equipe: 'photo-1576091160550-2173dba999ef' }

export const ENTREPRISES_DEMO = {
  'Congo Digital Hub': { secteur: 'Télécoms et informatique', taille: '6 à 20 employés', photos: BUREAU, description: "Éditeur de logiciels de paiement et de gestion pour les PME congolaises. Notre équipe de développeurs travaille depuis la Gombe pour des clients dans tout le pays." },
  'Kin Market Express': { secteur: 'Commerce', taille: '21 à 100 employés', photos: BOUTIQUE, description: 'Supermarché de proximité ouvert 7 jours sur 7 au rond-point Victoire : alimentation, produits ménagers et Mobile Money.' },
  'Cabinet Lumière Audit & Conseil': { secteur: 'Banque et finance', taille: '6 à 20 employés', photos: BUREAU, description: 'Cabinet d’expertise comptable : tenue de comptabilité SYSCOHADA, déclarations fiscales et sociales, audit pour PME et ONG.' },
  'Mama Africa Cosmétiques': { secteur: 'Industrie', taille: '21 à 100 employés', photos: BOUTIQUE, description: 'Fabricant de produits de beauté naturels made in Kinshasa, vendus en boutique et en ligne.' },
  'Fleuve Assurances Courtage': { secteur: 'Banque et finance', taille: '6 à 20 employés', photos: BUREAU, description: 'Courtier en assurances auto, santé et habitation pour particuliers et entreprises.' },
  'Bâtir Congo Construction': { secteur: 'BTP et construction', taille: '101 à 500 employés', photos: CHANTIER, description: 'Entreprise de construction : immeubles, routes et ouvrages en béton armé à Kinshasa et en provinces.' },
  'Centre Médical Bon Samaritain': { secteur: 'Santé', taille: '21 à 100 employés', photos: SANTE, description: 'Centre médical avec consultations, hospitalisation, maternité et laboratoire, ouvert 24 h / 24.' },
  'Tukutu Livraison': { secteur: 'Transport et logistique', taille: '21 à 100 employés', photos: ENTREPOT, description: 'Livraison de colis et de repas à moto dans toutes les communes de Kinshasa.' },
  'Entrepôts du Pool Malebo': { secteur: 'Transport et logistique', taille: '21 à 100 employés', photos: ENTREPOT, description: 'Stockage et distribution de produits alimentaires pour grossistes et supermarchés.' },
  'NetKin Solutions': { secteur: 'Télécoms et informatique', taille: '6 à 20 employés', photos: BUREAU, description: 'Installation de réseaux, maintenance informatique et vidéosurveillance pour banques, écoles et ONG.' },
  'KinPay Distribution': { secteur: 'Services', taille: '21 à 100 employés', photos: BOUTIQUE, description: 'Réseau d’agents Mobile Money dans l’Est de Kinshasa.' },
  'Studio Mboka Créa': { secteur: 'Services', taille: '1 à 5 employés', photos: BUREAU, description: 'Agence créative : réseaux sociaux, vidéos, identités visuelles pour marques congolaises.' },
}

export const TYPES_PHOTOS_ENTREPRISE = [
  { cle: 'facade', label: 'La façade', aide: 'Le devant de l’entreprise, avec l’enseigne si possible' },
  { cle: 'rue', label: 'L’avenue / la rue', aide: 'L’avenue où se trouve l’entreprise' },
  { cle: 'interieur', label: 'L’intérieur', aide: 'Les bureaux, la boutique ou l’atelier' },
  { cle: 'equipe', label: 'L’équipe au travail', aide: 'Des employés en train de travailler' },
]
