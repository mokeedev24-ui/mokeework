// Fonctions de lecture : elles combinent les données de base (src/data)
// avec ce qui a été ajouté/modifié par les utilisateurs (src/services/db.js).
import { ARTISANS } from '../data/artisans'
import { EMPLOIS } from '../data/emplois'
import { JOUR } from './db'
import { coordsArtisan, distanceKm, COORDS } from './geo'
import { ENTREPRISES_DEMO } from '../data/entreprises'

const meme = (a, b) => String(a) === String(b)

export function enrichirArtisan(a0, db) {
  const p = db.artisanPatch[a0.id] || {}
  // Infos de profil ajoutées par un artisan d'exemple (zones, horaires, réalisations…)
  const a = { ...a0, ...(p.profil || {}) }
  // Réalisations : celles de l'artisan, sinon les photos de sa galerie d'exemple
  if (!a.realisations?.length && a.galerie?.length) {
    a.realisations = a.galerie.map((g, i) => ({ id: `g${i}`, unsplash: g, legende: `${a.metier} – réalisation ${i + 1}`, auTravail: false }))
  }
  const avisUsers = db.avis.filter((r) => meme(r.artisanId, a.id))
  const baseN = a.avis || 0
  const n = baseN + avisUsers.length
  const total = (a.note || 0) * baseN + avisUsers.reduce((s, r) => s + r.note, 0)
  const user = db.users.find((u) => meme(u.artisanId, a.id))
  // Badge Vérifié : pièce d'identité + photo fournies ET contrôle validé
  const documentsOk = a.custom ? Boolean(a.pieceIdentite && a.photoData) : true
  const verifie = documentsOk && (a.custom ? Boolean(p.verifieAdmin) : (p.verifieAdmin ?? a.verifie))
  return {
    ...a,
    note: n ? Math.round((total / n) * 10) / 10 : 0,
    avis: n,
    avisUtilisateurs: avisUsers.sort((x, y) => y.at - x.at),
    premium: (p.premiumJusquau || 0) > Date.now(),
    premiumJusquau: p.premiumJusquau || null,
    verifie,
    documentsOk,
    disponible: p.disponible ?? a.disponible,
    banni: Boolean(p.banni || p.supprime || user?.banni),
    userId: user?.id || null,
    coords: coordsArtisan(a),
  }
}

export function tousLesArtisans(db) {
  return [...ARTISANS, ...db.artisansCustom].map((a) => enrichirArtisan(a, db))
}

// Artisans visibles par l'utilisateur (sans les bannis ni ceux qu'il a bloqués)
export function artisansVisibles(db, moiId) {
  const bloques = (moiId && db.blocages[moiId]) || []
  return tousLesArtisans(db).filter((a) => !a.banni && !bloques.some((b) => meme(b, a.id)))
}

export const trouverArtisan = (db, id) => {
  const a = [...ARTISANS, ...db.artisansCustom].find((x) => meme(x.id, id))
  return a ? enrichirArtisan(a, db) : null
}

// Position de référence pour "Plus proche" : GPS, sinon quartier du profil
export function positionReference(db, moi) {
  if (db.position) return [db.position.lat, db.position.lng]
  if (moi?.quartier && COORDS[moi.quartier]) return COORDS[moi.quartier]
  return null
}
export const distanceArtisan = (a, pos) => (pos ? distanceKm(pos, a.coords) : null)

// ---------- Emplois ----------
export function tousLesEmplois(db) {
  const now = Date.now()
  const entUser = (nom) => db.users.find((u) => u.role === 'entreprise' && u.entreprise === nom)?.id || null
  const base = EMPLOIS.map((e) => ({ ...e, ...(db.emploiPatch[e.id] || {}), statut: db.emploiPatch[e.id]?.statut || 'publiee', entrepriseUserId: entUser(e.entreprise) }))
  const custom = db.emploisCustom.map((e) => ({
    ...e,
    joursDepuis: e.publieLe ? Math.floor((now - e.publieLe) / JOUR) : 0,
    statut: e.statut === 'publiee' && e.expireLe && e.expireLe < now ? 'expiree' : e.statut,
  }))
  return [...custom, ...base]
}
export const emploisPublies = (db) => tousLesEmplois(db).filter((e) => e.statut === 'publiee')
export const trouverEmploi = (db, id) => tousLesEmplois(db).find((e) => meme(e.id, id))

export const dejaPostule = (db, emploiId, moiId) =>
  db.candidatures.some((c) => meme(c.emploiId, emploiId) && Boolean(moiId) && c.userId === moiId)

// ---------- Divers ----------
export const cleFavoris = (moi) => moi?.id || 'invite'
export const estFavori = (db, moi, artisanId) => (db.favoris[cleFavoris(moi)] || []).some((x) => meme(x, artisanId))
export const estFavoriEmploi = (db, moi, emploiId) => (db.favorisEmplois[cleFavoris(moi)] || []).some((x) => meme(x, emploiId))

export const notifsNonLues = (db, moiId) => db.notifications.filter((n) => n.userId === moiId && !n.lu).length

export function messagesNonLus(db, moiId) {
  const mesConvs = db.conversations.filter((c) => c.clientId === moiId || c.artisanUserId === moiId).map((c) => c.id)
  return db.messages.filter((m) => mesConvs.includes(m.convId) && m.from !== moiId && !m.vu).length
}

export const STATUTS_DEMANDE = {
  en_attente: { label: 'En attente', cls: 'bg-amber-50 text-amber-700' },
  acceptee: { label: 'Acceptée', cls: 'bg-sky-50 text-sky-700' },
  en_cours: { label: 'En cours', cls: 'bg-violet-50 text-violet-700' },
  terminee: { label: 'Terminée', cls: 'bg-brand-50 text-brand-600' },
  annulee: { label: 'Annulée', cls: 'bg-slate-100 text-slate-500' },
  refusee: { label: 'Refusée', cls: 'bg-rouge-50 text-rouge-700' },
}
export const STATUTS_CANDIDATURE = {
  en_attente: { label: 'En attente', cls: 'bg-amber-50 text-amber-700' },
  acceptee: { label: 'Retenu(e)', cls: 'bg-sky-50 text-sky-700' },
  entretien: { label: 'Entretien prévu', cls: 'bg-violet-50 text-violet-700' },
  engage: { label: 'Engagé(e)', cls: 'bg-brand text-white' },
  refusee: { label: 'Non retenu(e)', cls: 'bg-slate-100 text-slate-500' },
}
export const STATUTS_PAIEMENT = {
  en_attente: { label: 'En attente de confirmation', cls: 'bg-amber-50 text-amber-700' },
  confirme: { label: 'Confirmé', cls: 'bg-brand-50 text-brand-600' },
  refuse: { label: 'Refusé', cls: 'bg-rouge-50 text-rouge-700' },
}
export const METHODES = {
  mokeepay: 'MokeePay', orange: 'Orange Money', airtel: 'Airtel Money', especes: 'Espèces',
}

// ---------- Entreprises (page publique, cartes d'offres) ----------

// photos : { facade: { cle } | { unsplash }, rue, interieur, equipe }
export function entreprisePublique(db, userId) {
  const u = db.users.find((x) => x.id === userId && x.role !== 'admin')
  if (!u || !u.entreprise) return null
  const demo = ENTREPRISES_DEMO[u.entreprise] || {}
  const photos = {}
  for (const k of ['facade', 'rue', 'interieur', 'equipe']) {
    if (u.photosEntreprise?.[k]) photos[k] = { cle: u.photosEntreprise[k] }
    else if (demo.photos?.[k]) photos[k] = { unsplash: demo.photos[k] }
  }
  const offres = tousLesEmplois(db).filter((e) => e.entrepriseUserId === u.id)
  return {
    id: u.id, nom: u.entreprise, logo: u.photo || null, couleur: offres[0]?.couleur || '#0B2545',
    photos, description: u.description || demo.description || '',
    secteur: u.infosEntreprise?.secteur || demo.secteur || '', taille: u.infosEntreprise?.taille || demo.taille || '',
    site: u.infosEntreprise?.site || '', quartier: u.quartier, adresse: u.adresse,
    verifiee: Boolean(u.entrepriseVerifiee), banni: Boolean(u.banni), telephone: u.telephone, email: u.email,
    offres, offresEnLigne: offres.filter((e) => e.statut === 'publiee'),
  }
}
export const entrepriseDeLOffre = (db, e) => (e?.entrepriseUserId ? entreprisePublique(db, e.entrepriseUserId) : null)

// ======================= FORMATIONS =======================
export const STATUTS_INSCRIPTION = {
  inscrit: { label: 'Inscription envoyée', cls: 'bg-amber-50 text-amber-700' },
  confirme: { label: 'Place confirmée', cls: 'bg-brand-50 text-brand-600' },
  refuse: { label: 'Non retenue', cls: 'bg-rouge-50 text-rouge-700' },
  annule: { label: 'Annulée', cls: 'bg-slate-100 text-slate-500' },
}
export const STATUTS_FORMATION = {
  attente_paiement: { label: 'En attente de paiement', cls: 'bg-amber-50 text-amber-700' },
  publiee: { label: 'En ligne', cls: 'bg-brand-50 text-brand-600' },
  pause: { label: 'Inscriptions en pause', cls: 'bg-slate-100 text-slate-600' },
  cloturee: { label: 'Clôturée', cls: 'bg-slate-100 text-slate-500' },
  retiree: { label: 'Retirée', cls: 'bg-rouge-50 text-rouge-700' },
}
const inscriptionActive = (i) => ['inscrit', 'confirme'].includes(i.statut)
export const inscritsFormation = (db, id) => (db.inscriptionsFormation || []).filter((i) => i.formationId === id && inscriptionActive(i))

// Où en est la formation dans le temps (pour l'apprenant)
export function etatFormation(db, f, now = Date.now()) {
  const debut = new Date(f.dateDebut + 'T08:00:00').getTime()
  const fin = new Date((f.dateFin || f.dateDebut) + 'T18:00:00').getTime()
  const pris = (f.inscritsDemo || 0) + inscritsFormation(db, f.id).length
  const restantes = Math.max(0, (Number(f.places) || 0) - pris)
  const joursAvant = Math.ceil((debut - now) / 86400000)
  let cle
  if (f.statut === 'pause') cle = 'pause'
  else if (now > fin) cle = 'terminee'
  else if (now >= debut) cle = 'en_cours'
  else if (restantes === 0) cle = 'complet'
  else if (joursAvant <= 7) cle = 'bientot'
  else cle = 'ouvert'
  const ETATS = {
    ouvert: { label: 'Inscriptions ouvertes', cls: 'bg-brand text-white' },
    bientot: { label: joursAvant <= 1 ? 'Commence demain' : `Commence dans ${joursAvant} jours`, cls: 'bg-amber-400 text-amber-950' },
    complet: { label: 'Complet', cls: 'bg-rouge text-white' },
    en_cours: { label: 'En cours', cls: 'bg-violet-600 text-white' },
    terminee: { label: 'Terminée', cls: 'bg-slate-500 text-white' },
    pause: { label: 'Inscriptions en pause', cls: 'bg-slate-500 text-white' },
  }
  return { cle, ...ETATS[cle], pris, restantes, joursAvant, ouverte: ['ouvert', 'bientot'].includes(cle), debut, fin }
}

export const toutesFormations = (db) => db.formations || []
export const trouverFormation = (db, id) => toutesFormations(db).find((f) => String(f.id) === String(id) || (f.slug && f.slug === String(id).toLowerCase()))
// Lien court permanent d'une formation
export const lienFormation = (f, complet = true) => `${complet ? 'https://' : ''}mokeework.com/f/${f.slug || f.id}`
// Formations visibles par le public (formateur non suspendu, formation payée et pas retirée)
export function formationsVisibles(db) {
  const bannis = new Set(db.users.filter((u) => u.banni).map((u) => u.id))
  return toutesFormations(db).filter((f) => ['publiee', 'pause'].includes(f.statut) && !bannis.has(f.formateurUserId) && etatFormation(db, f).cle !== 'terminee')
}
export const formateurDe = (db, f) => db.users.find((u) => u.id === f?.formateurUserId) || null
export const monInscription = (db, formationId, userId) => userId ? (db.inscriptionsFormation || []).find((i) => i.formationId === formationId && i.userId === userId && i.statut !== 'annule') : null
