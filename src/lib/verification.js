// Vérification des comptes pro (entreprises, artisans, centres de formation)
// et profils RÉELS approuvés, partagés avec tous les visiteurs via le serveur.
import { getDB, modifier, rafraichir } from '../services/db'
import { ADMINS } from '../config'

const API = (import.meta.env.BASE_URL || '/') + 'api/verification.php'
export const APERCU = Boolean(import.meta.env.VITE_APERCU)

async function appel(action, { method = 'GET', query = '', body, admin, brut } = {}) {
  const headers = {}
  if (admin) headers['X-MW-Admin'] = admin
  if (body && !(body instanceof FormData)) headers['Content-Type'] = 'application/json'
  let r
  try {
    r = await fetch(`${API}?action=${action}${query}`, { method, headers, cache: 'no-store', body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined })
  } catch {
    throw new Error('Connexion impossible. Vérifie ta connexion internet et réessaie.')
  }
  if (brut) { if (!r.ok) throw new Error('Fichier introuvable.'); return r }
  let j = {}
  try { j = await r.json() } catch { /* réponse vide */ }
  if (!r.ok) throw Object.assign(new Error(j.error || 'Le serveur ne répond pas. Réessaie dans un instant.'), { status: r.status })
  return j
}

// ---------- Quelle vérification faut-il pour publier ? ----------
export const LIBELLES_TYPE = { artisan: 'Artisan', entreprise: 'Entreprise', formation: 'Centre de formation' }
export function cleVerification(objet, refId, d = getDB()) {
  if (objet === 'metier') return 'artisan'
  if (objet === 'formation') return 'formation'
  if (objet === 'produit') {
    const p = (d.produits || []).find((x) => String(x.id) === String(refId))
    return `entreprise:${p?.entrepriseId || 'principale'}`
  }
  if (objet === 'offre') {
    const e = d.emploisCustom.find((x) => String(x.id) === String(refId))
    return `entreprise:${e?.entrepriseId || 'principale'}`
  }
  return null // abonnement Premium : le profil est déjà vérifié
}
export const typeDeCle = (cle = '') => cle.split(':')[0]
export const dispense = (moi) => Boolean(moi?.compteTest || moi?.demo || ADMINS.includes(String(moi?.email || '').toLowerCase()))
// Vérification de la rubrique pro actuelle (artisan, entreprise, centre de formation)
export function clePro(moi) {
  if (moi?.role === 'artisan') return 'artisan'
  if (moi?.role === 'formateur') return 'formation'
  if (moi?.role === 'entreprise') return 'entreprise:principale'
  return null
}
// Compte pro pas encore approuvé : il reste sur la page d'attente
export const enAttenteApprobation = (moi) => { const c = clePro(moi); return Boolean(c && !dispense(moi) && maVerification(moi, c)?.statut !== 'approuvee') }
export const maVerification = (moi, cle) => (cle ? moi?.verifications?.[cle] || null : null)
export function estVerifie(moi, cle) {
  if (!cle || dispense(moi)) return true
  return maVerification(moi, cle)?.statut === 'approuvee'
}
// Une demande déjà approuvée (même personne) : on reprend son identité dans un nouveau formulaire
export const derniereDemande = (moi) => Object.values(moi?.verifications || {}).sort((a, b) => (b.at || 0) - (a.at || 0))[0] || null

export const STATUTS_VERIF = {
  en_attente: { label: 'En cours de vérification', cls: 'bg-amber-50 text-amber-800' },
  complement: { label: 'Complément demandé', cls: 'bg-sky-50 text-sky-800' },
  approuvee: { label: 'Vérifié', cls: 'bg-brand-50 text-brand-700' },
  refusee: { label: 'Refusée', cls: 'bg-rouge-50 text-rouge-700' },
  remplacee: { label: 'Remplacée', cls: 'bg-slate-100 text-slate-600' },
}

// ---------- Envoi du formulaire ----------
export async function envoyerVerification({ cle, donnees, fichiers }) {
  const d0 = getDB()
  const moi = d0.users.find((u) => u.id === d0.session)
  if (!moi) throw new Error('Connecte-toi d’abord.')
  const fd = new FormData()
  const precedente = maVerification(moi, cle)
  fd.append('donnees', JSON.stringify({
    ...donnees, type: typeDeCle(cle), cle,
    precedente: precedente && ['complement', 'refusee'].includes(precedente.statut) ? precedente.id : undefined,
    compte: { userId: moi.id, email: moi.email || '', nom: moi.nom || '', role: moi.role },
  }))
  for (const [nom, f] of Object.entries(fichiers)) if (f) fd.append(nom, f, f.name || `${nom}.jpg`)
  let r
  if (APERCU) r = { id: 'apercu' + Date.now().toString(16).padStart(14, '0').slice(-14), jeton: 'apercu', code: String(100000 + Math.floor(Math.random() * 899999)) }
  else r = await appel('soumettre', { method: 'POST', body: fd })
  const v = { id: r.id, jeton: r.jeton, code: r.code, statut: 'en_attente', message: '', type: typeDeCle(cle), cle, at: Date.now(), maj: Date.now(), titre: donnees.resume || '' }
  modifier((d) => {
    const u = d.users.find((x) => x.id === moi.id)
    u.verifications = { ...(u.verifications || {}), [cle]: v }
    d.notifications.unshift({ id: `n_${Date.now()}`, userId: moi.id, type: 'verification', titre: 'Demande de vérification envoyée', texte: 'MokeeWork vérifie tes informations. Tu seras prévenu(e) dès que c’est approuvé.', lien: '/verification', lu: false, at: Date.now() })
  })
  return v
}

// Met à jour le statut des demandes de l'utilisateur connecté
export async function actualiserMesVerifications() {
  const d0 = getDB()
  const moi = d0.users.find((u) => u.id === d0.session)
  if (!moi?.verifications || APERCU) return
  for (const [cle, v] of Object.entries(moi.verifications)) {
    if (!v?.id || v.statut === 'remplacee') continue
    try {
      const r = await appel('statut', { query: `&id=${encodeURIComponent(v.id)}&jeton=${encodeURIComponent(v.jeton)}` })
      if (r.statut !== v.statut || (r.message || '') !== (v.message || '')) {
        modifier((d) => {
          const u = d.users.find((x) => x.id === moi.id)
          if (!u?.verifications?.[cle]) return
          u.verifications[cle] = { ...u.verifications[cle], statut: r.statut, message: r.message || '', maj: Date.now() }
          const txt = { approuvee: ['Compte vérifié ✔', 'Tu peux maintenant publier sur MokeeWork.'], refusee: ['Vérification refusée', r.message || 'Ta demande n’a pas été acceptée.'], complement: ['Complément demandé', r.message || 'MokeeWork a besoin d’informations en plus.'] }[r.statut]
          if (txt) d.notifications.unshift({ id: `n_${Date.now()}${cle}`, userId: moi.id, type: 'verification', titre: txt[0], texte: txt[1], lien: '/verification', lu: false, at: Date.now() })
        })
      }
    } catch { /* hors ligne : on réessaiera */ }
  }
}

// ---------- Publication des offres / formations d'un compte approuvé ----------
const CLE_POUSSES = 'mw_publies_serveur'
const lirePousses = () => { try { return JSON.parse(localStorage.getItem(CLE_POUSSES) || '{}') } catch { return {} } }
const PRIVE = ['candidats', 'proprietaireId', 'entrepriseUserId', 'formateurUserId', 'email', 'inscrits']
function propre(o) { const x = { ...o }; PRIVE.forEach((k) => delete x[k]); return x }

let enCours = false
export async function synchroniserPublications() {
  if (APERCU || enCours) return
  const d = getDB()
  const moi = d.users.find((u) => u.id === d.session)
  if (!moi?.verifications) return
  enCours = true
  try {
    const pousses = lirePousses()
    const items = []
    for (const e of d.emploisCustom.filter((x) => x.entrepriseUserId === moi.id)) {
      const v = maVerification(moi, `entreprise:${e.entrepriseId || 'principale'}`)
      if (v?.statut === 'approuvee') items.push({ genre: 'offre', v, item: e, enLigne: e.statut === 'publiee' && (!e.expireLe || e.expireLe > Date.now()) })
    }
    for (const f of (d.formations || []).filter((x) => x.formateurUserId === moi.id && !x.demo)) {
      const v = maVerification(moi, 'formation')
      if (v?.statut === 'approuvee') items.push({ genre: 'formation', v, item: f, enLigne: ['publiee', 'pause'].includes(f.statut) })
    }
    for (const it of items) {
      const k = `${it.genre}:${it.item.id}`
      const sig = it.enLigne ? JSON.stringify(propre(it.item)).length + ':' + (it.item.statut || '') + ':' + (it.item.expireLe || '') : 'retire'
      if (pousses[k] === sig || (!it.enLigne && !pousses[k])) continue
      try {
        await appel(it.enLigne ? 'publier' : 'retirer', { method: 'POST', body: { genre: it.genre, demande: it.v.id, jeton: it.v.jeton, id: String(it.item.id), item: propre(it.item) } })
        pousses[k] = sig
      } catch { /* on réessaiera plus tard */ }
    }
    localStorage.setItem(CLE_POUSSES, JSON.stringify(pousses))
  } finally { enCours = false }
}

// ---------- Profils réels publics (visibles par tous) ----------
const CLE_CACHE = 'mw_reels_cache'
let reels = (() => { try { return JSON.parse(localStorage.getItem(CLE_CACHE) || 'null') } catch { return null } })() || { profils: [], offres: [], formations: [], masques: [] }
export const getReels = () => reels
let dernier = 0
export async function chargerReels(force = false) {
  if (APERCU) return reels
  if (!force && Date.now() - dernier < 60000) return reels
  dernier = Date.now()
  try {
    const r = await appel('publics')
    reels = { profils: r.profils || [], offres: r.offres || [], formations: r.formations || [], masques: r.masques || [] }
    try { localStorage.setItem(CLE_CACHE, JSON.stringify(reels)) } catch { /* plein */ }
    rafraichir()
  } catch { /* hors ligne : on garde le cache */ }
  return reels
}
export const urlPublique = (chemin) => (/^https?:/.test(chemin) ? chemin : (import.meta.env.BASE_URL || '/') + chemin)

// ---------- Signalement partagé (3 signalements = masqué jusqu'à la décision de l'admin) ----------
export async function signalerServeur(cible, raison, details, titre) {
  if (APERCU) return { ok: true }
  try { const r = await appel('signaler', { method: 'POST', body: { cible, raison, details, titre } }); chargerReels(true); return r } catch { return { ok: false } }
}
export async function candidatureServeur(offre, f, genre = 'offre') {
  if (APERCU) return
  await appel('candidature', { method: 'POST', body: { genre, offre, nom: f.nom, telephone: f.telephone, email: f.email, message: [f.message, f.experience && `Expérience : ${f.experience}`, f.disponibilite && `Disponibilité : ${f.disponibilite}`, f.quartier && `Quartier : ${f.quartier}`].filter(Boolean).join('\n') } })
}

// ---------- Administration ----------
const CLE_ADMIN = 'mw_code_admin_verif'
export const codeAdmin = () => { try { return sessionStorage.getItem(CLE_ADMIN) || '' } catch { return '' } }
export const retenirCodeAdmin = (c) => { try { c ? sessionStorage.setItem(CLE_ADMIN, c) : sessionStorage.removeItem(CLE_ADMIN) } catch { /* ignore */ } }
export const etatVerification = () => appel('etat')
export const installerCodeAdmin = (nouveau, ancien) => appel('admin_installer', { method: 'POST', body: { nouveau, ancien } })
export const listeDemandes = (code) => appel('admin_liste', { admin: code })
export const detailDemande = (code, id) => appel('admin_demande', { admin: code, query: `&id=${id}` })
export const deciderDemande = (code, body) => appel('admin_decider', { method: 'POST', admin: code, body })
export const listeSignalements = (code) => appel('admin_signalements', { admin: code })
export const traiterSignalement = (code, cible, choix) => appel('admin_signalement', { method: 'POST', admin: code, body: { cible, choix } })
export const renvoyerDecision = (code, id) => appel('admin_renvoyer', { method: 'POST', admin: code, body: { id } })
export const lireModeles = (code) => appel('admin_modeles', { admin: code })
export const enregistrerModeles = (code, modeles) => appel('admin_modeles', { method: 'POST', admin: code, body: modeles })
export const reglerWhatsApp = (code, whatsapp) => appel('admin_reglages', { method: 'POST', admin: code, body: { whatsapp } })
export async function fichierDemande(code, id, f) {
  const r = await appel('admin_fichier', { admin: code, query: `&id=${id}&f=${encodeURIComponent(f)}`, brut: true })
  return URL.createObjectURL(await r.blob())
}
