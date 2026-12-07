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
  db.candidatures.some((c) => meme(c.emploiId, emploiId) && (moiId ? c.userId === moiId : c.userId === null))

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
