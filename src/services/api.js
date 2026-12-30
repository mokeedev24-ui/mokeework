// ============================================================
//  MokeeWork – couche "API"
//  Aujourd'hui : tout est enregistré dans le navigateur (db.js).
//  Demain : remplace le corps de chaque fonction par un fetch() vers
//  ton serveur (même nom, mêmes paramètres, même résultat).
//  Toutes les fonctions sont async pour que ce changement soit transparent.
// ============================================================
import { modifier, getDB, uid, JOUR } from './db'
import { trouverArtisan, trouverEmploi, tousLesEmplois, trouverFormation, etatFormation, entreprisesDe, metiersDe } from './selectors'
import { TARIFS, DEMO_MODE, DUREE_PREMIUM_JOURS, DUREE_OFFRE_JOURS, DUREE_PRODUIT_JOURS, OBJETS_GRATUITS, ADMINS } from '../config'
import { norm } from '../lib/utils'
import { slugUnique } from '../lib/slug'
import { estVerifie, cleVerification, candidatureServeur } from '../lib/verification'
import { taux, formatMontant } from '../lib/monnaie'
import { SYNC_ACTIF, authGoogle, authCreer, authMdp, authMigrer, apresConnexion, fermerSession, changerMdpServeur, activerAdminServeur, supprimerCompteServeur, modePayant } from './sync'

const meme = (a, b) => String(a) === String(b)
const pause = (ms = 250) => new Promise((r) => setTimeout(r, ms))
const erreur = (m) => { throw new Error(m) }

function moiOuErreur(d) {
  const u = d.users.find((x) => x.id === d.session && !x.banni)
  if (!u) erreur('Connecte-toi pour continuer.')
  return u
}

function notifier(d, userId, type, titre, texte, lien) {
  if (!userId) return
  // L'utilisateur a désactivé ce type de notification dans ses paramètres
  const u = d.users.find((x) => x.id === userId)
  if (u?.preferences?.notifs?.[type] === false) return
  d.notifications.unshift({ id: uid('n'), userId, type, titre, texte, lien, lu: false, at: Date.now() })
  d.notifications = d.notifications.slice(0, 300)
}

// "0812345678", "+243 81 234 5678", "812345678" -> "243812345678"
export function normaliserTel(t = '') {
  let n = String(t).replace(/\D/g, '')
  if (n.startsWith('00')) n = n.slice(2)
  if (n.startsWith('0')) n = '243' + n.slice(1)
  if (n.length === 9) n = '243' + n
  return n
}
export const telValide = (t) => /^243[89]\d{8}$/.test(normaliserTel(t))
export const afficherTel = (t) => {
  const n = normaliserTel(t)
  return n.length === 12 ? `+${n.slice(0, 3)} ${n.slice(3, 5)} ${n.slice(5, 8)} ${n.slice(8)}` : t
}

// ======================= COMPTE =======================

// En production : ton serveur envoie le code par WhatsApp (API WhatsApp Business) ou SMS.
export async function envoyerOTP(telephone) {
  const tel = normaliserTel(telephone)
  if (!telValide(tel)) erreur('Numéro invalide. Exemple : 081 234 5678')
  const code = String(Math.floor(100000 + Math.random() * 900000))
  modifier((d) => { d.otp = { telephone: tel, code, expire: Date.now() + 5 * 60000, essais: 0 } })
  await pause(600)
  return { telephone: tel, codeDemo: code } // codeDemo n'existera plus quand le serveur enverra le vrai code
}

export async function verifierOTP(telephone, code) {
  const tel = normaliserTel(telephone)
  await pause(400)
  const r = modifier((d) => {
    const o = d.otp
    if (!o || o.telephone !== tel) erreur('Demande un nouveau code.')
    if (Date.now() > o.expire) erreur('Code expiré. Demande un nouveau code.')
    if (o.essais >= 5) erreur('Trop d’essais. Demande un nouveau code.')
    // on enregistre l'essai raté avant de signaler l'erreur
    if (o.code !== String(code).trim()) { o.essais += 1; return { faux: true } }
    d.otp = { ...o, valide: true }
    const u = d.users.find((x) => x.telephone === tel)
    if (u?.banni) erreur('Ce compte a été suspendu. Contacte contact@mokeework.com.')
    if (u) { d.session = u.id; d.otp = null; d.connexionEnCours = null; return { nouveau: false, user: u } }
    d.connexionEnCours = { via: 'whatsapp', telephone: tel }
    return { nouveau: true }
  })
  if (r.faux) erreur('Code incorrect. Vérifie et réessaie.')
  return r
}

// ---------- Connexion par e-mail + mot de passe MokeeWork ----------
// Le mot de passe n'est jamais gardé en clair : seulement son empreinte (SHA-256 + sel).
// En production, ces deux fonctions appelleront le serveur (qui utilisera bcrypt).
const emailValide = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e).trim())
async function empreinte(sel, mdp) {
  const texte = `${sel}:${mdp}`
  if (globalThis.crypto?.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texte))
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
  }
  let h = 2166136261
  for (const c of texte) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return 'f' + (h >>> 0).toString(16)
}

export async function creerCompteEmail({ email, motDePasse, confirmation }) {
  const e = String(email || '').trim().toLowerCase()
  if (!emailValide(e)) erreur('Adresse e-mail invalide.')
  if (!motDePasse || motDePasse.length < 8) erreur('Le mot de passe doit avoir au moins 8 caractères.')
  if (confirmation !== undefined && confirmation !== motDePasse) erreur('Les deux mots de passe ne sont pas identiques.')
  if (getDB().users.some((u) => u.email && u.email.toLowerCase() === e)) erreur('Un compte existe déjà avec cet e-mail. Connecte-toi.')
  if (estEmailAdmin(e)) erreur('Cette adresse est réservée à l’administration de MokeeWork.')
  if (SYNC_ACTIF) {
    // Compte créé sur le serveur : le mot de passe n'est jamais gardé sur le téléphone
    const r = await authCreer(e, motDePasse)
    modifier((d) => { d.connexionEnCours = { via: 'email', email: e, uid: r.uid } })
    return { nouveau: true }
  }
  const sel = uid('s')
  const hash = await empreinte(sel, motDePasse)
  await pause(300)
  modifier((d) => { d.connexionEnCours = { via: 'email', email: e, mdpSel: sel, mdpHash: hash } })
  return { nouveau: true }
}

// Après une connexion acceptée par le serveur : le compte est récupéré (ou envoyé s'il n'existait que sur ce téléphone)
async function entrerAvecServeur(r, { email, profil } = {}) {
  await apresConnexion()
  const d = getDB()
  let u = d.users.find((x) => x.id === r.uid)
  if (u?.banni) erreur('Ce compte a été suspendu. Contacte contact@mokeework.com.')
  if (!u && r.admin) {
    modifier((db) => {
      db.users.push({ id: r.uid, role: 'admin', espace: 'admin', email: r.email, googleSub: profil?.sub, nom: profil?.nom || 'Administrateur', photo: profil?.photo || null, telephone: '', quartier: '', createdAt: Date.now() })
    })
    u = getDB().users.find((x) => x.id === r.uid)
  }
  if (u) {
    modifier((db) => { db.session = u.id; db.connexionEnCours = null; db.otp = null })
    return { nouveau: false, admin: u.role === 'admin', user: u }
  }
  // Nouveau compte : il choisit sa rubrique
  modifier((db) => { db.connexionEnCours = { via: profil ? 'google' : 'email', email: r.email || email, uid: r.uid, ...(profil ? { sub: profil.sub, nom: profil.nom, photo: profil.photo || null } : {}) } })
  return { nouveau: true }
}

export async function connexionEmail({ email, motDePasse }) {
  const e = String(email || '').trim().toLowerCase()
  if (!emailValide(e)) erreur('Adresse e-mail invalide.')
  if (!motDePasse) erreur('Écris ton mot de passe.')
  if (SYNC_ACTIF) {
    const local = getDB().users.find((x) => x.email && x.email.toLowerCase() === e)
    try {
      return await entrerAvecServeur(await authMdp(e, motDePasse), { email: e })
    } catch (x) {
      if (x.status !== 404) throw x
      // Ancien compte enregistré seulement sur ce téléphone : on le place sur le serveur
      if (local?.mdpHash && !local.demo) return entrerAvecServeur(await authMigrer(e, motDePasse, local.mdpSel, local.mdpHash, local.id), { email: e })
      if (!local?.demo) throw x
      // Comptes d'exemple : restent sur le téléphone
    }
  }
  const u = getDB().users.find((x) => x.email && x.email.toLowerCase() === e)
  await pause(400)
  if (!u) erreur('Aucun compte avec cet e-mail. Crée un compte.')
  if (!u.mdpHash) erreur('Ce compte utilise Google. Appuie sur « Continuer avec Google ».')
  if ((await empreinte(u.mdpSel, motDePasse)) !== u.mdpHash) erreur('Mot de passe incorrect.')
  if (u.banni) erreur('Ce compte a été suspendu. Contacte contact@mokeework.com.')
  modifier((d) => { d.session = u.id; d.connexionEnCours = null })
  return { nouveau: false, user: u }
}

export const estEmailAdmin = (e) => ADMINS.includes(String(e || '').trim().toLowerCase())
export const estAdmin = (u) => Boolean(u && (u.role === 'admin' || estEmailAdmin(u.email)) && !u.banni)

// ---------- Connexion Google ----------
// profil = { sub, email, nom, photo } lu dans le jeton Google.
// ATTENTION : en production, le serveur doit vérifier la signature du jeton Google.
export async function connexionGoogle(profil) {
  if (SYNC_ACTIF && profil?.credential) {
    // Le serveur vérifie la signature du jeton Google
    const e = String(profil.email || '').toLowerCase()
    const local = getDB().users.find((x) => !x.demo && ((profil.sub && x.googleSub === profil.sub) || (x.email && x.email.toLowerCase() === e)))
    const r = await authGoogle(profil.credential, local?.id)
    return entrerAvecServeur(r, { profil: { sub: profil.sub, nom: profil.nom, photo: profil.photo, ...(r.profil || {}) } })
  }
  await pause(300)
  return modifier((d) => {
    if (!profil?.email) erreur('Connexion Google impossible. Réessaie.')
    const u = d.users.find((x) => (profil.sub && x.googleSub === profil.sub) || (x.email && x.email.toLowerCase() === profil.email.toLowerCase()))
    if (u?.banni) erreur('Ce compte a été suspendu. Contacte contact@mokeework.com.')
    if (u) {
      if (!u.googleSub) u.googleSub = profil.sub
      if (!u.photo && profil.photo) u.photo = profil.photo
      d.session = u.id; d.connexionEnCours = null
      return { nouveau: false, user: u }
    }
    // Administrateur : compte créé directement, sans passer par le choix d'espace
    if (estEmailAdmin(profil.email)) {
      const a = { id: uid('u'), role: 'admin', espace: 'admin', email: profil.email.toLowerCase(), googleSub: profil.sub, nom: profil.nom || 'Administrateur', photo: profil.photo || null, telephone: '', quartier: 'Gombe', createdAt: Date.now() }
      d.users.push(a); d.session = a.id; d.connexionEnCours = null
      return { nouveau: false, admin: true, user: a }
    }
    d.connexionEnCours = { via: 'google', sub: profil.sub, email: profil.email, nom: profil.nom, photo: profil.photo || null }
    return { nouveau: true }
  })
}

export async function annulerConnexion() {
  modifier((d) => { d.connexionEnCours = null; d.otp = null })
}

// ---------- Espaces ----------
// candidat = « Trouver un emploi », client = « Trouver un artisan »,
// artisan / entreprise = « Proposer mes services / Recruter »
export const ESPACES = {
  candidat: 'Trouver un emploi',
  client: 'Trouver un artisan',
  artisan: 'Espace artisan',
  entreprise: 'Espace entreprise',
  apprenant: 'Me former',
  formateur: 'Espace formateur',
}

// Rubriques d'un compte : 1 choisie à l'inscription + 1 facultative ajoutée dans les paramètres
export const MAX_RUBRIQUES = 2
export function rubriquesDe(u) {
  if (!u || u.role === 'admin') return []
  if (Array.isArray(u.rubriques) && u.rubriques.length) return u.rubriques
  // Anciens comptes : on garde les espaces déjà remplis (rien n'est retiré)
  return [...new Set([u.role, ...Object.keys(ESPACES).filter((e) => espaceComplet(u, e))])].filter((e) => ESPACES[e])
}

// L'utilisateur a-t-il déjà rempli ce qu'il faut pour cet espace ?
export function espaceComplet(u, espace) {
  if (!u) return false
  if (espace === 'candidat') return Boolean(u.identite?.dateNaissance && u.adresse?.avenue)
  if (espace === 'client') return Boolean(u.adresse?.avenue)
  if (espace === 'artisan') return Boolean(u.artisanId)
  if (espace === 'entreprise') return Boolean(u.entreprise)
  if (espace === 'apprenant') return Boolean(u.apprenant)
  if (espace === 'formateur') return Boolean(u.formateur?.organisme)
  return false
}

function age(dateNaissance) {
  const n = new Date(dateNaissance), a = new Date()
  let x = a.getFullYear() - n.getFullYear()
  if (a < new Date(a.getFullYear(), n.getMonth(), n.getDate())) x -= 1
  return x
}

// Crée le compte (première fois) ou complète / change l'espace d'un compte existant
export async function rejoindreEspace(espace, infos = {}) {
  await pause()
  return modifier((d) => {
    if (!ESPACES[espace]) erreur('Espace inconnu.')
    let u = d.users.find((x) => x.id === d.session && !x.banni)
    const c = d.connexionEnCours || (d.otp?.valide ? { via: 'whatsapp', telephone: d.otp.telephone } : null)
    if (!u && !c) erreur('Connecte-toi d’abord.')
    const rubriquesAvant = u ? rubriquesDe(u) : []
    if (!rubriquesAvant.includes(espace) && rubriquesAvant.length >= MAX_RUBRIQUES) erreur('Tu as déjà 2 rubriques. C’est le maximum pour un compte.')

    // Téléphone WhatsApp : déjà vérifié par code, ou saisi (connexion Google)
    let telephone = u?.telephone || c?.telephone
    if (!telephone) {
      telephone = normaliserTel(infos.telephone)
      if (!telValide(telephone)) erreur('Numéro WhatsApp invalide. Exemple : 081 234 5678')
      if (d.users.some((x) => x.telephone === telephone)) erreur('Ce numéro WhatsApp est déjà utilisé par un autre compte.')
    }
    const commune = infos.commune || u?.quartier
    if (!commune) erreur('Choisis ta commune.')
    const adresse = { quartier: (infos.quartierAdresse ?? u?.adresse?.quartier ?? '').trim(), avenue: (infos.avenue ?? u?.adresse?.avenue ?? '').trim(), numero: (infos.numero ?? u?.adresse?.numero ?? '').trim() }

    let nom = (infos.nom || u?.nom || c?.nom || '').trim()
    if (espace === 'candidat') {
      const i = { nom: (infos.nomFamille || '').trim(), postnom: (infos.postnom || '').trim(), prenom: (infos.prenom || '').trim(), sexe: infos.sexe, dateNaissance: infos.dateNaissance, lieuNaissance: (infos.lieuNaissance || '').trim(), nationalite: (infos.nationalite || '').trim(), etatCivil: infos.etatCivil || '' }
      if (!i.nom || !i.prenom) erreur('Écris ton nom et ton prénom.')
      if (!i.sexe) erreur('Choisis ton sexe.')
      if (!i.dateNaissance) erreur('Indique ta date de naissance.')
      if (age(i.dateNaissance) < 16) erreur('Il faut avoir au moins 16 ans pour chercher un emploi sur MokeeWork.')
      if (!i.lieuNaissance) erreur('Indique ton lieu de naissance.')
      if (!i.nationalite) erreur('Indique ta nationalité.')
      if (!adresse.quartier || !adresse.avenue) erreur('Complète ton adresse : quartier et avenue.')
      infos.identite = i
      nom = [i.prenom, i.nom, i.postnom].filter(Boolean).join(' ')
    }
    if (espace === 'client' && (!adresse.quartier || !adresse.avenue)) erreur('Complète ton adresse : quartier et avenue.')
    if (!nom || nom.length < 3) erreur('Écris ton nom complet.')
    if (espace === 'entreprise' && !(infos.entreprise || u?.entreprise)) erreur('Écris le nom de ton entreprise.')
    if (espace === 'artisan' && !u?.artisanId && !infos.metier) erreur('Choisis ton métier.')
    if (espace === 'artisan' && !u?.artisanId) {
      const pb = problemeRealisations(infos.realisations || [])
      if (pb) erreur(pb)
    }
    if (espace === 'formateur' && !(infos.organisme || u?.formateur?.organisme)) erreur('Écris le nom de ton centre de formation (ou ton nom si tu formes seul).')
    if (espace === 'formateur' && !u?.formateur && (!infos.description || infos.description.trim().length < 20)) erreur('Présente ton centre en quelques phrases (20 caractères minimum).')
    if (espace === 'entreprise' && !u?.entreprise) {
      if (!infos.photo) erreur('Ajoute le logo de ton entreprise (obligatoire).')
      const pe = infos.photosEntreprise || {}
      if (['facade', 'rue', 'interieur', 'equipe'].some((k) => !pe[k])) erreur('Ajoute les 4 photos de ton entreprise : façade, avenue, intérieur et équipe au travail.')
    }

    const nouveau = !u
    if (nouveau) {
      u = { id: c?.uid || uid('u'), telephone, email: c?.email || '', googleSub: c?.sub || null, photo: c?.photo || null, createdAt: Date.now() }
      if (c?.mdpHash) { u.mdpHash = c.mdpHash; u.mdpSel = c.mdpSel }
      if (c?.via === 'email') u.motDePasse = true
      d.users.push(u)
    }
    Object.assign(u, { nom, quartier: commune, adresse, role: espace, espace })
    u.rubriques = [...new Set([...rubriquesAvant, espace])]
    if (infos.photo) u.photo = infos.photo
    if (infos.description !== undefined && infos.description !== '') u.description = infos.description
    if (u.description === undefined) u.description = ''
    if (infos.email) u.email = infos.email
    if (infos.identite) u.identite = infos.identite
    if (espace === 'entreprise' && infos.entreprise) u.entreprise = infos.entreprise.trim()
    if (espace === 'entreprise' && infos.photosEntreprise) u.photosEntreprise = infos.photosEntreprise
    if (espace === 'apprenant') u.apprenant = { niveau: infos.niveauEtudes || u.apprenant?.niveau || '', interets: infos.interets || u.apprenant?.interets || [] }
    if (espace === 'formateur') u.formateur = { ...(u.formateur || {}), organisme: (infos.organisme || u.formateur?.organisme || '').trim(), domaines: infos.domainesFormation || u.formateur?.domaines || [], ville: infos.ville || u.formateur?.ville || 'Kinshasa', annees: Number(infos.annees) || u.formateur?.annees || 0, site: infos.site || u.formateur?.site || '' }
    if (espace === 'artisan' && !u.artisanId) {
      const artisanId = uid('a')
      d.artisansCustom.push({ ...nouvelArtisan(artisanId, u, infos), statut: 'attente_paiement', proprietaireId: u.id, principal: true })
      u.artisanId = artisanId
    }
    d.session = u.id
    d.connexionEnCours = null
    d.otp = null
    if (nouveau) {
      notifier(d, u.id, 'bienvenue', 'Bienvenue sur MokeeWork !', espace === 'artisan'
        ? 'Ton profil est en ligne en version Gratuite. Passe Premium pour apparaître en haut.'
        : espace === 'candidat' ? 'Ton profil est prêt. Postule aux offres en 1 clic.'
        : espace === 'apprenant' ? 'Découvre les formations près de chez toi. L’inscription est gratuite.'
        : espace === 'formateur' ? 'Publie ta première formation : les apprenants s’inscrivent gratuitement.' : 'Ton compte est prêt.', espace === 'artisan' ? '/compte' : espace === 'apprenant' ? '/formations' : '/')
    }
    return u
  })
}

// Changer d'espace sans rien remplir (quand l'espace est déjà complet)
export async function changerEspace(espace) {
  return modifier((d) => {
    const u = moiOuErreur(d)
    if (!rubriquesDe(u).includes(espace)) erreur('Ajoute d’abord cette rubrique dans les paramètres de ton profil.')
    if (!espaceComplet(u, espace)) erreur('Complète d’abord ton profil pour cet espace.')
    u.role = espace; u.espace = espace
    return u
  })
}

// Ancienne inscription (formulaire de /connexion) : passe par rejoindreEspace
export async function inscrire(infos) {
  return rejoindreEspace(infos.role, { ...infos, commune: infos.quartier, avenue: infos.avenue || '-', quartierAdresse: infos.quartierAdresse || infos.quartier })
}

function nouvelArtisan(id, user, i) {
  const devise = i.devise === 'USD' ? 'USD' : 'CDF'
  const prix = Math.max(devise === 'USD' ? 1 : 1000, Number(i.prix) || (devise === 'USD' ? 5 : 10000))
  return {
    devise,
    id, custom: true, nom: user.nom, prenom: user.nom.split(' ')[0], metier: i.metier, quartier: user.quartier,
    experience: Number(i.experience) || 0, note: 0, avis: 0, prix, unite: 'intervention', disponible: true,
    telephone: user.telephone, photo: null, photoData: i.photo || null, pieceIdentite: i.pieceIdentite || null,
    langues: ['Français', 'Lingala'], description: i.description || '',
    services: i.services?.length ? i.services : [{ nom: `Intervention ${i.metier.toLowerCase()}`, prix }],
    galerie: [], galerieData: [], commentaires: [], createdAt: Date.now(),
    realisations: i.realisations || [], zones: i.zones || [user.quartier], horaires: i.horaires || '',
  }
}

// Mêmes règles que dans le formulaire (3 à 8 photos, une photo au travail, une description chacune)
function problemeRealisations(liste) {
  if (liste.length < 3) return 'Ajoute au moins 3 photos de tes réalisations (5 conseillées).'
  if (liste.length > 8) return '8 photos de réalisations au maximum.'
  if (!liste.some((r) => r.auTravail)) return 'Ajoute une photo de toi en train de travailler (obligatoire).'
  if (liste.some((r) => !r.legende?.trim())) return 'Écris une petite description sous chaque photo.'
  return null
}

export async function deconnexion() {
  modifier((d) => { d.session = null })
  await fermerSession()
}

export async function majProfil(patch) {
  await pause()
  return modifier((d) => {
    const u = moiOuErreur(d)
    if (patch.nom !== undefined && patch.nom.trim().length < 3) erreur('Écris ton nom complet.')
    if (patch.telephone !== undefined) {
      patch.telephone = normaliserTel(patch.telephone)
      if (!telValide(patch.telephone)) erreur('Numéro WhatsApp invalide. Exemple : 081 234 5678')
      if (d.users.some((x) => x.id !== u.id && x.telephone === patch.telephone)) erreur('Ce numéro est déjà utilisé par un autre compte.')
    }
    if (patch.email) {
      patch.email = patch.email.trim().toLowerCase()
      if (!emailValide(patch.email)) erreur('Adresse e-mail invalide.')
      if (d.users.some((x) => x.id !== u.id && x.email?.toLowerCase() === patch.email)) erreur('Cette adresse e-mail est déjà utilisée par un autre compte.')
    }
    Object.assign(u, patch)
    const aCustom = d.artisansCustom.find((x) => meme(x.id, u.artisanId))
    if (aCustom && patch.telephone) aCustom.telephone = patch.telephone
    // Les infos artisan publiques suivent le profil
    const a = d.artisansCustom.find((x) => meme(x.id, u.artisanId))
    if (a) {
      for (const k of ['nom', 'quartier', 'description']) if (patch[k] !== undefined) a[k] = patch[k]
      if (patch.nom) a.prenom = patch.nom.split(' ')[0]
      if (patch.photo !== undefined) a.photoData = patch.photo
      for (const k of ['metier', 'prix', 'devise', 'experience', 'services', 'pieceIdentite', 'galerieData', 'realisations', 'zones', 'horaires', 'langues', 'promo']) if (patch[k] !== undefined) a[k] = patch[k]
    }
    // Artisan d'exemple : ses infos de profil public sont gardées à part
    if (u.artisanId && !a) {
      const pr = {}
      for (const k of ['realisations', 'zones', 'horaires', 'langues', 'services', 'description', 'promo']) if (patch[k] !== undefined) pr[k] = patch[k]
      if (Object.keys(pr).length) {
        const cur = d.artisanPatch[u.artisanId] || {}
        d.artisanPatch[u.artisanId] = { ...cur, profil: { ...(cur.profil || {}), ...pr } }
      }
    }
    if (patch.realisations !== undefined) {
      const pb = problemeRealisations(patch.realisations)
      if (pb) erreur(pb)
    }
    if (u.artisanId && patch.disponible !== undefined) {
      d.artisanPatch[u.artisanId] = { ...(d.artisanPatch[u.artisanId] || {}), disponible: patch.disponible }
    }
    return u
  })
}

export async function supprimerCompte() {
  await pause()
  modifier((d) => {
    const u = moiOuErreur(d)
    d.users = d.users.filter((x) => x.id !== u.id)
    if (u.artisanId) d.artisansCustom = d.artisansCustom.filter((a) => !meme(a.id, u.artisanId))
    if (u.role === 'entreprise') d.emploisCustom = d.emploisCustom.filter((e) => e.entrepriseUserId !== u.id)
    delete d.favoris[u.id]; delete d.favorisEmplois[u.id]; delete d.blocages[u.id]
    d.notifications = d.notifications.filter((n) => n.userId !== u.id)
    d.alertes = d.alertes.filter((a) => a.userId !== u.id)
    d.candidatures = d.candidatures.filter((c) => c.userId !== u.id)
    d.session = null
  })
}

// ======================= DEMANDES / COMMANDES =======================

export async function creerDemande(f) {
  await pause()
  return modifier((d) => {
    const moi = moiOuErreur(d)
    const a = trouverArtisan(d, f.artisanId)
    if (!a || a.banni) erreur('Cet artisan n’est plus disponible.')
    if (a.userId === moi.id) erreur('Tu ne peux pas te faire une demande à toi-même.')
    if (!f.service) erreur('Dis-nous ce que tu veux faire faire.')
    if (!f.quartier) erreur('Choisis le quartier.')
    if (!f.date) erreur('Choisis une date.')
    const now = Date.now()
    const dem = {
      id: uid('d'), numero: `MW-${String(d.demandes.length + 1001)}`, clientId: moi.id, clientNom: moi.nom, clientTel: moi.telephone,
      artisanId: a.id, artisanUserId: a.userId, artisanNom: a.nom, metier: a.metier,
      service: f.service, details: f.details || '', quartier: f.quartier, adresse: f.adresse || '',
      date: f.date, creneau: f.creneau || '', budget: Number(f.budget) || null, devise: f.devise === 'USD' ? 'USD' : (f.devise || a.devise || 'CDF'), photo: f.photo || null,
      statut: 'en_attente', prixConvenu: null, motif: '', avisLaisse: false,
      historique: [{ statut: 'en_attente', at: now, par: moi.id }], createdAt: now,
    }
    d.demandes.unshift(dem)
    notifier(d, a.userId, 'demande', 'Nouvelle demande', `${moi.nom} : ${f.service} à ${f.quartier}`, `/demandes/${dem.id}`)
    return dem
  })
}

// Qui peut faire quoi
const TRANSITIONS = {
  artisan: { en_attente: ['acceptee', 'refusee'], acceptee: ['en_cours', 'annulee'], en_cours: ['terminee'] },
  client: { en_attente: ['annulee'], acceptee: ['annulee'] },
}

export async function changerStatutDemande(id, statut, extra = {}) {
  await pause()
  return modifier((d) => {
    const moi = moiOuErreur(d)
    const dem = d.demandes.find((x) => x.id === id) || erreur('Demande introuvable.')
    const role = dem.artisanUserId === moi.id ? 'artisan' : dem.clientId === moi.id ? 'client' : null
    if (!role) erreur('Cette demande ne te concerne pas.')
    if (!TRANSITIONS[role][dem.statut]?.includes(statut)) erreur('Action impossible à cette étape.')
    if (statut === 'acceptee' && extra.prix) dem.prixConvenu = Math.max(0, Number(extra.prix))
    if (statut === 'terminee' && extra.prix) dem.prixConvenu = Math.max(0, Number(extra.prix))
    if (statut === 'terminee' && !dem.prixConvenu) dem.prixConvenu = dem.budget || 0
    if (extra.motif) dem.motif = extra.motif
    dem.statut = statut
    dem.historique.push({ statut, at: Date.now(), par: moi.id, motif: extra.motif || '' })
    const autre = role === 'artisan' ? dem.clientId : dem.artisanUserId
    const textes = {
      acceptee: `${dem.artisanNom} a accepté ta demande « ${dem.service} ».`,
      refusee: `${dem.artisanNom} ne peut pas prendre ta demande.`,
      en_cours: `${dem.artisanNom} a commencé le travail.`,
      terminee: `Travail terminé ! Laisse un avis à ${dem.artisanNom}.`,
      annulee: `La demande « ${dem.service} » a été annulée.`,
    }
    notifier(d, autre, 'demande', 'Demande mise à jour', textes[statut], `/demandes/${dem.id}`)
    return dem
  })
}

// ======================= AVIS =======================

export async function laisserAvis(demandeId, { note, texte, photo }) {
  await pause()
  return modifier((d) => {
    const moi = moiOuErreur(d)
    const dem = d.demandes.find((x) => x.id === demandeId)
    // Règle : on ne peut noter qu'après une commande terminée avec cet artisan
    if (!dem || dem.clientId !== moi.id) erreur('Tu peux noter uniquement un artisan avec qui tu as fait une commande.')
    if (dem.statut !== 'terminee') erreur('Tu pourras noter quand le travail sera terminé.')
    if (dem.avisLaisse) erreur('Tu as déjà laissé un avis pour cette commande.')
    const n = Math.round(Number(note))
    if (!(n >= 1 && n <= 5)) erreur('Choisis une note de 1 à 5 étoiles.')
    if (!texte || texte.trim().length < 5) erreur('Écris quelques mots sur le travail.')
    d.avis.push({ id: uid('r'), artisanId: dem.artisanId, demandeId, userId: moi.id, nom: moi.nom, note: n, texte: texte.trim(), photo: photo || null, at: Date.now() })
    dem.avisLaisse = true
    notifier(d, dem.artisanUserId, 'avis', `Nouvel avis ${'★'.repeat(n)}`, `${moi.nom} : « ${texte.trim().slice(0, 80)} »`, '/compte')
  })
}

// ======================= FAVORIS =======================

export async function basculerFavori(artisanId) {
  return modifier((d) => {
    const k = d.session || 'invite'
    const l = d.favoris[k] || []
    d.favoris[k] = l.some((x) => meme(x, artisanId)) ? l.filter((x) => !meme(x, artisanId)) : [artisanId, ...l]
    return d.favoris[k].some((x) => meme(x, artisanId))
  })
}
export async function basculerFavoriEmploi(emploiId) {
  return modifier((d) => {
    const k = d.session || 'invite'
    const l = d.favorisEmplois[k] || []
    d.favorisEmplois[k] = l.some((x) => meme(x, emploiId)) ? l.filter((x) => !meme(x, emploiId)) : [emploiId, ...l]
    return d.favorisEmplois[k].some((x) => meme(x, emploiId))
  })
}

// ======================= CHAT =======================

export async function ouvrirConversation(artisanId) {
  return modifier((d) => {
    const moi = moiOuErreur(d)
    const a = trouverArtisan(d, artisanId) || erreur('Artisan introuvable.')
    if (a.userId === moi.id) erreur('C’est ton propre profil.')
    if ((d.blocages[moi.id] || []).some((x) => meme(x, artisanId))) erreur('Tu as bloqué cet artisan. Débloque-le pour discuter.')
    let c = d.conversations.find((x) => x.clientId === moi.id && meme(x.artisanId, artisanId))
    if (!c) {
      c = { id: uid('c'), clientId: moi.id, clientNom: moi.nom, artisanId: a.id, artisanUserId: a.userId, artisanNom: a.nom, updatedAt: Date.now() }
      d.conversations.unshift(c)
    }
    return c.id
  })
}

// Discussion avec une entreprise (produit / service) ou un centre de formation
export async function ouvrirConversationPro({ genre, cibleId, proUserId, proNom, sujet, lien, telephone }) {
  return modifier((d) => {
    const moi = moiOuErreur(d)
    if (!proUserId) erreur('Discussion indisponible pour cette publication : utilise WhatsApp ou l’appel.')
    if (proUserId === moi.id) erreur('C’est ta propre publication.')
    let c = d.conversations.find((x) => x.clientId === moi.id && x.genre === genre && meme(x.cibleId, cibleId))
    if (!c) {
      c = { id: uid('c'), genre, cibleId: String(cibleId), clientId: moi.id, clientNom: moi.nom, artisanId: null, artisanUserId: proUserId, artisanNom: proNom, sujet, lien, telephone: telephone || '', updatedAt: Date.now() }
      d.conversations.unshift(c)
    }
    return c.id
  })
}

export async function envoyerMessage(convId, { texte = '', photo = null }) {
  if (!texte.trim() && !photo) return
  const res = modifier((d) => {
    const moi = moiOuErreur(d)
    const c = d.conversations.find((x) => x.id === convId) || erreur('Conversation introuvable.')
    if (c.clientId !== moi.id && c.artisanUserId !== moi.id) erreur('Accès refusé.')
    if ((d.blocages[c.clientId] || []).some((x) => meme(x, c.artisanId))) erreur('Conversation bloquée.')
    d.messages.push({ id: uid('m'), convId, from: moi.id, texte: texte.trim().slice(0, 2000), photo, at: Date.now(), vu: false })
    c.updatedAt = Date.now()
    const dest = moi.id === c.clientId ? c.artisanUserId : c.clientId
    notifier(d, dest, 'message', `Message de ${moi.nom}`, texte.trim().slice(0, 80) || '📷 Photo', `/messages/${convId}`)
    return { dest, from: moi.id }
  })
  // Mode démo uniquement : les comptes d'exemple répondent automatiquement une fois
  if (DEMO_MODE) {
    const d = getDB()
    const destUser = d.users.find((u) => u.id === res.dest)
    const dejaRepondu = d.messages.some((m) => m.convId === convId && m.from === res.dest)
    if (destUser?.demo && !dejaRepondu) {
      setTimeout(() => modifier((x) => {
        x.messages.forEach((m) => { if (m.convId === convId && m.from !== res.dest) m.vu = true })
        x.messages.push({ id: uid('m'), convId, from: res.dest, texte: `Bonjour, merci pour votre message ! Je suis ${destUser.nom.split(' ')[0]}. Dites-moi le quartier et le moment qui vous arrange, je vous donne le prix.`, photo: null, at: Date.now(), vu: false })
        const c = x.conversations.find((k) => k.id === convId); if (c) c.updatedAt = Date.now()
        notifier(x, res.from, 'message', `Message de ${destUser.nom}`, 'Bonjour, merci pour votre message !', `/messages/${convId}`)
      }), 2500)
    }
  }
}

export async function marquerVu(convId) {
  const d = getDB()
  if (!d.messages.some((m) => m.convId === convId && m.from !== d.session && !m.vu)) return
  modifier((x) => { x.messages.forEach((m) => { if (m.convId === convId && m.from !== x.session) m.vu = true }) })
}

// ======================= PAIEMENTS =======================

// Montant à payer dans la devise choisie (tarifs en USD, équivalent CDF au taux du jour)
// Prix d'un paiement. Réduction de 50 % pour une entreprise ou un métier ajouté en plus.
export function tarifPour(objet, refId, d = getDB()) {
  let base = objet === 'abonnement' ? TARIFS.artisanMensuel : objet === 'formation' ? TARIFS.formation : objet === 'metier' ? TARIFS.metier : objet === 'produit' ? TARIFS.produit : TARIFS.offreEmploi
  let reduction = false
  if (objet === 'offre' && refId) {
    // 1re offre d'une entreprise ajoutée (pas encore validée) : -50 % si le compte a déjà une entreprise validée
    const e = d.emploisCustom.find((x) => meme(x.id, refId))
    const ent = e?.entrepriseId && (d.entreprises || []).find((x) => x.id === e.entrepriseId)
    if (ent && ent.statut !== 'validee' && entreprisesDe(d, e.entrepriseUserId).some((x) => x.id !== ent.id && x.statut === 'validee')) reduction = true
  }
  if (objet === 'metier' && refId) {
    const a = trouverArtisan(d, refId)
    if (a && metiersDe(d, a.userId).some((x) => !meme(x.id, a.id) && !x.enAttente)) reduction = true
  }
  const usd = reduction ? Math.round(base * (1 - TARIFS.reductionAjout) * 100) / 100 : base
  return { base, usd, reduction }
}

// 1re publication offerte : une seule fois par compte et par type (le serveur garde la trace pour toujours)
// Pendant le lancement (MokeePay en mode test) : toutes les publications sont gratuites
export const lancementGratuit = () => !modePayant()
export const gratuiteDisponible = (u, objet) => Boolean(u && OBJETS_GRATUITS.includes(objet) && (lancementGratuit() || !(u.gratuites || []).includes(objet)))
export async function publierGratuitement({ objet, refId }) {
  const d0 = getDB()
  const moi = d0.users.find((u) => u.id === d0.session && !u.banni) || erreur('Connecte-toi pour continuer.')
  if (!gratuiteDisponible(moi, objet)) erreur('Ta publication gratuite a déjà été utilisée. Les suivantes sont payantes.')
  const lancement = lancementGratuit()
  if (!estVerifie(moi, cleVerification(objet, refId, d0))) erreur('Ton compte doit d’abord être vérifié par MokeeWork avant de publier.')
  const p = modifier((d) => {
    const u = d.users.find((x) => x.id === moi.id)
    const x = {
      id: uid('p'), reference: `GRATUIT-${Date.now().toString(36).toUpperCase().slice(-6)}`, userId: moi.id, userNom: moi.nom, objet, refId,
      montant: 0, reduction: false, devise: 'USD', methode: 'gratuit', numero: '', test: Boolean(moi.compteTest), statut: 'en_attente', at: Date.now(), confirmeLe: null, recu: null,
    }
    d.paiements.unshift(x)
    if (!lancement) u.gratuites = [...new Set([...(u.gratuites || []), objet])]
    return x
  })
  return confirmerPaiement(p.id)
}

export function montantPour(objet, devise = 'USD', refId = null) {
  const usd = tarifPour(objet, refId).usd
  if (devise === 'USD') return usd
  return Math.round((usd * taux(getDB())) / 50) * 50
}

export async function creerPaiement({ objet, refId, methode, numero, devise = 'USD' }) {
  await pause(500)
  return modifier((d) => {
    const moi = moiOuErreur(d)
    if (!['mokeepay', 'orange', 'airtel', 'especes'].includes(methode)) erreur('Choisis un moyen de paiement.')
    if (!['especes', 'mokeepay'].includes(methode) && !telValide(numero)) erreur('Numéro Mobile Money invalide.')
    if (objet === 'abonnement' && !meme(moi.artisanId, refId)) erreur('Abonnement réservé à ton profil artisan.')
    if (objet === 'offre') {
      const e = d.emploisCustom.find((x) => meme(x.id, refId))
      if (!e || e.entrepriseUserId !== moi.id) erreur('Offre introuvable.')
    }
    if (objet === 'formation') {
      const f = d.formations.find((x) => meme(x.id, refId))
      if (!f || f.formateurUserId !== moi.id) erreur('Formation introuvable.')
    }
    if (objet === 'metier') {
      const a = trouverArtisan(d, refId)
      if (!a || a.userId !== moi.id) erreur('Métier introuvable.')
      if (!a.enAttente) erreur('Ce métier est déjà validé.')
    }
    // Publication réservée aux comptes vérifiés et approuvés par l'administrateur
    if (!estVerifie(moi, cleVerification(objet, refId, d))) erreur('Ton compte doit d’abord être vérifié par MokeeWork avant de publier.')
    const p = {
      id: uid('p'), reference: `PAY-${Date.now().toString(36).toUpperCase().slice(-6)}`, userId: moi.id, userNom: moi.nom,
      objet, refId, montant: montantPour(objet, devise, refId), reduction: tarifPour(objet, refId, d).reduction, devise: devise === 'CDF' ? 'CDF' : 'USD', methode, numero: methode === 'especes' || !telValide(numero) ? '' : normaliserTel(numero),
      test: Boolean(moi.compteTest),
      statut: 'en_attente', at: Date.now(), confirmeLe: null, recu: null,
    }
    d.paiements.unshift(p)
    return p
  })
}

// En production : appelée par le serveur quand l'opérateur confirme (callback), ou par l'admin.
export async function confirmerPaiement(paiementId) {
  await pause(300)
  return modifier((d) => {
    const p = d.paiements.find((x) => x.id === paiementId) || erreur('Paiement introuvable.')
    if (p.statut === 'confirme') return p
    p.statut = 'confirme'
    p.confirmeLe = Date.now()
    p.recu = `MW-${new Date().getFullYear()}-${String(d.paiements.filter((x) => x.recu).length + 1).padStart(5, '0')}`
    if (p.objet === 'abonnement') {
      const patch = d.artisanPatch[p.refId] || {}
      const depart = Math.max(Date.now(), patch.premiumJusquau || 0)
      d.artisanPatch[p.refId] = { ...patch, premiumJusquau: depart + DUREE_PREMIUM_JOURS * JOUR }
      notifier(d, p.userId, 'paiement', 'Paiement confirmé ✔', `Ton profil est Premium jusqu’au ${new Date(depart + DUREE_PREMIUM_JOURS * JOUR).toLocaleDateString('fr-FR')}.`, '/paiements')
    } else if (p.objet === 'metier') {
      const a = d.artisansCustom.find((x) => meme(x.id, p.refId))
      if (a) {
        a.statut = 'validee'; a.valideLe = Date.now()
        notifier(d, p.userId, 'paiement', 'Métier validé ✔', `Ta fiche « ${a.metier} » est en ligne : les clients peuvent te trouver et te contacter.`, '/mes-metiers')
      }
    } else if (p.objet === 'produit') {
      const x = (d.produits || []).find((y) => meme(y.id, p.refId))
      if (x) {
        x.statut = 'publiee'; x.publieLe = Date.now(); x.expireLe = Date.now() + DUREE_PRODUIT_JOURS * JOUR
        notifier(d, p.userId, 'paiement', p.methode === 'gratuit' ? 'Publication offerte ✔' : 'Paiement confirmé ✔', `« ${x.titre} » est en ligne pour ${DUREE_PRODUIT_JOURS} jours.`, '/mes-produits')
      }
    } else if (p.objet === 'formation') {
      const f = d.formations.find((x) => meme(x.id, p.refId))
      if (f) {
        f.statut = 'publiee'; f.publieLe = Date.now(); f.expireLe = new Date((f.dateFin || f.dateDebut) + 'T23:59:00').getTime()
        notifier(d, p.userId, 'paiement', 'Paiement confirmé ✔', `Ta formation « ${f.titre} » est en ligne. Les apprenants peuvent s’inscrire.`, '/compte?onglet=formations')
        // Prévenir les apprenants intéressés par ce domaine
        d.users.filter((u) => u.role === 'apprenant' && !u.banni && u.apprenant?.interets?.includes(f.domaine)).forEach((u) =>
          notifier(d, u.id, 'formation', 'Nouvelle formation pour toi', `${f.titre} – ${f.organisme}, ${f.commune}. Inscription gratuite.`, `/formation/${f.id}`))
      }
    } else {
      const e = d.emploisCustom.find((x) => meme(x.id, p.refId))
      if (e) {
        e.statut = 'publiee'; e.publieLe = Date.now(); e.expireLe = Date.now() + DUREE_OFFRE_JOURS * JOUR
        notifier(d, p.userId, 'paiement', 'Paiement confirmé ✔', `Ton offre « ${e.titre} » est en ligne pour ${DUREE_OFFRE_JOURS} jours.`, '/compte')
        declencherAlertes(d, e)
        // 1re offre payée d'une entreprise ajoutée : l'entreprise est validée
        const ent = e.entrepriseId && (d.entreprises || []).find((x) => x.id === e.entrepriseId)
        if (ent && ent.statut !== 'validee') {
          ent.statut = 'validee'; ent.valideeLe = Date.now()
          notifier(d, p.userId, 'paiement', 'Entreprise validée ✔', `« ${ent.nom} » est enregistrée dans « Mes entreprises ».`, `/mes-entreprises/${ent.id}`)
        }
      }
    }
    return p
  })
}

export async function refuserPaiement(paiementId) {
  return modifier((d) => {
    const p = d.paiements.find((x) => x.id === paiementId)
    if (!p || p.statut !== 'en_attente') return
    p.statut = 'refuse'
    notifier(d, p.userId, 'paiement', 'Paiement non reçu', `Nous n’avons pas reçu le paiement ${p.reference}. Contacte-nous si tu as payé.`, '/paiements')
  })
}

// ======================= EMPLOIS =======================

export async function creerOffre(f) {
  await pause()
  return modifier((d) => {
    const moi = moiOuErreur(d)
    if (moi.role !== 'entreprise') erreur('Seul un compte entreprise peut publier une offre.')
    const ent = f.entrepriseId && f.entrepriseId !== moi.id ? (d.entreprises || []).find((x) => x.id === f.entrepriseId && x.proprietaireId === moi.id) : null
    if (f.entrepriseId && f.entrepriseId !== moi.id && !ent) erreur('Entreprise introuvable.')
    const e = {
      ...(ent ? { entrepriseId: ent.id } : {}),
      id: uid('e'), custom: true, titre: f.poste.trim(), entreprise: ent ? ent.nom : moi.entreprise, entrepriseUserId: moi.id,
      couleur: '#0B2545', domaine: f.domaine || 'Autre', type: f.type_contrat, experience: Number(f.experience) || 0,
      quartier: f.quartier, lieu: f.lieu || f.quartier, salaire: Number(f.salaire), devise: f.devise === 'USD' ? 'USD' : 'CDF', periode: f.periode || 'mois',
      description: f.description, competences: (f.competences || '').split(',').map((x) => x.trim()).filter(Boolean),
      email: f.email, telephone: f.telephone, statut: 'attente_paiement', createdAt: Date.now(), publieLe: null, expireLe: null,
    }
    d.emploisCustom.unshift(e)
    return e
  })
}

export async function postuler(emploiId, f) {
  await pause()
  // Offre d'une entreprise vérifiée (sur le serveur) : la candidature lui est transmise par e-mail
  const reelle = trouverEmploi(getDB(), emploiId)
  if (reelle?.reel) await candidatureServeur(reelle.id, f)
  return modifier((d) => {
    const moi = d.users.find((x) => x.id === d.session) || null
    const e = trouverEmploi(d, emploiId) || erreur('Offre introuvable.')
    if (d.candidatures.some((c) => meme(c.emploiId, emploiId) && (moi ? c.userId === moi.id : c.userId === null && c.telephone === normaliserTel(f.telephone))))
      erreur('Tu as déjà postulé à cette offre.')
    const now = Date.now()
    const c = {
      id: uid('k'), emploiId: e.id, titre: e.titre, entreprise: e.entreprise, entrepriseUserId: e.entrepriseUserId || null, userId: moi?.id || null,
      nom: f.nom, telephone: normaliserTel(f.telephone), quartier: f.quartier || moi?.quartier || '', email: f.email || '',
      experience: f.experience || '', disponibilite: f.disponibilite || '', message: f.message || '',
      cvNom: f.cvNom || '', statut: 'en_attente', vueLe: null, contrat: null, historique: [{ statut: 'en_attente', at: now }], at: now,
    }
    d.candidatures.unshift(c)
    if (e.entrepriseUserId) notifier(d, e.entrepriseUserId, 'candidature', 'Nouvelle candidature', `${f.nom} a postulé : ${e.titre}`, '/compte')
    return c
  })
}

// Parcours entreprise : En attente -> Retenu(e) -> Engagé(e)   (ou Non retenu(e))
const TRANSITIONS_CANDIDATURE = {
  en_attente: ['acceptee', 'entretien', 'refusee'],
  acceptee: ['entretien', 'engage', 'refusee'],
  entretien: ['engage', 'refusee', 'acceptee'],
  refusee: ['acceptee'],
  engage: [],
}

export async function changerStatutCandidature(id, statut, contrat = null) {
  await pause()
  return modifier((d) => {
    const moi = moiOuErreur(d)
    const c = d.candidatures.find((x) => x.id === id) || erreur('Candidature introuvable.')
    const e = trouverEmploi(d, c.emploiId)
    if (!e || e.entrepriseUserId !== moi.id) erreur('Cette candidature ne te concerne pas.')
    if (!TRANSITIONS_CANDIDATURE[c.statut]?.includes(statut)) erreur('Action impossible à cette étape.')
    const now = Date.now()
    if (statut === 'entretien') {
      if (!contrat?.date || !contrat?.heure || !contrat?.lieu) erreur('Indique la date, l’heure et le lieu de l’entretien.')
      c.entretien = { date: contrat.date, heure: contrat.heure, lieu: contrat.lieu.trim(), message: (contrat.message || '').trim() }
    }
    if (statut === 'engage') {
      if (!contrat?.typeContrat || !contrat?.salaire || !contrat?.dateDebut) erreur('Précise le type de contrat, le salaire et la date de début.')
      c.contrat = {
        typeContrat: contrat.typeContrat, duree: contrat.duree || '', salaire: Number(contrat.salaire), devise: contrat.devise === 'USD' ? 'USD' : 'CDF', periode: contrat.periode || 'mois',
        dateDebut: contrat.dateDebut, lieu: contrat.lieu || e.lieu || e.quartier, horaires: contrat.horaires || '', message: (contrat.message || '').trim(),
        confirmeLe: now,
      }
    }
    c.statut = statut
    c.historique = [...(c.historique || [{ statut: 'en_attente', at: c.at }]), { statut, at: now }]
    const salaireTxt = c.contrat ? `${formatMontant(c.contrat.salaire, c.contrat.devise)} / ${c.contrat.periode}` : ''
    const textes = {
      acceptee: ['Bonne nouvelle ! Ta candidature est retenue', `${e.entreprise} a retenu ta candidature « ${e.titre} ». Garde ton téléphone allumé : le recruteur va t'appeler. Attends ensuite leur confirmation finale sur MokeeWork.`],
      engage: ['🎉 Félicitations, tu es engagé(e) !', `${e.entreprise} t'engage comme « ${e.titre} ». Contrat ${c.contrat?.typeContrat}${c.contrat?.duree ? ` de ${c.contrat.duree}` : ''}, salaire ${salaireTxt}, début le ${c.contrat ? new Date(c.contrat.dateDebut).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : ''}. Ouvre ton tableau de bord pour tous les détails.`],
      entretien: ['Entretien d’embauche', `${e.entreprise} t'invite à un entretien pour « ${e.titre} »${c.entretien ? ` le ${new Date(c.entretien.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} à ${c.entretien.heure}, ${c.entretien.lieu}` : ''}.${c.entretien?.message ? ' ' + c.entretien.message : ''}`],
      refusee: ['Réponse à ta candidature', `${e.entreprise} n’a pas retenu ta candidature « ${e.titre} ». Ne te décourage pas, d’autres offres t’attendent !`],
    }
    notifier(d, c.userId, 'candidature', textes[statut][0], textes[statut][1], '/compte')
    return c
  })
}

// L'entreprise a ouvert le dossier : le badge "Nouveau" disparaît
export async function marquerCandidatureVue(id) {
  const c = getDB().candidatures.find((x) => x.id === id)
  if (c && !c.vueLe) modifier((d) => { const x = d.candidatures.find((k) => k.id === id); if (x) x.vueLe = Date.now() })
}

export async function creerAlerte(criteres) {
  return modifier((d) => {
    const moi = moiOuErreur(d)
    const cle = JSON.stringify(criteres)
    if (d.alertes.some((a) => a.userId === moi.id && JSON.stringify(a.criteres) === cle)) erreur('Cette alerte existe déjà.')
    d.alertes.unshift({ id: uid('al'), userId: moi.id, criteres, at: Date.now() })
    notifier(d, moi.id, 'alerte', 'Alerte créée', 'On te préviendra dès qu’une offre correspond.', '/compte')
  })
}
export async function supprimerAlerte(id) {
  modifier((d) => { d.alertes = d.alertes.filter((a) => a.id !== id || a.userId !== d.session) })
}

export function offreCorrespond(e, c) {
  if (c.domaine && e.domaine !== c.domaine) return false
  if (c.type && e.type !== c.type) return false
  if (c.quartier && e.quartier !== c.quartier) return false
  if (c.q && !norm([e.titre, e.description, e.domaine].join(' ')).includes(norm(c.q))) return false
  return true
}
function declencherAlertes(d, e) {
  d.alertes.filter((a) => offreCorrespond(e, a.criteres)).forEach((a) =>
    notifier(d, a.userId, 'alerte', 'Nouvelle offre pour toi', `${e.titre} – ${e.entreprise} (${e.quartier})`, '/emplois'))
}

// ======================= CONFIANCE =======================

export async function signaler({ cible, cibleId, raison, details }) {
  await pause()
  modifier((d) => {
    if (!raison) erreur('Choisis une raison.')
    d.signalements.unshift({ id: uid('s'), cible, cibleId, raison, details: details || '', userId: d.session, statut: 'nouveau', at: Date.now() })
  })
}

export async function basculerBlocage(artisanId) {
  return modifier((d) => {
    const moi = moiOuErreur(d)
    const l = d.blocages[moi.id] || []
    const bloque = l.some((x) => meme(x, artisanId))
    d.blocages[moi.id] = bloque ? l.filter((x) => !meme(x, artisanId)) : [...l, artisanId]
    return !bloque
  })
}

// ======================= NOTIFICATIONS / POSITION / RECHERCHE =======================

export async function marquerNotifsLues() {
  modifier((d) => { d.notifications.forEach((n) => { if (n.userId === d.session) n.lu = true }) })
}
export async function marquerNotifLue(id) {
  modifier((d) => { const n = d.notifications.find((x) => x.id === id); if (n) n.lu = true })
}
export async function definirPosition(coords, source) {
  modifier((d) => { d.position = coords ? { lat: coords[0], lng: coords[1], source, at: Date.now() } : null })
}
export function sauverRecherche(type, chaine) {
  const d = getDB()
  const k = type === 'emplois' ? 'rechercheEmplois' : 'rechercheArtisans'
  if (d[k] !== chaine) modifier((x) => { x[k] = chaine })
}

// ======================= ADMIN =======================

export async function adminVerifierArtisan(artisanId, valeur) {
  modifier((d) => {
    d.artisanPatch[artisanId] = { ...(d.artisanPatch[artisanId] || {}), verifieAdmin: valeur }
    const a = trouverArtisan(d, artisanId)
    if (a?.userId && valeur) notifier(d, a.userId, 'verification', 'Profil vérifié ✔', 'Ton badge vert « Vérifié » est maintenant visible.', '/compte')
  })
}
export async function adminBannirUtilisateur(userId, valeur) {
  modifier((d) => {
    adminOuErreur(d)
    const u = d.users.find((x) => x.id === userId)
    if (!u) return
    if (valeur && (u.role === 'admin' || estEmailAdmin(u.email))) erreur('Impossible de suspendre un administrateur.')
    u.banni = valeur
    if (u.artisanId) d.artisanPatch[u.artisanId] = { ...(d.artisanPatch[u.artisanId] || {}), banni: valeur }
    if (valeur && d.session === userId) d.session = null
  })
}
export async function adminTraiterSignalement(id) {
  modifier((d) => { const s = d.signalements.find((x) => x.id === id); if (s) s.statut = 'traite' })
}

// ======================= DEVISE =======================
export async function definirDevise(devise) {
  modifier((d) => { d.devise = devise === 'USD' ? 'USD' : 'CDF' })
}
export async function adminDefinirTaux(t) {
  const n = Number(String(t).replace(',', '.'))
  if (!(n >= 500 && n <= 20000)) throw new Error('Taux invalide (exemple : 2300).')
  modifier((d) => { d.parametres = { ...(d.parametres || {}), tauxUSD: Math.round(n * 100) / 100, majLe: Date.now() } })
}

// ======================= PROFIL : mot de passe et préférences =======================
export async function changerMotDePasse({ ancien, nouveau, confirmation }) {
  const u = getDB().users.find((x) => x.id === getDB().session)
  if (!u) erreur('Connecte-toi pour continuer.')
  if (u.mdpHash && (await empreinte(u.mdpSel, ancien || '')) !== u.mdpHash) erreur('Mot de passe actuel incorrect.')
  if (!nouveau || nouveau.length < 8) erreur('Le nouveau mot de passe doit avoir au moins 8 caractères.')
  if (nouveau !== confirmation) erreur('Les deux mots de passe ne sont pas identiques.')
  if (SYNC_ACTIF && !u.demo) {
    await changerMdpServeur(ancien || '', nouveau)
    modifier((d) => { const x = d.users.find((k) => k.id === u.id); if (x) x.motDePasse = true })
    return
  }
  const sel = uid('s')
  const hash = await empreinte(sel, nouveau)
  modifier((d) => { const x = d.users.find((k) => k.id === u.id); x.mdpSel = sel; x.mdpHash = hash })
}

export const TYPES_NOTIFS = {
  demande: 'Demandes et commandes', message: 'Nouveaux messages', candidature: 'Candidatures',
  paiement: 'Paiements et reçus', alerte: 'Alertes emploi', avis: 'Avis reçus', formation: 'Formations',
}
export async function majPreferences(prefs) {
  modifier((d) => { const u = moiOuErreur(d); u.preferences = { ...(u.preferences || {}), ...prefs } })
}

// Admin : retirer une photo de réalisation refusée
export async function adminRetirerRealisation(artisanId, realId) {
  modifier((d) => {
    const a = d.artisansCustom.find((x) => meme(x.id, artisanId))
    if (a) a.realisations = (a.realisations || []).filter((r) => r.id !== realId)
    const p = d.artisanPatch[artisanId]
    if (p?.profil?.realisations) p.profil.realisations = p.profil.realisations.filter((r) => r.id !== realId)
    const u = d.users.find((x) => meme(x.artisanId, artisanId))
    notifier(d, u?.id, 'verification', 'Une photo a été retirée', 'Une de tes photos de réalisations ne respectait pas les règles (floue ou hors sujet). Ajoute une meilleure photo dans ton profil.', '/compte?onglet=realisations')
  })
}

// Admin : badge « Entreprise vérifiée »
export async function adminVerifierEntreprise(userId, valeur) {
  modifier((d) => {
    const u = d.users.find((x) => x.id === userId)
    if (!u) return
    u.entrepriseVerifiee = valeur
    if (valeur) notifier(d, u.id, 'verification', 'Entreprise vérifiée ✔', 'Le badge « Entreprise vérifiée » apparaît maintenant sur tes offres.', '/compte')
  })
}

// ======================= ENTREPRISE : outils =======================
export async function majCandidatureEntreprise(id, patch) {
  modifier((d) => {
    const moi = moiOuErreur(d)
    const c = d.candidatures.find((x) => x.id === id)
    const e = c && trouverEmploi(d, c.emploiId)
    if (!e || e.entrepriseUserId !== moi.id) erreur('Accès refusé.')
    // notes privées, étiquettes, favori : jamais visibles par le candidat
    c.prive = { ...(c.prive || {}), ...patch }
  })
}

function offrePourMoi(d, id) {
  const moi = moiOuErreur(d)
  const e = trouverEmploi(d, id)
  if (!e || e.entrepriseUserId !== moi.id) erreur('Cette offre ne t’appartient pas.')
  return e
}
export async function modifierOffre(id, patch) {
  await pause()
  modifier((d) => {
    const e = offrePourMoi(d, id)
    const champs = {}
    for (const k of ['titre', 'description', 'salaire', 'devise', 'periode', 'type', 'domaine', 'quartier', 'lieu', 'experience', 'competences']) if (patch[k] !== undefined) champs[k] = patch[k]
    if (champs.salaire !== undefined) champs.salaire = Number(champs.salaire)
    const custom = d.emploisCustom.find((x) => meme(x.id, e.id))
    if (custom) Object.assign(custom, champs)
    else d.emploiPatch[e.id] = { ...(d.emploiPatch[e.id] || {}), ...champs }
  })
}
// statut : publiee | pause | cloturee
export async function changerStatutOffre(id, statut) {
  modifier((d) => {
    const e = offrePourMoi(d, id)
    const custom = d.emploisCustom.find((x) => meme(x.id, e.id))
    if (custom) {
      if (custom.statut === 'attente_paiement') erreur('Paie d’abord la publication de cette offre.')
      custom.statut = statut
    } else d.emploiPatch[e.id] = { ...(d.emploiPatch[e.id] || {}), statut }
  })
}
export async function dupliquerOffre(id) {
  return modifier((d) => {
    const e = offrePourMoi(d, id)
    const copie = { ...e, id: uid('e'), custom: true, titre: `${e.titre} (copie)`, statut: 'attente_paiement', createdAt: Date.now(), publieLe: null, expireLe: null, joursDepuis: 0 }
    delete copie.entrepriseUserId
    copie.entrepriseUserId = d.session
    d.emploisCustom.unshift(copie)
    return copie
  })
}

// ======================= STATISTIQUES (vues, clics) =======================
export function compter(type, id) {
  try {
    modifier((d) => {
      d.stats = d.stats || {}
      const jour = new Date().toISOString().slice(0, 10)
      const t = (d.stats[type] = d.stats[type] || {})
      const x = (t[id] = t[id] || { total: 0, jours: {} })
      x.total += 1
      x.jours[jour] = (x.jours[jour] || 0) + 1
    })
  } catch { /* les statistiques ne doivent jamais bloquer le site */ }
}

// ======================= ARTISAN : devis, promo, objectif =======================
export async function enregistrerDevis(doc) {
  return modifier((d) => {
    const moi = moiOuErreur(d)
    if (!doc.client?.trim()) erreur('Écris le nom du client.')
    if (!doc.lignes?.length || doc.lignes.some((l) => !l.desc?.trim() || !(Number(l.prix) > 0) || !(Number(l.qte) > 0))) erreur('Chaque ligne doit avoir une description, une quantité et un prix.')
    d.devis = d.devis || []
    const n = d.devis.filter((x) => x.userId === moi.id && x.type === doc.type).length + 1
    const v = { id: doc.id || uid('dv'), userId: moi.id, numero: doc.numero || `${doc.type === 'facture' ? 'FAC' : 'DEV'}-${new Date().getFullYear()}-${String(n).padStart(3, '0')}`, ...doc, date: doc.date || Date.now() }
    d.devis = [v, ...d.devis.filter((x) => x.id !== v.id)]
    return v
  })
}
export async function supprimerDevis(id) {
  modifier((d) => { d.devis = (d.devis || []).filter((x) => !(x.id === id && x.userId === d.session)) })
}

// ======================= ADMINISTRATION =======================
function adminOuErreur(d) {
  const u = d.users.find((x) => x.id === d.session)
  if (!estAdmin(u)) erreur('Réservé aux administrateurs.')
  return u
}
// Active (ou réinitialise) le mot de passe d'un administrateur, ex. contact@mokeework.com
export async function adminActiverAdmin(email, motDePasse) {
  const e = String(email || '').trim().toLowerCase()
  if (!estEmailAdmin(e)) erreur('Cette adresse n’est pas dans la liste des administrateurs.')
  if (!motDePasse || motDePasse.length < 10) erreur('Mot de passe : 10 caractères minimum.')
  adminOuErreur(getDB())
  const idAdmin = getDB().users.find((x) => x.email?.toLowerCase() === e)?.id || uid('u')
  if (SYNC_ACTIF) await activerAdminServeur(e, motDePasse, idAdmin)
  const sel = uid('s')
  const hash = await empreinte(sel, motDePasse)
  modifier((d) => {
    let u = d.users.find((x) => x.email?.toLowerCase() === e)
    if (!u) { u = { id: idAdmin, role: 'admin', espace: 'admin', email: e, nom: 'Administration MokeeWork', telephone: '', quartier: 'Gombe', photo: null, createdAt: Date.now() }; d.users.push(u) }
    u.role = 'admin'; u.motDePasse = true
    if (!SYNC_ACTIF) { u.mdpSel = sel; u.mdpHash = hash }
  })
}
// Suppression définitive d'un compte et de ce qu'il a publié
export async function adminSupprimerUtilisateur(userId) {
  modifier((d) => {
    const admin = adminOuErreur(d)
    const u = d.users.find((x) => x.id === userId)
    if (!u) return
    if (u.id === admin.id || estEmailAdmin(u.email)) erreur('Impossible de supprimer un administrateur.')
    d.users = d.users.filter((x) => x.id !== userId)
    if (u.artisanId) {
      d.artisansCustom = d.artisansCustom.filter((a) => !meme(a.id, u.artisanId))
      d.artisanPatch[u.artisanId] = { ...(d.artisanPatch[u.artisanId] || {}), banni: true, supprime: true }
    }
    const offres = d.emploisCustom.filter((e) => e.entrepriseUserId === userId).map((e) => String(e.id))
    d.emploisCustom = d.emploisCustom.filter((e) => e.entrepriseUserId !== userId)
    // offres d'exemple de cette entreprise : retirées
    tousLesEmplois(d).filter((e) => e.entrepriseUserId === userId).forEach((e) => { d.emploiPatch[e.id] = { ...(d.emploiPatch[e.id] || {}), statut: 'retiree' } })
    d.candidatures = d.candidatures.filter((c) => c.userId !== userId && !offres.includes(String(c.emploiId)))
    d.entreprises = (d.entreprises || []).filter((x) => x.proprietaireId !== userId)
    d.artisansCustom = d.artisansCustom.filter((a) => a.proprietaireId !== userId)
    d.formations = (d.formations || []).filter((f) => f.formateurUserId !== userId)
    d.inscriptionsFormation = (d.inscriptionsFormation || []).filter((i) => i.userId !== userId && i.formateurUserId !== userId)
    d.notifications = d.notifications.filter((n) => n.userId !== userId)
    d.conversations = d.conversations.filter((c) => c.clientId !== userId && c.artisanUserId !== userId)
    delete d.favoris[userId]; delete d.favorisEmplois[userId]; delete d.blocages[userId]
  })
}
// Retirer (ou remettre) une offre dangereuse ou trompeuse
export async function adminRetirerOffre(emploiId, retirer = true) {
  modifier((d) => {
    adminOuErreur(d)
    const custom = d.emploisCustom.find((x) => meme(x.id, emploiId))
    if (custom) custom.statut = retirer ? 'retiree' : 'publiee'
    else d.emploiPatch[emploiId] = { ...(d.emploiPatch[emploiId] || {}), statut: retirer ? 'retiree' : 'publiee' }
    const e = trouverEmploi(d, emploiId)
    if (retirer) notifier(d, e?.entrepriseUserId, 'verification', 'Offre retirée', `Ton offre « ${e?.titre} » a été retirée par MokeeWork car elle ne respecte pas la politique d’utilisation.`, '/compte?onglet=offres')
  })
}
export async function adminSupprimerCandidature(id) {
  modifier((d) => { adminOuErreur(d); d.candidatures = d.candidatures.filter((c) => c.id !== id) })
}

// ======================= FORMATIONS =======================
function verifierFormation(f) {
  if (!f.titre?.trim() || f.titre.trim().length < 6) erreur('Écris le titre de la formation.')
  if (!f.domaine) erreur('Choisis le domaine.')
  if (!f.resume?.trim() || f.resume.trim().length < 15) erreur('Écris un résumé de la formation (une phrase).')
  if (!f.description?.trim() || f.description.trim().length < 40) erreur('Décris la formation en quelques phrases (40 caractères minimum).')
  if (!f.programme?.some((m) => m.titre?.trim())) erreur('Ajoute au moins une étape au programme.')
  if (!f.dateDebut) erreur('Indique la date de début.')
  if (f.dateFin && f.dateFin < f.dateDebut) erreur('La date de fin doit être après la date de début.')
  if (!f.horaires?.trim()) erreur('Indique les jours et les heures.')
  if (!(Number(f.places) > 0)) erreur('Indique le nombre de places.')
  if (f.mode !== 'en_ligne' && (!f.commune?.trim() || !f.adresse?.trim())) erreur('Indique la commune et l’adresse complète du lieu de formation.')
  if (!telValide(normaliserTel(f.telephone))) erreur('Numéro WhatsApp de contact invalide. Exemple : 081 234 5678')
}
const nettoyerFormation = (f) => ({
  titre: f.titre.trim(), domaine: f.domaine, niveau: f.niveau || 'Tous niveaux', resume: f.resume.trim(), description: f.description.trim(),
  programme: (f.programme || []).filter((m) => m.titre?.trim()).map((m) => ({ titre: m.titre.trim(), detail: (m.detail || '').trim() })),
  prerequis: (f.prerequis || '').trim() || 'Aucun.', aApporter: (f.aApporter || '').trim(), publicCible: (f.publicCible || '').trim(),
  dateDebut: f.dateDebut, dateFin: f.dateFin || f.dateDebut, horaires: f.horaires.trim(), dureeTexte: (f.dureeTexte || '').trim(),
  mode: f.mode || 'presentiel', ville: f.ville || 'Kinshasa', commune: (f.commune || '').trim(), adresse: (f.adresse || '').trim(), repere: (f.repere || '').trim(), lienEnLigne: (f.lienEnLigne || '').trim(),
  places: Math.max(1, Math.round(Number(f.places))), certificat: Boolean(f.certificat), certificatTexte: (f.certificatTexte || '').trim(), langue: (f.langue || 'Français').trim(),
  telephone: normaliserTel(f.telephone), email: (f.email || '').trim(), photo: f.photo || null, photoCle: f.photoCle || null, photos: f.photos || {},
})

export async function publierFormation(f) {
  await pause()
  return modifier((d) => {
    const moi = moiOuErreur(d)
    if (moi.role !== 'formateur') erreur('Passe dans l’espace formateur pour publier une formation.')
    verifierFormation(f)
    if (f.dateDebut < new Date().toISOString().slice(0, 10)) erreur('La date de début est déjà passée.')
    const x = { id: uid('f'), slug: slugUnique(f.titre, d.formations.map((y) => y.slug)), formateurUserId: moi.id, organisme: moi.formateur.organisme, ...nettoyerFormation(f), statut: 'attente_paiement', createdAt: Date.now(), publieLe: null, expireLe: null, vues: 0 }
    d.formations.unshift(x)
    return x
  })
}
export async function modifierFormation(id, f) {
  await pause()
  return modifier((d) => {
    const moi = moiOuErreur(d)
    const x = d.formations.find((y) => meme(y.id, id))
    if (!x || x.formateurUserId !== moi.id) erreur('Formation introuvable.')
    verifierFormation(f)
    const ancienne = `${x.dateDebut} ${x.horaires} ${x.adresse}`
    Object.assign(x, nettoyerFormation({ ...x, ...f }))
    // Prévenir les inscrits si la date, l'heure ou le lieu changent
    if (ancienne !== `${x.dateDebut} ${x.horaires} ${x.adresse}`) {
      d.inscriptionsFormation.filter((i) => i.formationId === x.id && ['inscrit', 'confirme'].includes(i.statut)).forEach((i) =>
        notifier(d, i.userId, 'formation', 'Changement dans ta formation', `« ${x.titre} » : début le ${new Date(x.dateDebut).toLocaleDateString('fr-FR')}, ${x.horaires}, ${x.adresse || 'en ligne'}.`, `/formation/${x.id}`))
    }
    return x
  })
}
export async function changerStatutFormation(id, statut) {
  modifier((d) => {
    const moi = moiOuErreur(d)
    const x = d.formations.find((y) => meme(y.id, id))
    if (!x || x.formateurUserId !== moi.id) erreur('Formation introuvable.')
    if (!['publiee', 'pause', 'cloturee'].includes(statut)) erreur('Action impossible.')
    if (x.statut === 'retiree' || x.statut === 'attente_paiement') erreur('Cette formation ne peut pas être modifiée.')
    x.statut = statut
  })
}
export async function dupliquerFormation(id) {
  return modifier((d) => {
    const moi = moiOuErreur(d)
    const x = d.formations.find((y) => meme(y.id, id))
    if (!x || x.formateurUserId !== moi.id) erreur('Formation introuvable.')
    const c = { ...structuredClone(x), id: uid('f'), slug: slugUnique(x.titre, d.formations.map((y) => y.slug)), titre: `${x.titre} (nouvelle session)`, statut: 'attente_paiement', createdAt: Date.now(), publieLe: null, expireLe: null, vues: 0, inscritsDemo: 0, demo: false }
    d.formations.unshift(c)
    return c
  })
}

// Inscription d'un apprenant : GRATUITE
export async function inscrireFormation(id, f) {
  await pause()
  // Formation d'un centre vérifié (sur le serveur) : l'inscription lui est transmise par e-mail
  const reelle = trouverFormation(getDB(), id)
  if (reelle?.reel) await candidatureServeur(reelle.id, { ...f, message: [f.motivation && `Motivation : ${f.motivation}`, f.niveau && `Niveau : ${f.niveau}`, f.commune && `Commune : ${f.commune}`].filter(Boolean).join('\n') }, 'formation')
  return modifier((d) => {
    const moi = moiOuErreur(d)
    const x = trouverFormation(d, id) || erreur('Formation introuvable.')
    if (x.formateurUserId === moi.id) erreur('Tu ne peux pas t’inscrire à ta propre formation.')
    const et = etatFormation(d, x)
    if (et.cle === 'complet') erreur('Désolé, il n’y a plus de place dans cette formation.')
    if (!et.ouverte) erreur('Les inscriptions à cette formation sont fermées.')
    if (d.inscriptionsFormation.some((i) => i.formationId === x.id && i.userId === moi.id && i.statut !== 'annule')) erreur('Tu es déjà inscrit(e) à cette formation.')
    const telephone = normaliserTel(f.telephone || moi.telephone)
    if (!telValide(telephone)) erreur('Numéro WhatsApp invalide. Exemple : 081 234 5678')
    if (!f.nom?.trim() || f.nom.trim().length < 3) erreur('Écris ton nom complet.')
    const n = d.inscriptionsFormation.length + 1
    const i = {
      id: uid('if'), numero: `FOR-${new Date().getFullYear()}-${String(n).padStart(5, '0')}`, formationId: x.id, titre: x.titre, organisme: x.organisme, formateurUserId: x.formateurUserId,
      userId: moi.id, nom: f.nom.trim(), telephone, email: (f.email || moi.email || '').trim(), commune: f.commune || moi.quartier || '', niveau: f.niveau || moi.apprenant?.niveau || '',
      motivation: (f.motivation || '').trim(), statut: 'inscrit', at: Date.now(), historique: [{ statut: 'inscrit', at: Date.now() }],
    }
    d.inscriptionsFormation.unshift(i)
    if (x.formateurUserId) notifier(d, x.formateurUserId, 'formation', 'Nouvelle inscription', `${i.nom} s’est inscrit(e) à « ${x.titre} ».`, '/compte?onglet=inscrits')
    notifier(d, moi.id, 'formation', 'Inscription enregistrée ✔', `Tu es inscrit(e) à « ${x.titre} ». ${x.organisme} va confirmer ta place.`, `/formation/${x.id}`)
    return i
  })
}
export async function annulerInscriptionFormation(id) {
  modifier((d) => {
    const moi = moiOuErreur(d)
    const i = d.inscriptionsFormation.find((y) => y.id === id && y.userId === moi.id) || erreur('Inscription introuvable.')
    i.statut = 'annule'; i.historique.push({ statut: 'annule', at: Date.now() })
    notifier(d, i.formateurUserId, 'formation', 'Inscription annulée', `${i.nom} a annulé son inscription à « ${i.titre} ». Une place est libérée.`, '/compte?onglet=inscrits')
  })
}
// Le formateur confirme ou refuse une place
export async function repondreInscription(id, statut, message = '') {
  modifier((d) => {
    const moi = moiOuErreur(d)
    const i = d.inscriptionsFormation.find((y) => y.id === id && y.formateurUserId === moi.id) || erreur('Inscription introuvable.')
    if (!['confirme', 'refuse', 'inscrit'].includes(statut)) erreur('Action impossible.')
    i.statut = statut; i.reponse = message.trim(); i.historique.push({ statut, at: Date.now() })
    if (statut === 'confirme') notifier(d, i.userId, 'formation', 'Ta place est confirmée 🎓', `${i.organisme} confirme ta place pour « ${i.titre} ».${i.reponse ? ` Message : ${i.reponse}` : ''}`, `/formation/${i.formationId}`)
    if (statut === 'refuse') notifier(d, i.userId, 'formation', 'Inscription non retenue', `${i.organisme} n’a pas pu retenir ton inscription à « ${i.titre} ».${i.reponse ? ` Message : ${i.reponse}` : ''}`, '/formations')
  })
}
export async function marquerPresence(id, present) {
  modifier((d) => {
    const moi = moiOuErreur(d)
    const i = d.inscriptionsFormation.find((y) => y.id === id && y.formateurUserId === moi.id) || erreur('Inscription introuvable.')
    i.present = present
  })
}
export async function adminRetirerFormation(id, retirer = true) {
  modifier((d) => {
    adminOuErreur(d)
    const x = d.formations.find((y) => meme(y.id, id))
    if (!x) return
    x.statut = retirer ? 'retiree' : 'publiee'
    if (retirer) notifier(d, x.formateurUserId, 'verification', 'Formation retirée', `Ta formation « ${x.titre} » a été retirée par MokeeWork car elle ne respecte pas la politique d’utilisation.`, '/compte?onglet=formations')
  })
}
export async function adminSupprimerInscription(id) {
  modifier((d) => { adminOuErreur(d); d.inscriptionsFormation = d.inscriptionsFormation.filter((i) => i.id !== id) })
}

// ======================= PLUSIEURS ENTREPRISES =======================
export async function creerEntreprise(f) {
  await pause()
  return modifier((d) => {
    const moi = moiOuErreur(d)
    if (moi.role !== 'entreprise') erreur('Passe dans l’espace entreprise pour ajouter une entreprise.')
    if (!f.nom?.trim() || f.nom.trim().length < 2) erreur('Écris le nom de l’entreprise.')
    if (entreprisesDe(d, moi.id).some((x) => x.nom.trim().toLowerCase() === f.nom.trim().toLowerCase())) erreur('Tu as déjà une entreprise avec ce nom.')
    if (!f.logo) erreur('Ajoute le logo de l’entreprise (obligatoire).')
    if (['facade', 'rue', 'interieur', 'equipe'].some((k) => !f.photos?.[k])) erreur('Ajoute les 4 photos : façade, avenue, intérieur et équipe au travail.')
    if (!f.secteur?.trim()) erreur('Indique le secteur d’activité.')
    if (!f.description?.trim() || f.description.trim().length < 20) erreur('Présente l’entreprise en quelques phrases (20 caractères minimum).')
    if (!f.quartier || !f.adresse?.trim()) erreur('Indique la commune et l’adresse.')
    const tel = normaliserTel(f.telephone || moi.telephone)
    if (!telValide(tel)) erreur('Numéro WhatsApp invalide. Exemple : 081 234 5678')
    const x = {
      id: uid('ent'), proprietaireId: moi.id, nom: f.nom.trim(), logo: f.logo, photos: f.photos, secteur: f.secteur.trim(), taille: f.taille || '',
      description: f.description.trim(), quartier: f.quartier, adresse: f.adresse.trim(), ville: f.ville || 'Kinshasa', telephone: tel, email: (f.email || '').trim(),
      site: (f.site || '').trim(), rccm: (f.rccm || '').trim(), statut: 'attente_paiement', createdAt: Date.now(), valideeLe: null,
    }
    d.entreprises.push(x)
    return x
  })
}
export async function supprimerEntrepriseEnAttente(id) {
  modifier((d) => {
    const moi = moiOuErreur(d)
    const x = (d.entreprises || []).find((y) => y.id === id && y.proprietaireId === moi.id) || erreur('Entreprise introuvable.')
    if (x.statut === 'validee') erreur('Une entreprise validée ne peut pas être supprimée ici.')
    d.entreprises = d.entreprises.filter((y) => y.id !== id)
    d.emploisCustom = d.emploisCustom.filter((e) => !(e.entrepriseId === id && e.statut === 'attente_paiement'))
  })
}

// ======================= PLUSIEURS MÉTIERS =======================
export async function ajouterMetier(f) {
  await pause()
  return modifier((d) => {
    const moi = moiOuErreur(d)
    if (moi.role !== 'artisan' || !moi.artisanId) erreur('Passe dans l’espace artisan pour ajouter un métier.')
    if (!f.metier?.trim()) erreur('Choisis le métier.')
    const mes = metiersDe(d, moi.id)
    if (mes.some((a) => a.metier.toLowerCase() === f.metier.trim().toLowerCase())) erreur('Tu as déjà ce métier.')
    if (!f.description?.trim() || f.description.trim().length < 20) erreur('Décris ce que tu fais dans ce métier (20 caractères minimum).')
    const pb = problemeRealisations(f.realisations || [])
    if (pb) erreur(pb)
    const pr = trouverArtisan(d, moi.artisanId) || erreur('Profil artisan introuvable.')
    const id = uid('a')
    const x = {
      ...nouvelArtisan(id, moi, { ...f, metier: f.metier.trim(), photo: pr.photoData || null, pieceIdentite: pr.pieceIdentite || null, zones: pr.zones, horaires: pr.horaires }),
      photo: pr.photo || null, quartier: pr.quartier || moi.quartier, langues: pr.langues || ['Français', 'Lingala'],
      statut: 'attente_paiement', proprietaireId: moi.id, principalId: pr.id, principal: false,
    }
    d.artisansCustom.push(x)
    return x
  })
}
export async function supprimerMetierEnAttente(id) {
  modifier((d) => {
    const moi = moiOuErreur(d)
    const a = d.artisansCustom.find((x) => meme(x.id, id) && x.proprietaireId === moi.id && x.principalId) || erreur('Métier introuvable.')
    if (a.statut !== 'attente_paiement') erreur('Un métier validé ne peut pas être supprimé ici.')
    d.artisansCustom = d.artisansCustom.filter((x) => !meme(x.id, id))
  })
}

// ======================= MOKEEPAY =======================
// Enregistre la session MokeePay liée à un paiement MokeeWork
export async function lierSessionMokeePay(paiementId, session) {
  modifier((d) => {
    const moi = moiOuErreur(d)
    const p = d.paiements.find((x) => x.id === paiementId && x.userId === moi.id) || erreur('Paiement introuvable.')
    p.mokeepay = { session: session.id, url: session.checkout_url, test: Boolean(session.test), at: Date.now() }
    if (session.test) p.test = true
  })
}
// MokeePay a confirmé (statut SUCCESS reçu par le serveur) : on valide le paiement
export async function confirmerPaiementMokeePay(paiementId, statut) {
  const p0 = getDB().paiements.find((x) => x.id === paiementId) || erreur('Paiement introuvable.')
  if (statut.status !== 'SUCCESS') erreur('MokeePay n’a pas encore confirmé ce paiement.')
  const attendu = Math.round(p0.devise === 'CDF' ? p0.montant : p0.montant * (getDB().parametres?.tauxUSD || 2300))
  if (statut.amount && Math.abs(Number(statut.amount) - attendu) > 1) erreur('Le montant reçu par MokeePay ne correspond pas. Contacte le support.')
  modifier((d) => { const p = d.paiements.find((x) => x.id === paiementId); if (p) { p.test = p.test || Boolean(statut.test); p.mokeepay = { ...(p.mokeepay || {}), confirme: true } } })
  return confirmerPaiement(paiementId)
}
// Compte TEST : valide tout de suite le paiement comme paiement TEST (aucun argent réel)
export async function validerPaiementTest(paiementId) {
  const d0 = getDB()
  const moi = d0.users.find((u) => u.id === d0.session)
  if (!moi?.compteTest) erreur('Réservé aux comptes test.')
  modifier((d) => { const p = d.paiements.find((x) => x.id === paiementId && x.userId === moi.id); if (p) p.test = true })
  return confirmerPaiement(paiementId)
}

// ======================= PRODUITS ET SERVICES DES ENTREPRISES =======================
export const CATEGORIES_PRODUIT = {
  produit: 'Produit à vendre',
  service: 'Service',
  immobilier_location: 'Maison / bien à louer',
  immobilier_vente: 'Maison / terrain à vendre',
}
export const UNITES_PRODUIT = ['la pièce', 'le kg', 'le carton', 'le sac', 'le litre', 'le lot', 'le mois', 'la nuit', 'la journée', 'la prestation', 'à discuter']
function verifierProduit(f) {
  if (!f.titre?.trim() || f.titre.trim().length < 4) erreur('Donne un titre (au moins 4 lettres).')
  if (!CATEGORIES_PRODUIT[f.categorie]) erreur('Choisis la catégorie.')
  if (!f.description?.trim() || f.description.trim().length < 20) erreur('Décris ton produit ou service (au moins 20 caractères).')
  if (f.unite !== 'à discuter' && !(Number(f.prix) > 0)) erreur('Indique un prix, ou choisis « à discuter ».')
  if (!f.commune?.trim()) erreur('Indique la commune.')
  if (!f.photos?.length) erreur('Ajoute au moins une photo.')
}
export async function creerProduit(f) {
  await pause()
  return modifier((d) => {
    const moi = moiOuErreur(d)
    if (moi.role !== 'entreprise') erreur('Réservé aux entreprises.')
    verifierProduit(f)
    const ent = f.entrepriseId ? (d.entreprises || []).find((e) => e.id === f.entrepriseId && e.proprietaireId === moi.id) : null
    const x = {
      id: uid('pr'), entrepriseUserId: moi.id, entrepriseId: ent?.id || null, entrepriseNom: ent?.nom || moi.entreprise || moi.nom,
      categorie: f.categorie, titre: f.titre.trim(), description: f.description.trim(), pointsForts: (f.pointsForts || []).map((p) => p.trim()).filter(Boolean).slice(0, 6),
      prix: f.unite === 'à discuter' ? 0 : Number(f.prix), devise: f.devise === 'USD' ? 'USD' : 'CDF', unite: f.unite || 'la pièce', livraison: Boolean(f.livraison),
      commune: f.commune.trim(), ville: f.ville?.trim() || 'Kinshasa', whatsapp: normaliserTel(f.whatsapp || moi.telephone), photos: f.photos.slice(0, 6),
      statut: 'attente_paiement', createdAt: Date.now(), publieLe: null, expireLe: null,
    }
    d.produits = [x, ...(d.produits || [])]
    return x
  })
}
export async function modifierProduit(id, f) {
  await pause()
  return modifier((d) => {
    const moi = moiOuErreur(d)
    const x = (d.produits || []).find((y) => y.id === id && y.entrepriseUserId === moi.id) || erreur('Annonce introuvable.')
    verifierProduit({ ...x, ...f })
    Object.assign(x, {
      categorie: f.categorie, titre: f.titre.trim(), description: f.description.trim(), pointsForts: (f.pointsForts || []).map((p) => p.trim()).filter(Boolean).slice(0, 6),
      prix: f.unite === 'à discuter' ? 0 : Number(f.prix), devise: f.devise === 'USD' ? 'USD' : 'CDF', unite: f.unite, livraison: Boolean(f.livraison),
      commune: f.commune.trim(), ville: f.ville?.trim() || x.ville, whatsapp: normaliserTel(f.whatsapp || x.whatsapp), photos: f.photos.slice(0, 6), modifieLe: Date.now(),
    })
    return x
  })
}
export async function changerStatutProduit(id, statut) {
  return modifier((d) => {
    const moi = moiOuErreur(d)
    const x = (d.produits || []).find((y) => y.id === id && y.entrepriseUserId === moi.id) || erreur('Annonce introuvable.')
    if (!['publiee', 'pause'].includes(statut) || !['publiee', 'pause'].includes(x.statut)) erreur('Action impossible.')
    if (statut === 'publiee' && x.expireLe && x.expireLe < Date.now()) erreur('Annonce expirée : republie-la.')
    x.statut = statut
  })
}
export async function supprimerProduit(id) {
  return modifier((d) => {
    const moi = moiOuErreur(d)
    d.produits = (d.produits || []).filter((y) => !(y.id === id && (y.entrepriseUserId === moi.id || estAdmin(moi))))
  })
}
// Annonce expirée : une nouvelle copie à payer (la gratuité ne revient pas)
export async function republierProduit(id) {
  return modifier((d) => {
    const moi = moiOuErreur(d)
    const x = (d.produits || []).find((y) => y.id === id && y.entrepriseUserId === moi.id) || erreur('Annonce introuvable.')
    const c = { ...x, id: uid('pr'), statut: 'attente_paiement', createdAt: Date.now(), publieLe: null, expireLe: null }
    d.produits = [c, ...d.produits]
    return c
  })
}
export async function adminRetirerProduit(id, retirer = true) {
  return modifier((d) => {
    adminOuErreur(d)
    const x = (d.produits || []).find((y) => y.id === id) || erreur('Annonce introuvable.')
    x.retireAdmin = retirer
    if (retirer) notifier(d, x.entrepriseUserId, 'signalement', 'Annonce retirée', `« ${x.titre} » a été retirée par MokeeWork.`, '/mes-produits')
  })
}

// ======================= SUPPRESSIONS SOUMISES À L'ADMINISTRATEUR =======================
// Une publication déjà faite ne se supprime pas sans l'accord de MokeeWork.
// « Casser » la cache pour toujours aux visiteurs ; elle reste visible dans le profil de son auteur.
const COLS_PUBLICATION = { offre: 'emploisCustom', formation: 'formations', produit: 'produits', metier: 'artisansCustom' }
const PROPRIO = { offre: 'entrepriseUserId', formation: 'formateurUserId', produit: 'entrepriseUserId', metier: 'proprietaireId' }
export const LIBELLES_PUBLICATION = { offre: 'Offre d’emploi', formation: 'Formation', produit: 'Produit / service', metier: 'Métier d’artisan' }
function maPublication(d, type, id, moi) {
  const x = (d[COLS_PUBLICATION[type]] || []).find((y) => meme(y.id, id)) || erreur('Publication introuvable.')
  const proprio = x[PROPRIO[type]] || (type === 'metier' && d.users.find((u) => meme(u.artisanId, x.id))?.id)
  if (!estAdmin(moi) && proprio !== moi.id) erreur('Ce n’est pas ta publication.')
  return x
}
const titreDe = (x) => x.titre || x.metier || 'Publication'
function prevenirAdmins(d, titre, texte) {
  d.users.filter((u) => u.role === 'admin').forEach((a) => notifier(d, a.id, 'signalement', titre, texte, '/admin?onglet=suppressions'))
}
export async function casserPublication(type, id) {
  return modifier((d) => {
    const moi = moiOuErreur(d)
    const x = maPublication(d, type, id, moi)
    if (x.statut === 'cassee') erreur('Cette publication est déjà cassée.')
    x.statutAvantCasse = x.statut
    x.statut = 'cassee'
    x.casseeLe = Date.now()
  })
}
// « Visible par moi seulement » : cachée au public, l'auteur la voit toujours ; réversible à tout moment
export async function basculerVisibilitePublication(type, id) {
  return modifier((d) => {
    const moi = moiOuErreur(d)
    const x = maPublication(d, type, id, moi)
    x.masqueParAuteur = !x.masqueParAuteur
    x.masqueLe = x.masqueParAuteur ? Date.now() : null
    return x.masqueParAuteur
  })
}
export async function demanderSuppressionPublication(type, id, raison = '') {
  return modifier((d) => {
    const moi = moiOuErreur(d)
    const x = maPublication(d, type, id, moi)
    x.suppressionDemandee = { at: Date.now(), raison: String(raison).slice(0, 500), userId: moi.id, userNom: moi.nom }
    prevenirAdmins(d, 'Demande de suppression', `${moi.nom} demande la suppression de « ${titreDe(x)} ».`)
  })
}
export async function annulerSuppressionPublication(type, id) {
  return modifier((d) => { const moi = moiOuErreur(d); const x = maPublication(d, type, id, moi); delete x.suppressionDemandee })
}
export async function adminDeciderSuppressionPublication(type, id, accepter) {
  return modifier((d) => {
    adminOuErreur(d)
    const col = COLS_PUBLICATION[type]
    const x = (d[col] || []).find((y) => meme(y.id, id)) || erreur('Publication introuvable.')
    const auteur = x.suppressionDemandee?.userId
    if (accepter) d[col] = d[col].filter((y) => !meme(y.id, id))
    else delete x.suppressionDemandee
    if (auteur) notifier(d, auteur, 'signalement', accepter ? 'Suppression acceptée' : 'Suppression refusée', accepter ? `« ${titreDe(x)} » a été supprimée.` : `MokeeWork a gardé « ${titreDe(x)} ». Tu peux la casser pour la cacher aux visiteurs.`, '/compte')
  })
}
// Compte : la suppression doit être approuvée par l'administrateur
export async function demanderSuppressionCompte(raison = '') {
  return modifier((d) => {
    const u = moiOuErreur(d)
    u.suppressionDemandee = { at: Date.now(), raison: String(raison).slice(0, 500) }
    prevenirAdmins(d, 'Demande de suppression de compte', `${u.nom} demande la suppression de son compte.`)
  })
}
export async function annulerSuppressionCompte() {
  return modifier((d) => { const u = moiOuErreur(d); delete u.suppressionDemandee })
}
export async function adminDeciderSuppressionCompte(userId, accepter) {
  const r = modifier((d) => {
    adminOuErreur(d)
    const u = d.users.find((x) => x.id === userId) || erreur('Compte introuvable.')
    if (!accepter) { delete u.suppressionDemandee; notifier(d, u.id, 'signalement', 'Suppression du compte refusée', 'MokeeWork a gardé ton compte. Contacte-nous pour en savoir plus.', '/compte'); return }
    d.users = d.users.filter((x) => x.id !== u.id)
    d.artisansCustom = d.artisansCustom.filter((a) => a.proprietaireId !== u.id && !meme(a.id, u.artisanId))
    d.emploisCustom = d.emploisCustom.filter((e) => e.entrepriseUserId !== u.id)
    d.formations = (d.formations || []).filter((f) => f.formateurUserId !== u.id)
    d.produits = (d.produits || []).filter((p) => p.entrepriseUserId !== u.id)
    d.entreprises = (d.entreprises || []).filter((e) => e.proprietaireId !== u.id)
    delete d.favoris[u.id]; delete d.favorisEmplois[u.id]; delete d.blocages[u.id]
    d.notifications = d.notifications.filter((n) => n.userId !== u.id)
    d.alertes = d.alertes.filter((a) => a.userId !== u.id)
  })
  if (accepter && SYNC_ACTIF) await supprimerCompteServeur(userId)
  return r
}

// ======================= J'AIME ET COMMENTAIRES =======================
export async function basculerJaime(type, pubId) {
  return modifier((d) => {
    const moi = moiOuErreur(d)
    const id = `j_${type}_${pubId}_${moi.id}`
    d.jaimes = d.jaimes || []
    const deja = d.jaimes.some((j) => j.id === id)
    d.jaimes = deja ? d.jaimes.filter((j) => j.id !== id) : [{ id, type, pubId: String(pubId), userId: moi.id, at: Date.now() }, ...d.jaimes]
    return !deja
  })
}
export async function commenter(type, pubId, texte, auteurId) {
  const t = String(texte || '').trim()
  if (t.length < 2) erreur('Écris ton commentaire.')
  if (t.length > 1000) erreur('Commentaire trop long (1000 caractères maximum).')
  return modifier((d) => {
    const moi = moiOuErreur(d)
    d.commentaires = d.commentaires || []
    const c = { id: uid('cm'), type, pubId: String(pubId), userId: moi.id, nom: moi.nom, texte: t, at: Date.now() }
    d.commentaires.unshift(c)
    if (auteurId && auteurId !== moi.id) notifier(d, auteurId, 'message', 'Nouveau commentaire', `${moi.nom} : « ${t.slice(0, 80)} »`, '')
    return c
  })
}
export async function supprimerCommentaire(id) {
  return modifier((d) => {
    const moi = moiOuErreur(d)
    d.commentaires = (d.commentaires || []).filter((c) => !(c.id === id && (c.userId === moi.id || estAdmin(moi))))
  })
}
