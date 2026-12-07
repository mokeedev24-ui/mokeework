// ============================================================
//  Formations : domaines, villes et exemples de départ.
//  Les vrais formateurs publient leurs formations depuis /formations/publier.
// ============================================================
import { Laptop, Shirt, Car, Zap, Scissors, Briefcase, Calculator, Sprout, ChefHat, Languages, Flame, HeartPulse, Camera, Hammer } from 'lucide-react'

export const DOMAINES_FORMATION = [
  { nom: 'Informatique', icon: Laptop, photo: 'photo-1517336714731-489689fd1ca8', couleur: 'bg-cta' },
  { nom: 'Couture et mode', icon: Shirt, photo: 'photo-1558769132-cb1aea458c5e', couleur: 'bg-pink-600' },
  { nom: 'Mécanique', icon: Car, photo: 'photo-1486262715619-67b85e0b08d3', couleur: 'bg-slate-700' },
  { nom: 'Électricité et solaire', icon: Zap, photo: 'photo-1621905251189-08b45d6a269e', couleur: 'bg-amber-500' },
  { nom: 'Coiffure et beauté', icon: Scissors, photo: 'photo-1560066984-138dadb4c035', couleur: 'bg-fuchsia-600' },
  { nom: 'Entrepreneuriat', icon: Briefcase, photo: 'photo-1522071820081-009f0129c71c', couleur: 'bg-night' },
  { nom: 'Comptabilité et gestion', icon: Calculator, photo: 'photo-1497366216548-37526070297c', couleur: 'bg-teal-600' },
  { nom: 'Agriculture et élevage', icon: Sprout, photo: 'photo-1416879595882-3373a0480b5b', couleur: 'bg-brand' },
  { nom: 'Cuisine et pâtisserie', icon: ChefHat, photo: 'photo-1555939594-58d7cb561ad1', couleur: 'bg-orange-500' },
  { nom: 'Langues', icon: Languages, photo: 'photo-1522071820081-009f0129c71c', couleur: 'bg-sky-600' },
  { nom: 'Soudure et construction', icon: Flame, photo: 'photo-1504917595217-d4dc5ebe6122', couleur: 'bg-red-700' },
  { nom: 'Santé et secourisme', icon: HeartPulse, photo: 'photo-1576091160550-2173dba999ef', couleur: 'bg-rose-600' },
  { nom: 'Photo et vidéo', icon: Camera, photo: 'photo-1554048612-b6a482bc67e5', couleur: 'bg-violet-600' },
  { nom: 'Autre', icon: Hammer, photo: 'photo-1522071820081-009f0129c71c', couleur: 'bg-slate-500' },
]
export const domaineFormation = (nom) => DOMAINES_FORMATION.find((d) => d.nom === nom) || DOMAINES_FORMATION.at(-1)

export const VILLES = ['Kinshasa', 'Lubumbashi', 'Goma', 'Kisangani', 'Mbuji-Mayi', 'Kananga', 'Bukavu', 'Matadi', 'Kolwezi', 'Likasi', 'Boma', 'Mbandaka', 'Kikwit', 'Uvira', 'Bunia', 'Autre ville']
export const NIVEAUX_FORMATION = ['Débutant', 'Intermédiaire', 'Avancé', 'Tous niveaux']
export const MODES_FORMATION = { presentiel: 'En salle', en_ligne: 'En ligne', mixte: 'En salle + en ligne' }
export const NIVEAUX_ETUDES = ['Sans diplôme', 'Primaire', 'Secondaire (sans Diplôme d’État)', 'Diplôme d’État', 'Graduat', 'Licence', 'Master ou plus']

// Centres de formation d'exemple (comptes « formateur »)
export const FORMATEURS_DEMO = [
  { id: 'u_form_1', organisme: 'Centre Kimia Numérique', nom: 'Patience Mbala Nzuzi', quartier: 'Gombe', telephone: '243860000001', email: 'kimia@demo.mokeework.com', domaines: ['Informatique'], description: 'Centre de formation en informatique depuis 2015. Salles climatisées, un ordinateur par apprenant, formateurs certifiés.', annees: 9 },
  { id: 'u_form_2', organisme: 'Atelier-École Mama Ngalula', nom: 'Thérèse Ngalula Kabeya', quartier: 'Kalamu', telephone: '243860000002', email: 'ngalula@demo.mokeework.com', domaines: ['Couture et mode'], description: 'Couturière depuis 20 ans, j’ai formé plus de 300 jeunes femmes et hommes à la coupe et à la couture du pagne.', annees: 20 },
  { id: 'u_form_3', organisme: 'Garage-École Matete Moteurs', nom: 'Dieudonné Kasongo Lwamba', quartier: 'Matete', telephone: '243860000003', email: 'matetemoteurs@demo.mokeework.com', domaines: ['Mécanique'], description: 'Garage en activité qui forme des mécaniciens par la pratique, sur de vrais véhicules de clients.', annees: 12 },
  { id: 'u_form_4', organisme: 'Institut Congo Lumière Solaire', nom: 'Ir. Jonathan Mukendi Tshibangu', quartier: 'Limete', telephone: '243860000004', email: 'congolumiere@demo.mokeework.com', domaines: ['Électricité et solaire'], description: 'Ingénieurs électriciens spécialisés dans l’énergie solaire pour les maisons, écoles et centres de santé.', annees: 7 },
  { id: 'u_form_5', organisme: 'Académie Beauté Elikya', nom: 'Grâce Mwamba Ilunga', quartier: 'Lingwala', telephone: '243860000005', email: 'elikya@demo.mokeework.com', domaines: ['Coiffure et beauté'], description: 'Salon-école : tresses, perruques, soins des cheveux naturels, onglerie et maquillage.', annees: 8 },
  { id: 'u_form_6', organisme: 'Maison des Entrepreneurs Bomoko', nom: 'Christian Lukusa Mbuyi', quartier: 'Bandal', telephone: '243860000006', email: 'bomoko@demo.mokeework.com', domaines: ['Entrepreneuriat', 'Comptabilité et gestion'], description: 'Accompagnement des jeunes et des femmes qui veulent lancer ou faire grandir leur petite entreprise.', annees: 6 },
  { id: 'u_form_7', organisme: 'Ferme-École Bolingo', nom: 'Joseph Nsimba Makiese', quartier: 'Mont-Ngafula', telephone: '243860000007', email: 'bolingo@demo.mokeework.com', domaines: ['Agriculture et élevage'], description: 'Ferme de 4 hectares : maraîchage, élevage de poules pondeuses, porcs et pisciculture. Formation sur le terrain.', annees: 10 },
  { id: 'u_form_8', organisme: 'Centre Technique Katanga Pro', nom: 'Héritier Ngoy Mwenze', quartier: 'Kampemba', ville: 'Lubumbashi', telephone: '243860000008', email: 'katangapro@demo.mokeework.com', domaines: ['Soudure et construction'], description: 'Centre de formation professionnelle aux métiers du métal et de la construction, au service des mines et du BTP.', annees: 11 },
]

const J = 86400000
const iso = (t) => new Date(t).toISOString().slice(0, 10)

// Formations d'exemple, datées par rapport au jour de l'installation
export function formationsDemo(now = Date.now()) {
  const f = (o) => ({ ...o, ville: o.ville || 'Kinshasa', demo: true, statut: 'publiee', createdAt: now - 10 * J, publieLe: now - 9 * J, expireLe: now + 90 * J, langue: o.langue || 'Français, Lingala', vues: o.vues || 0 })
  return [
    f({ id: 'f_demo1', formateurUserId: 'u_form_1', organisme: 'Centre Kimia Numérique', titre: 'Bureautique complète : Word, Excel et PowerPoint', domaine: 'Informatique', niveau: 'Débutant',
      resume: 'Apprends à utiliser un ordinateur pour le bureau : courriers, tableaux de calcul et présentations.',
      description: 'Cette formation pratique t’apprend à travailler sur ordinateur comme dans une entreprise. Chaque apprenant a son propre ordinateur. À la fin, tu sais rédiger une lettre, faire un tableau Excel avec des calculs et présenter un projet sur PowerPoint.',
      programme: [{ titre: 'Prise en main de l’ordinateur', detail: 'Clavier, souris, dossiers, clé USB, internet et e-mail.' }, { titre: 'Word', detail: 'Lettres, CV, mise en page, impression.' }, { titre: 'Excel', detail: 'Tableaux, formules, budget, factures simples.' }, { titre: 'PowerPoint', detail: 'Présentations claires avec images.' }, { titre: 'Projet final', detail: 'Un dossier complet comme au travail.' }],
      prerequis: 'Savoir lire et écrire en français.', aApporter: 'Un cahier, un stylo et une clé USB (facultatif).', publicCible: 'Jeunes diplômés, secrétaires, commerçants, toute personne qui cherche un emploi de bureau.',
      dateDebut: iso(now + 9 * J), dateFin: iso(now + 51 * J), horaires: 'Lundi, mercredi et vendredi · 9 h – 12 h', dureeTexte: '6 semaines · 54 heures',
      mode: 'presentiel', commune: 'Gombe', adresse: 'Avenue de la Justice n° 45, 2e étage', repere: 'En face de la station Total', places: 20, inscritsDemo: 13,
      certificat: true, certificatTexte: 'Attestation de fin de formation signée par le centre', telephone: '243860000001', email: 'kimia@demo.mokeework.com', photo: 'photo-1517336714731-489689fd1ca8', vues: 214 }),
    f({ id: 'f_demo2', formateurUserId: 'u_form_1', organisme: 'Centre Kimia Numérique', titre: 'Créer des sites web : HTML, CSS et JavaScript', domaine: 'Informatique', niveau: 'Intermédiaire',
      resume: 'Construis tes premiers sites internet et prépare-toi aux métiers du numérique.',
      description: 'Une formation pour ceux qui connaissent déjà l’ordinateur et veulent devenir développeur web. Tu construis 3 vrais sites, dont un pour une entreprise de ton quartier.',
      programme: [{ titre: 'Comment marche un site', detail: 'Navigateur, hébergement, nom de domaine.' }, { titre: 'HTML et CSS', detail: 'Pages, images, couleurs, site adapté au téléphone.' }, { titre: 'JavaScript', detail: 'Boutons, formulaires, petites applications.' }, { titre: 'Mise en ligne', detail: 'Publier son site sur internet.' }],
      prerequis: 'Savoir utiliser un ordinateur et internet.', aApporter: 'Ton ordinateur portable si tu en as un (sinon le centre en prête).', publicCible: 'Étudiants, jeunes diplômés, personnes en reconversion.',
      dateDebut: iso(now + 4 * J), dateFin: iso(now + 88 * J), horaires: 'Mardi et jeudi · 14 h – 17 h, samedi · 9 h – 12 h', dureeTexte: '12 semaines · 108 heures',
      mode: 'mixte', commune: 'Gombe', adresse: 'Avenue de la Justice n° 45, 2e étage', repere: 'En face de la station Total', places: 15, inscritsDemo: 12,
      certificat: true, certificatTexte: 'Certificat + portfolio de 3 sites', telephone: '243860000001', email: 'kimia@demo.mokeework.com', photo: 'photo-1588872657578-7efd1f1555ed', vues: 341 }),
    f({ id: 'f_demo3', formateurUserId: 'u_form_2', organisme: 'Atelier-École Mama Ngalula', titre: 'Coupe et couture du pagne : tenues modernes', domaine: 'Couture et mode', niveau: 'Débutant',
      resume: 'De la prise de mesures à la tenue finie : robes, chemises et ensembles en pagne.',
      description: 'Apprends le métier de couturier(ère) dans un vrai atelier. Tu travailles sur machine dès la première semaine et tu repars avec tes propres créations.',
      programme: [{ titre: 'Machine et outils', detail: 'Réglages, entretien, sécurité.' }, { titre: 'Prise de mesures et patrons', detail: 'Mesurer un client, tracer un patron.' }, { titre: 'Coupe du pagne', detail: 'Économiser le tissu, assortir les motifs.' }, { titre: 'Tenues', detail: 'Jupe, robe, chemise homme, ensemble.' }, { titre: 'Vendre ses créations', detail: 'Prix, clients, WhatsApp.' }],
      prerequis: 'Aucun.', aApporter: '2 pagnes (6 yards), fil, ciseaux. Les machines sont fournies.', publicCible: 'Jeunes filles et garçons, mamans, toute personne qui veut un métier.',
      dateDebut: iso(now + 16 * J), dateFin: iso(now + 106 * J), horaires: 'Lundi à vendredi · 8 h 30 – 12 h 30', dureeTexte: '3 mois',
      mode: 'presentiel', commune: 'Kalamu', adresse: 'Avenue Kabambare n° 112, quartier Matonge', repere: 'Près du marché Gambela', places: 12, inscritsDemo: 5,
      certificat: true, certificatTexte: 'Attestation de l’atelier', telephone: '243860000002', email: 'ngalula@demo.mokeework.com', photo: 'photo-1556905055-8f358a7a47b2', vues: 187 }),
    f({ id: 'f_demo4', formateurUserId: 'u_form_3', organisme: 'Garage-École Matete Moteurs', titre: 'Mécanique automobile pratique', domaine: 'Mécanique', niveau: 'Débutant',
      resume: 'Diagnostic, vidange, freins, embrayage : apprends sur de vraies voitures.',
      description: 'Formation 100 % pratique dans un garage en activité. Tu apprends à trouver les pannes et à réparer les voitures les plus courantes à Kinshasa (Toyota, Hyundai, Nissan…).',
      programme: [{ titre: 'Le moteur', detail: 'Fonctionnement, entretien, vidange.' }, { titre: 'Freins et suspension', detail: 'Plaquettes, disques, amortisseurs.' }, { titre: 'Embrayage et boîte', detail: 'Démontage et remontage.' }, { titre: 'Électricité auto', detail: 'Batterie, alternateur, démarreur.' }, { titre: 'Diagnostic', detail: 'Utiliser la valise de diagnostic.' }],
      prerequis: 'Avoir au moins 17 ans.', aApporter: 'Une salopette ou des habits de travail, des chaussures fermées.', publicCible: 'Jeunes qui veulent devenir mécaniciens, chauffeurs.',
      dateDebut: iso(now - 12 * J), dateFin: iso(now + 78 * J), horaires: 'Lundi à samedi · 8 h – 13 h', dureeTexte: '3 mois',
      mode: 'presentiel', commune: 'Matete', adresse: 'Boulevard Lumumba n° 7', repere: 'Arrêt Quartier 1, derrière la pharmacie', places: 10, inscritsDemo: 10,
      certificat: true, certificatTexte: 'Attestation de stage', telephone: '243860000003', email: 'matetemoteurs@demo.mokeework.com', photo: 'photo-1625047509248-ec889cbff17f', vues: 402 }),
    f({ id: 'f_demo5', formateurUserId: 'u_form_4', organisme: 'Institut Congo Lumière Solaire', titre: 'Installer des panneaux solaires', domaine: 'Électricité et solaire', niveau: 'Tous niveaux',
      resume: 'Calculer, installer et entretenir un système solaire pour une maison ou un commerce.',
      description: 'Le solaire est un métier qui recrute partout en RDC. Tu apprends à dimensionner une installation, poser les panneaux, brancher batteries et onduleur en toute sécurité.',
      programme: [{ titre: 'Bases de l’électricité', detail: 'Tension, courant, puissance, sécurité.' }, { titre: 'Calcul d’une installation', detail: 'Besoins du client, choix du matériel.' }, { titre: 'Pose et câblage', detail: 'Panneaux, régulateur, batteries, onduleur.' }, { titre: 'Pannes et entretien', detail: 'Trouver et réparer les problèmes.' }],
      prerequis: 'Savoir faire des calculs simples.', aApporter: 'Un cahier, une calculatrice.', publicCible: 'Électriciens, techniciens, jeunes diplômés en électricité.',
      dateDebut: iso(now + 21 * J), dateFin: iso(now + 35 * J), horaires: 'Lundi à vendredi · 9 h – 16 h', dureeTexte: '2 semaines · 70 heures',
      mode: 'presentiel', commune: 'Limete', adresse: '10e rue, Limete industriel n° 23', repere: 'Près de l’usine Marsavco', places: 16, inscritsDemo: 4,
      certificat: true, certificatTexte: 'Certificat d’installateur solaire', telephone: '243860000004', email: 'congolumiere@demo.mokeework.com', photo: 'photo-1621905252507-b35492cc74b4', vues: 156 }),
    f({ id: 'f_demo6', formateurUserId: 'u_form_5', organisme: 'Académie Beauté Elikya', titre: 'Tresses, perruques et soins des cheveux naturels', domaine: 'Coiffure et beauté', niveau: 'Débutant',
      resume: 'Les coiffures les plus demandées : tresses, nattes collées, pose de perruques.',
      description: 'Formation en salon avec de vraies clientes. Tu apprends les techniques, l’hygiène et comment fidéliser tes clientes.',
      programme: [{ titre: 'Le cheveu naturel', detail: 'Lavage, soins, produits.' }, { titre: 'Tresses et nattes', detail: 'Box braids, nattes collées, twists.' }, { titre: 'Perruques', detail: 'Confection et pose.' }, { titre: 'Gérer son salon', detail: 'Prix, hygiène, accueil des clientes.' }],
      prerequis: 'Aucun.', aApporter: 'Un peigne, une tête d’entraînement (vendue sur place si besoin).', publicCible: 'Femmes et hommes qui veulent devenir coiffeur(se).',
      dateDebut: iso(now + 6 * J), dateFin: iso(now + 66 * J), horaires: 'Mardi, jeudi et samedi · 10 h – 15 h', dureeTexte: '2 mois',
      mode: 'presentiel', commune: 'Lingwala', adresse: 'Avenue Ntimansi n° 30', repere: 'À côté de l’église catholique Saint-Joseph', places: 14, inscritsDemo: 9,
      certificat: true, certificatTexte: 'Attestation de l’académie', telephone: '243860000005', email: 'elikya@demo.mokeework.com', photo: 'photo-1522337360788-8b13dee7a37e', vues: 233 }),
    f({ id: 'f_demo7', formateurUserId: 'u_form_6', organisme: 'Maison des Entrepreneurs Bomoko', titre: 'Lancer et gérer son petit commerce', domaine: 'Entrepreneuriat', niveau: 'Tous niveaux',
      resume: 'Trouver une idée, calculer ses prix, tenir sa caisse et vendre sur WhatsApp.',
      description: 'Une formation courte et très concrète pour celles et ceux qui veulent démarrer une activité ou mieux gérer leur boutique, leur dépôt ou leur restaurant.',
      programme: [{ titre: 'Trouver la bonne idée', detail: 'Étudier son quartier et ses clients.' }, { titre: 'Calculer ses prix', detail: 'Coûts, marge, bénéfice.' }, { titre: 'Tenir sa caisse', detail: 'Cahier de caisse, Mobile Money, stock.' }, { titre: 'Vendre plus', detail: 'WhatsApp Business, Facebook, fidélité.' }, { titre: 'Formaliser son activité', detail: 'Guichet unique, RCCM, impôts.' }],
      prerequis: 'Aucun.', aApporter: 'Un cahier et ton idée de projet.', publicCible: 'Jeunes, femmes, commerçants, porteurs de projet.',
      dateDebut: iso(now + 13 * J), dateFin: iso(now + 17 * J), horaires: 'Lundi à vendredi · 9 h – 13 h', dureeTexte: '5 jours · 20 heures',
      mode: 'presentiel', commune: 'Bandal', adresse: 'Avenue Kasa-Vubu n° 210', repere: 'Rond-point Bandal, immeuble bleu', places: 30, inscritsDemo: 17,
      certificat: true, certificatTexte: 'Attestation de participation', telephone: '243860000006', email: 'bomoko@demo.mokeework.com', photo: 'photo-1556761175-5973dc0f32e7', vues: 298 }),
    f({ id: 'f_demo8', formateurUserId: 'u_form_6', organisme: 'Maison des Entrepreneurs Bomoko', titre: 'Comptabilité simple pour PME (SYSCOHADA)', domaine: 'Comptabilité et gestion', niveau: 'Intermédiaire',
      resume: 'Tenir la comptabilité d’une petite entreprise selon les règles OHADA.',
      description: 'Pour les comptables débutants et les patrons de PME : journal, grand livre, bilan simplifié et déclarations à la DGI.',
      programme: [{ titre: 'Le plan comptable OHADA', detail: 'Les comptes les plus utilisés.' }, { titre: 'Enregistrer les opérations', detail: 'Achats, ventes, banque, caisse.' }, { titre: 'Fin d’exercice', detail: 'Inventaire, bilan, compte de résultat.' }, { titre: 'Fiscalité', detail: 'TVA, IPR, déclarations.' }],
      prerequis: 'Niveau Diplôme d’État ou expérience en gestion.', aApporter: 'Une calculatrice, un ordinateur portable si possible.', publicCible: 'Comptables, gestionnaires, patrons de PME.',
      dateDebut: iso(now + 28 * J), dateFin: iso(now + 56 * J), horaires: 'Samedi · 9 h – 15 h', dureeTexte: '5 samedis · 30 heures',
      mode: 'mixte', commune: 'Bandal', adresse: 'Avenue Kasa-Vubu n° 210', repere: 'Rond-point Bandal, immeuble bleu', places: 25, inscritsDemo: 6,
      certificat: true, certificatTexte: 'Attestation de formation', telephone: '243860000006', email: 'bomoko@demo.mokeework.com', photo: 'photo-1497366216548-37526070297c', vues: 120 }),
    f({ id: 'f_demo9', formateurUserId: 'u_form_7', organisme: 'Ferme-École Bolingo', titre: 'Élevage de poules pondeuses et maraîchage', domaine: 'Agriculture et élevage', niveau: 'Débutant',
      resume: 'Monte ta ferme : poulailler, alimentation, vaccins et légumes de saison.',
      description: 'Formation sur une vraie ferme, au bord de la ville. Tu apprends à démarrer un petit élevage rentable et un potager pour nourrir ta famille et vendre au marché.',
      programme: [{ titre: 'Construire un poulailler', detail: 'Matériaux locaux, hygiène.' }, { titre: 'Nourrir et soigner', detail: 'Aliments, vaccins, maladies.' }, { titre: 'Maraîchage', detail: 'Amarante, épinards, tomates, oignons.' }, { titre: 'Vendre', detail: 'Œufs et légumes au marché et aux restaurants.' }],
      prerequis: 'Aucun.', aApporter: 'Des bottes et un chapeau.', publicCible: 'Jeunes, retraités, familles qui veulent un revenu.',
      dateDebut: iso(now + 35 * J), dateFin: iso(now + 63 * J), horaires: 'Samedi et dimanche · 7 h – 12 h', dureeTexte: '4 week-ends',
      mode: 'presentiel', commune: 'Mont-Ngafula', adresse: 'Route de Matadi, km 18, village Kimwenza', repere: 'Après le pont, panneau « Ferme Bolingo »', places: 20, inscritsDemo: 3,
      certificat: false, certificatTexte: '', telephone: '243860000007', email: 'bolingo@demo.mokeework.com', photo: 'photo-1585320806297-9794b3e4eeae', vues: 95 }),
    f({ id: 'f_demo10', formateurUserId: 'u_form_8', organisme: 'Centre Technique Katanga Pro', titre: 'Soudure et charpente métallique', domaine: 'Soudure et construction', niveau: 'Débutant',
      resume: 'Soudure à l’arc, portails, grilles et structures métalliques.',
      description: 'Le métier de soudeur est très demandé dans les mines et le BTP du Katanga. Formation pratique en atelier, matériel de sécurité fourni.',
      programme: [{ titre: 'Sécurité', detail: 'Équipements, risques, premiers secours.' }, { titre: 'Soudure à l’arc', detail: 'Électrodes, positions, cordons.' }, { titre: 'Lecture de plans', detail: 'Mesurer, tracer, découper.' }, { titre: 'Réalisations', detail: 'Portail, grille de fenêtre, petite charpente.' }],
      prerequis: 'Avoir au moins 18 ans.', aApporter: 'Chaussures de sécurité (le reste est fourni).', publicCible: 'Jeunes qui veulent travailler dans les mines ou la construction.',
      dateDebut: iso(now + 11 * J), dateFin: iso(now + 71 * J), horaires: 'Lundi à vendredi · 8 h – 14 h', dureeTexte: '2 mois',
      mode: 'presentiel', ville: 'Lubumbashi', commune: 'Kampemba', adresse: 'Avenue Kasapa n° 56', repere: 'Près du rond-point Kampemba', places: 18, inscritsDemo: 8,
      certificat: true, certificatTexte: 'Certificat de soudeur niveau 1', telephone: '243860000008', email: 'katangapro@demo.mokeework.com', photo: 'photo-1530124566582-a618bc2615dc', vues: 176, langue: 'Français, Swahili' }),
  ]
}
