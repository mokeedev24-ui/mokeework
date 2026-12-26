// ============================================================
//  MokeeWork – base de données locale (localStorage)
//  Toutes les pages lisent les données via useDB() et les modifient
//  UNIQUEMENT via src/services/api.js. Le jour où le serveur existe,
//  on remplace le contenu de api.js par des appels fetch() : les pages
//  ne changent pas.
// ============================================================
import { useSyncExternalStore } from 'react'
import { ARTISANS } from '../data/artisans'
import { EMPLOIS } from '../data/emplois'
import { FORMATEURS_DEMO, formationsDemo } from '../data/formations'
import { slugUnique } from '../lib/slug'

const KEY = 'mokeework_db_v1'
const JOUR = 86400000

const vide = () => ({
  version: 1,
  session: null, // id de l'utilisateur connecté
  users: [], // { id, role: client|artisan|entreprise, telephone, nom, quartier, photo, description, artisanId, entreprise, banni, createdAt }
  otp: null, // { telephone, code, expire }
  artisansCustom: [], // profils créés par les artisans inscrits
  artisanPatch: {}, // { [artisanId]: { premiumJusquau, verifieAdmin, banni, disponible } }
  emploisCustom: [], // offres publiées par les entreprises inscrites
  emploiPatch: {}, // { [emploiId]: { statut, expireLe } }
  demandes: [], // commandes client -> artisan
  avis: [], // avis laissés après une demande terminée
  conversations: [], // { id, clientId, artisanUserId, artisanId, updatedAt }
  messages: [], // { id, convId, from, texte, photo, at, vu }
  favoris: {}, // { [userId|'invite']: [artisanId] }
  favorisEmplois: {}, // { [userId|'invite']: [emploiId] }
  candidatures: [], // { id, emploiId, userId, nom, telephone, quartier, email, experience, disponibilite, message, cvNom, cvUrl, statut: en_attente|acceptee|refusee|engage, vueLe, contrat, historique, at }
  paiements: [], // { id, userId, objet, refId, montant, methode, numero, statut, at, confirmeLe, recu }
  notifications: [], // { id, userId, type, titre, texte, lien, lu, at }
  alertes: [], // { id, userId, criteres, at }
  signalements: [], // { id, cible, cibleId, raison, details, userId, statut, at }
  blocages: {}, // { [userId]: [artisanId] }
  position: null, // { lat, lng, source, at }
  rechercheArtisans: '',
  devise: 'CDF', // devise d'affichage choisie sur cet appareil (CDF | USD)
  parametres: { tauxUSD: 2300 }, // réglé par l'admin
  connexionEnCours: null, // { via: 'google'|'whatsapp', email, nom, photo, sub, telephone }
  rechercheEmplois: '',
  entreprises: [], // entreprises supplémentaires d'un même compte { id, proprietaireId, nom, logo, photos, statut: attente_paiement|validee… }
  formations: [], // formations publiées par les formateurs (+ exemples)
  jaimes: [], // « J'aime » sur les publications
  commentaires: [], // commentaires sur les publications
  produits: [], // produits, services et biens immobiliers proposés par les entreprises
  inscriptionsFormation: [], // { id, formationId, userId, nom, telephone, commune, niveau, motivation, statut: inscrit|confirme|refuse|annule, numero, at }
})

// ---------- Données de départ (comptes de démonstration) ----------
function seed() {
  const db = vide()
  const now = Date.now()
  ARTISANS.forEach((a) => {
    db.users.push({
      id: `u_art_${a.id}`, role: 'artisan', telephone: a.telephone, nom: a.nom, quartier: a.quartier,
      photo: null, description: a.description, artisanId: a.id, demo: true, createdAt: now - 200 * JOUR,
    })
  })
  // 5 artisans ont déjà payé leur abonnement Premium
  ;[1, 2, 3, 6, 10].forEach((id, i) => { db.artisanPatch[id] = { premiumJusquau: now + (12 + i * 3) * JOUR } })

  const entreprises = [...new Set(EMPLOIS.map((e) => e.entreprise))]
  entreprises.forEach((nom, i) => {
    const e = EMPLOIS.find((x) => x.entreprise === nom)
    db.users.push({
      id: `u_ent_${i + 1}`, role: 'entreprise', telephone: `2438200000${String(i + 1).padStart(2, '0')}`,
      nom, entreprise: nom, quartier: e.quartier, photo: null,
      description: `${nom}, entreprise basée à ${e.quartier}, Kinshasa.`, demo: true, createdAt: now - 120 * JOUR,
    })
  })
  db.users.push({
    id: 'u_cli_1', role: 'client', telephone: '243830000001', nom: 'Annie Kabongo', quartier: 'Limete',
    photo: null, description: '', demo: true, createdAt: now - 60 * JOUR,
  })
  // Deux commandes d'exemple pour que les tableaux de bord ne soient pas vides
  const dem = (id, artisan, service, statut, joursAvant, extra = {}) => {
    const at = now - joursAvant * JOUR
    const hist = ['en_attente', 'acceptee', 'en_cours', 'terminee']
    const etapes = hist.slice(0, hist.indexOf(statut) + 1)
    return {
      id, numero: `MW-${1000 + db.demandes.length + 1}`, clientId: 'u_cli_1', clientNom: 'Annie Kabongo', clientTel: '243830000001',
      artisanId: artisan.id, artisanUserId: `u_art_${artisan.id}`, artisanNom: artisan.nom, metier: artisan.metier,
      details: '', quartier: 'Limete', adresse: '7e rue, près de l’école', date: new Date(at + JOUR).toISOString().slice(0, 10),
      creneau: 'Matin', photo: null, statut, motif: '', avisLaisse: false, prixConvenu: null, budget: null,
      historique: etapes.map((s, i) => ({ statut: s, at: at + i * 3600000, par: i === 0 ? 'u_cli_1' : `u_art_${artisan.id}` })),
      createdAt: at, service, ...extra,
    }
  }
  db.demandes.push(dem('d_demo1', ARTISANS[0], 'Réparation de fuite (robinet, tuyau)', 'terminee', 6, { budget: 25000, prixConvenu: 25000 }))
  db.demandes.push(dem('d_demo2', ARTISANS[2], 'Installation onduleur + batteries', 'en_attente', 0, { budget: 90000, details: 'Onduleur 1500 W déjà acheté, il faut juste la pose.' }))
  return migrer(db)
}

// Mises à jour de la base sans perdre les données déjà enregistrées
function migrer(db) {
  if ((db.version || 1) < 2) {
    // v2 : candidatures d'exemple (avec CV) pour tester la vérification des candidats
    const now = Date.now()
    if (!db.users.some((u) => u.id === 'u_cand_1')) {
      db.users.push({ id: 'u_cand_1', role: 'client', telephone: '243840000011', nom: 'Merveille Kanku Tshala', quartier: 'Kalamu', photo: null, description: 'Vendeuse – caissière, 3 ans d’expérience.', demo: true, createdAt: now - 30 * JOUR })
    }
    if (!db.candidatures.some((c) => c.id === 'k_demo1')) {
      db.candidatures.push(
        { id: 'k_demo1', emploiId: 2, titre: 'Vendeur(se) en boutique', entreprise: 'Kin Market Express', userId: 'u_cand_1', nom: 'Merveille Kanku Tshala', telephone: '243840000011', quartier: 'Kalamu', email: '', experience: '3 ans', disponibilite: 'Immédiatement', message: "Bonjour, j'ai 3 ans d'expérience comme caissière dans un supermarché de Kalamu. Je maîtrise la caisse et le Mobile Money. Je suis disponible tout de suite.", cvNom: 'cv-merveille-kanku.pdf', cvUrl: 'demo/cv-merveille-kanku.pdf', statut: 'en_attente', at: now - 5 * 3600000, historique: [{ statut: 'en_attente', at: now - 5 * 3600000 }] },
        { id: 'k_demo2', emploiId: 2, titre: 'Vendeur(se) en boutique', entreprise: 'Kin Market Express', userId: null, nom: 'Glody Mutombo Ilunga', telephone: '243850000012', quartier: 'Lingwala', email: '', experience: '1 an', disponibilite: 'Dans 1 semaine', message: "Je suis motivé et ponctuel. J'ai travaillé dans un dépôt de boissons à Lingwala.", cvNom: 'cv-glody-mutombo.pdf', cvUrl: 'demo/cv-glody-mutombo.pdf', statut: 'en_attente', at: now - 26 * 3600000, historique: [{ statut: 'en_attente', at: now - 26 * 3600000 }] },
      )
    }
    db.version = 2
  }
  if (db.version < 3) {
    // v3 : devise + taux, espaces (candidat = cherche un emploi), candidate d'exemple dans le bon espace
    db.devise = db.devise || 'CDF'
    db.parametres = db.parametres || { tauxUSD: 2300 }
    const m = db.users.find((u) => u.id === 'u_cand_1')
    if (m && m.role === 'client') m.role = 'candidat'
    db.users.forEach((u) => { if (!u.espace) u.espace = u.role })
    db.version = 3
  }
  if (db.version < 4) {
    // v4 : comptes pour les nouveaux profils d'artisans d'exemple
    ARTISANS.forEach((a) => {
      if (!db.users.some((u) => String(u.artisanId) === String(a.id))) {
        db.users.push({ id: `u_art_${a.id}`, role: 'artisan', espace: 'artisan', telephone: a.telephone, nom: a.nom, quartier: a.quartier, photo: null, description: a.description, artisanId: a.id, demo: true, createdAt: Date.now() - 100 * JOUR })
      }
    })
    db.version = 4
  }
  if (db.version < 5) {
    // v5 : connexion par e-mail. Comptes d'exemple : mot de passe « Demo2026 »
    const demo = { u_cli_1: 'annie', u_cand_1: 'merveille', u_art_1: 'jeanpierre', u_art_3: 'patrick', u_ent_2: 'kinmarket', u_ent_1: 'congodigital' }
    Object.entries(demo).forEach(([id, nom]) => {
      const u = db.users.find((x) => x.id === id)
      if (u && !u.email) Object.assign(u, { email: `${nom}@demo.mokeework.com`, mdpSel: 'mw-demo', mdpHash: 'f1b1c6d2e4fbb88d1b200224e26168a1d216a36641bdab3c7452885d298f0b26' })
    })
    db.version = 5
  }
  if (db.version < 6) {
    // v6 : le site passe en .com
    db.users.forEach((u) => { if (u.email?.endsWith('@demo.mokeework.cd')) u.email = u.email.replace(/\.cd$/, '.com') })
    db.version = 6
  }
  if (db.version < 7) {
    // v7 : bloc Formation (centres de formation et formations d'exemple)
    db.formations = db.formations || []
    db.inscriptionsFormation = db.inscriptionsFormation || []
    const now = Date.now()
    FORMATEURS_DEMO.forEach((f) => {
      if (!db.users.some((u) => u.id === f.id)) {
        db.users.push({ id: f.id, role: 'formateur', espace: 'formateur', telephone: f.telephone, email: f.email, mdpSel: 'mw-demo', mdpHash: 'f1b1c6d2e4fbb88d1b200224e26168a1d216a36641bdab3c7452885d298f0b26',
          nom: f.nom, quartier: f.quartier, photo: null, description: f.description, demo: true, createdAt: now - 150 * JOUR,
          formateur: { organisme: f.organisme, domaines: f.domaines, ville: f.ville || 'Kinshasa', annees: f.annees } })
      }
    })
    formationsDemo(now).forEach((f) => { if (!db.formations.some((x) => x.id === f.id)) db.formations.push(f) })
    db.version = 7
  }
  if (db.version < 8) {
    // v8 : lien court permanent pour chaque formation (mokeework.com/f/...)
    ;(db.formations || []).forEach((f) => { if (!f.slug) f.slug = slugUnique(f.titre, db.formations.map((x) => x.slug)) })
    db.version = 8
  }
  if (db.version < 9) {
    // v9 : plusieurs entreprises par compte, plusieurs métiers par artisan
    db.entreprises = db.entreprises || []
    db.version = 9
  }
  if (db.version < 10) {
    // v10 : comptes TEST (mot de passe commun : MokeeTest2026). Leurs paiements sont des paiements TEST.
    const now = Date.now()
    const base = { mdpSel: 'mw-test', mdpHash: '8ec9fff10e7a5c71211a1e522ef36c59fe71a3d62a160280c410e99b2c1c32b2', compteTest: true, demo: true, createdAt: now }
    const comptes = [
      { id: 'u_test_client', role: 'client', espace: 'client', email: 'test.client@mokeework.com', nom: 'Client Test', telephone: '243810000101', quartier: 'Gombe' },
      { id: 'u_test_candidat', role: 'candidat', espace: 'candidat', email: 'test.candidat@mokeework.com', nom: 'Candidat Test', telephone: '243810000102', quartier: 'Lemba', parcours: { etudes: 'Licence', filiere: 'Gestion', competences: ['Excel', 'Accueil'], experiences: [], visibleRecruteurs: true } },
      { id: 'u_test_entreprise', role: 'entreprise', espace: 'entreprise', email: 'test.entreprise@mokeework.com', nom: 'Responsable Test', entreprise: 'Entreprise Test SARL', telephone: '243810000103', quartier: 'Gombe', infosEntreprise: { secteur: 'Commerce', taille: '11 à 50 employés' }, description: 'Compte test pour essayer la publication d’offres et le paiement.' },
      { id: 'u_test_artisan', role: 'artisan', espace: 'artisan', email: 'test.artisan@mokeework.com', nom: 'Artisan Test', telephone: '243810000104', quartier: 'Kalamu', artisanId: 'a_test_artisan' },
      { id: 'u_test_formateur', role: 'formateur', espace: 'formateur', email: 'test.formateur@mokeework.com', nom: 'Formateur Test', telephone: '243810000105', quartier: 'Limete', description: 'Centre de formation de test pour essayer la publication et le paiement.', formateur: { organisme: 'Centre de Formation Test', domaines: ['Informatique'], ville: 'Kinshasa', annees: 3 } },
      { id: 'u_test_apprenant', role: 'apprenant', espace: 'apprenant', email: 'test.apprenant@mokeework.com', nom: 'Apprenant Test', telephone: '243810000106', quartier: 'Ngaliema', apprenant: { niveau: 'Diplôme d’État', interets: ['Informatique', 'Couture et mode'] } },
    ]
    comptes.forEach((c) => { if (!db.users.some((u) => u.id === c.id || u.email === c.email)) db.users.push({ photo: null, ...base, ...c }) })
    if (!db.artisansCustom.some((a) => a.id === 'a_test_artisan')) {
      db.artisansCustom.push({
        id: 'a_test_artisan', custom: true, nom: 'Artisan Test', prenom: 'Artisan', metier: 'Électricien', quartier: 'Kalamu', experience: 3, note: 0, avis: 0,
        prix: 20000, devise: 'CDF', unite: 'intervention', disponible: true, telephone: '243810000104', photo: null, photoData: null, pieceIdentite: null,
        langues: ['Français', 'Lingala'], description: 'Fiche test pour essayer la validation du métier et le paiement.', services: [{ nom: 'Intervention électricien', prix: 20000 }],
        galerie: [], galerieData: [], commentaires: [], createdAt: now, realisations: [], zones: ['Kalamu'], horaires: '',
        statut: 'attente_paiement', proprietaireId: 'u_test_artisan', principal: true, compteTest: true,
      })
    }
    db.version = 10
  }
  if (db.version < 11) {
    // v11 : produits et services des entreprises
    db.produits = db.produits || []
    db.version = 11
  }
  if (db.version < 12) {
    // v12 : j'aime et commentaires
    db.jaimes = db.jaimes || []; db.commentaires = db.commentaires || []
    db.version = 12
  }
  return db
}

function charger() {
  try {
    const brut = localStorage.getItem(KEY)
    if (brut) return migrer({ ...vide(), ...JSON.parse(brut) })
  } catch { /* stockage indisponible : on repart de zéro */ }
  return seed()
}

let db = charger()
const abonnes = new Set()

function sauver() {
  try { localStorage.setItem(KEY, JSON.stringify(db)) }
  catch { console.warn('MokeeWork : stockage local plein ou indisponible') }
}
sauver()

export const getDB = () => db

// Modifie la base : fn reçoit une copie modifiable
export function modifier(fn) {
  const copie = structuredClone(db)
  const r = fn(copie)
  db = copie
  sauver()
  abonnes.forEach((l) => l())
  ecouteurs.forEach((l) => l())
  return r
}
// Envoi au serveur après chaque modification (voir sync.js)
const ecouteurs = new Set()
export const surModification = (l) => { ecouteurs.add(l); return () => ecouteurs.delete(l) }
// Données reçues du serveur : appliquées sans être renvoyées
export function appliquer(fn) {
  const copie = structuredClone(db)
  fn(copie)
  db = copie
  sauver()
  abonnes.forEach((l) => l())
}
// Déconnexion : on repart des exemples ; les préférences de l'appareil restent
export function reinitialiserPartage() {
  const garde = { devise: db.devise, position: db.position }
  db = { ...seed(), ...garde }
  sauver()
  abonnes.forEach((l) => l())
}

const subscribe = (l) => { abonnes.add(l); return () => abonnes.delete(l) }

// Synchronise entre plusieurs onglets ouverts
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY && e.newValue) { try { db = { ...vide(), ...JSON.parse(e.newValue) }; abonnes.forEach((l) => l()) } catch { /* ignore */ } }
  })
}

export function useDB() {
  return useSyncExternalStore(subscribe, getDB, getDB)
}

export const useMoi = () => {
  const d = useDB()
  return d.users.find((u) => u.id === d.session && !u.banni) || null
}

// Redessine les pages sans changer la base (ex. profils réels reçus du serveur)
export function rafraichir() {
  db = { ...db }; abonnes.forEach((l) => l())
}

export function reinitialiser() {
  db = seed(); sauver(); abonnes.forEach((l) => l())
}

export const uid = (p = 'id') => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
export { JOUR }
