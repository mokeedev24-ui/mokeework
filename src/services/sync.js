// ============================================================
//  MokeeWork – synchronisation avec la base de données du serveur
//  Chaque modification faite sur le téléphone est envoyée au serveur ;
//  ce que les autres publient (offres, candidatures, messages…) est récupéré
//  toutes les quelques secondes. Le serveur applique les règles de sécurité.
// ============================================================
import { getDB, appliquer, surModification, reinitialiserPartage } from './db'

const API = (import.meta.env.BASE_URL || '/') + 'api/donnees.php'
export const SYNC_ACTIF = typeof window !== 'undefined' && !import.meta.env.VITE_APERCU && import.meta.env.MODE !== 'test'
const TABLEAUX = ['users', 'artisansCustom', 'emploisCustom', 'entreprises', 'formations', 'produits', 'jaimes', 'commentaires', 'paiements', 'demandes', 'avis', 'conversations', 'messages',
  'candidatures', 'inscriptionsFormation', 'notifications', 'alertes', 'signalements', 'devis']
const DICOS = ['artisanPatch', 'emploiPatch', 'favoris', 'favorisEmplois', 'blocages']
const CLE = 'mw_sync_v1'

// ---------- État (session serveur, curseur, dernières versions connues) ----------
function lireEtat() { try { return { vus: {}, curseur: 0, ...JSON.parse(localStorage.getItem(CLE) || '{}') } } catch { return { vus: {}, curseur: 0 } } }
let etat = lireEtat()
function sauverEtat() { try { localStorage.setItem(CLE, JSON.stringify(etat)) } catch { /* plein */ } }
export const jetonServeur = () => etat.jeton || null
export const uidServeur = () => etat.uid || null

// Empreinte courte d'un enregistrement (pour savoir s'il a changé)
function sig(o) {
  const s = JSON.stringify(o)
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0
  return `${s.length}:${(h >>> 0).toString(36)}`
}

// Enregistrements partagés d'une collection (les exemples restent sur le téléphone)
function enumerer(d, col) {
  const m = new Map()
  if (col === 'parametres') { if (d.parametres) m.set('global', d.parametres); return m }
  if (DICOS.includes(col)) {
    // Les artisans d'exemple (numéros) restent sur le téléphone
    for (const [k, v] of Object.entries(d[col] || {})) if (k !== 'invite' && v != null && !(col === 'artisanPatch' && /^\d+$/.test(k))) m.set(String(k), v)
    return m
  }
  for (const x of d[col] || []) {
    if (!x || x.id == null || x.demo || String(x.id).includes('_demo')) continue
    // Données des comptes de test : seul le compte de test lui-même les envoie
    const auteur = String(x.proprietaireId || x.entrepriseUserId || x.formateurUserId || '')
    if (auteur.startsWith('u_test_') && auteur !== etat.uid) continue
    m.set(String(x.id), x)
  }
  return m
}
const COLLECTIONS = [...TABLEAUX, ...DICOS, 'parametres']

// Applique dans la base du téléphone ce qui vient du serveur
function poser(d, col, id, data) {
  if (col === 'parametres') { if (data) d.parametres = { ...(d.parametres || {}), ...data }; return }
  if (DICOS.includes(col)) {
    d[col] = { ...(d[col] || {}) }
    if (data == null) delete d[col][id]; else d[col][id] = data
    return
  }
  const liste = d[col] || []
  const i = liste.findIndex((x) => String(x.id) === String(id))
  if (data == null) { if (i >= 0) liste.splice(i, 1) }
  else if (i >= 0) liste[i] = data
  else liste.unshift(data)
  d[col] = liste
}

async function appel(action, { method = 'GET', query = '', body, form } = {}) {
  const headers = {}
  if (etat.jeton) headers['X-MW-Session'] = etat.jeton
  if (body) headers['Content-Type'] = 'application/json'
  let r
  try {
    r = await fetch(`${API}?action=${action}${query}`, { method, headers, cache: 'no-store', body: form || (body ? JSON.stringify(body) : undefined) })
  } catch { throw Object.assign(new Error('Pas de connexion internet. Réessaie.'), { hors: true }) }
  let j = {}
  try { j = await r.json() } catch { /* vide */ }
  if (!r.ok) throw Object.assign(new Error(j.error || 'Le serveur ne répond pas. Réessaie dans un instant.'), { status: r.status })
  return j
}

// ---------- Connexion ----------
function ouvrirSession(r) {
  etat = { ...etat, jeton: r.jeton, uid: r.uid, admin: Boolean(r.admin), curseur: 0 }
  sauverEtat()
}
export const authGoogle = (credential, uidLocal) => appel('auth_google', { method: 'POST', body: { credential, uidLocal } }).then((r) => { ouvrirSession(r); return r })
export const authCreer = (email, mdp, uidLocal) => appel('auth_creer', { method: 'POST', body: { email, mdp, uidLocal } }).then((r) => { ouvrirSession(r); return r })
export const authMdp = (email, mdp) => appel('auth_mdp', { method: 'POST', body: { email, mdp } }).then((r) => { ouvrirSession(r); return r })
export const authMigrer = (email, mdp, sel, hash, uid) => appel('auth_migrer', { method: 'POST', body: { email, mdp, sel, hash, uid } }).then((r) => { ouvrirSession(r); return r })
export const changerMdpServeur = (ancien, nouveau) => appel('auth_mdp_changer', { method: 'POST', body: { ancien, nouveau } })
export const activerAdminServeur = (email, mdp, uid) => appel('admin_compte', { method: 'POST', body: { email, mdp, uid } })
export const etatBase = () => appel('etat')
export const supprimerCompteServeur = (uid) => appel('admin_supprimer_compte', { method: 'POST', body: { uid } })

// Déconnexion : les données privées quittent le téléphone (elles restent sur le serveur)
export async function fermerSession() {
  if (!SYNC_ACTIF) return
  try { await pousser() } catch { /* hors ligne */ }
  if (etat.jeton) appel('deconnexion', { method: 'POST' }).catch(() => {})
  etat = { vus: {}, curseur: 0 }
  sauverEtat()
  reinitialiserPartage()
  tirer().catch(() => {})
}

// ---------- Envoi des modifications ----------
let minuterie = null
let envoiEnCours = null
let surRefus = null
export const quandRefus = (f) => { surRefus = f }
function planifier() { if (!SYNC_ACTIF || !etat.jeton) return; clearTimeout(minuterie); minuterie = setTimeout(() => pousser().catch(() => {}), 350) }

export async function pousser() {
  if (!SYNC_ACTIF || !etat.jeton) return
  if (envoiEnCours) { await envoiEnCours; }
  envoiEnCours = (async () => {
    const d = getDB()
    const changements = []
    for (const col of COLLECTIONS) {
      const cur = enumerer(d, col)
      const vus = etat.vus[col] || {}
      for (const [id, obj] of cur) if (vus[id] !== sig(obj) && vus[id] !== `refus:${sig(obj)}`) changements.push({ col, id, data: obj })
      for (const id of Object.keys(vus)) if (!cur.has(id) && vus[id] !== 'refus') changements.push({ col, id, data: null })
    }
    if (!changements.length) return
    for (let i = 0; i < changements.length; i += 150) {
      const lot = changements.slice(i, i + 150)
      let r
      try { r = await appel('ecrire', { method: 'POST', body: { changements: lot } }) } catch (e) {
        if (e.status === 401) { etat.jeton = null; sauverEtat(); surRefus?.({ session: true }) }
        return
      }
      const aPoser = []
      const refus = []
      for (const x of r.resultats || []) {
        etat.vus[x.col] = etat.vus[x.col] || {}
        const local = enumerer(getDB(), x.col).get(String(x.id))
        if (x.ok) {
          if (x.data === null || x.data === undefined) { if (!local) delete etat.vus[x.col][x.id]; else etat.vus[x.col][x.id] = sig(local); continue }
          if (local && sig(local) !== sig(x.data)) aPoser.push(x)
          etat.vus[x.col][x.id] = sig(x.data)
        } else {
          if (x.data) { aPoser.push(x); etat.vus[x.col][x.id] = sig(x.data) }
          else if (local) etat.vus[x.col][x.id] = `refus:${sig(local)}` // refusé : réessayé à la prochaine ouverture du site
          else etat.vus[x.col][x.id] = 'refus'
          refus.push(x)
          // Gardé pour prévenir l'auteur (publications)
          if (!etat.migration && ['artisansCustom', 'emploisCustom', 'produits', 'formations', 'paiements', 'entreprises'].includes(x.col)) {
            etat.refus = [{ col: x.col, id: x.id, raison: x.raison, at: Date.now() }, ...(etat.refus || []).filter((r) => !(r.col === x.col && r.id === x.id))].slice(0, 20)
          }
        }
      }
      if (aPoser.length) appliquer((db) => { aPoser.forEach((x) => poser(db, x.col, x.id, x.data)) })
      sauverEtat()
      if (refus.length && !etat.migration) surRefus?.({ refus })
    }
  })()
  try { await envoiEnCours } finally { envoiEnCours = null }
}

// ---------- Réception ----------
let lectureEnCours = null
export async function tirer() {
  if (!SYNC_ACTIF) return
  if (lectureEnCours) return lectureEnCours
  lectureEnCours = (async () => {
    for (let tour = 0; tour < 20; tour++) {
      const r = await appel('lire', { query: `&depuis=${etat.curseur || 0}` })
      if (etat.jeton && !r.uid) { etat.jeton = null; sauverEtat(); surRefus?.({ session: true }) }
      const liste = r.enreg || []
      if (liste.length) {
        appliquer((db) => {
          for (const x of liste) {
            if (!COLLECTIONS.includes(x.c)) continue
            poser(db, x.c, x.i, x.d)
            etat.vus[x.c] = etat.vus[x.c] || {}
            if (x.d == null) delete etat.vus[x.c][x.i]; else etat.vus[x.c][x.i] = sig(x.d)
          }
        })
      }
      etat.curseur = r.curseur || etat.curseur
      sauverEtat()
      if (!r.suite) break
    }
  })()
  try { await lectureEnCours } finally { lectureEnCours = null }
}

// Après la connexion : récupérer tout ce qui concerne ce compte, puis envoyer ce que le téléphone avait déjà (ancien compte)
export async function apresConnexion() {
  etat.curseur = 0; etat.migration = true; sauverEtat()
  try { await tirer(); renvoyerMesPublications(); await pousser() } finally { etat.migration = false; sauverEtat() }
}

// Oublie l'empreinte de ses propres publications : le prochain envoi les renvoie au serveur
const AUTEUR = { artisansCustom: ['proprietaireId'], emploisCustom: ['entrepriseUserId'], produits: ['entrepriseUserId'], formations: ['formateurUserId'], entreprises: ['proprietaireId'] }
export function renvoyerMesPublications() {
  const uid = etat.uid
  if (!uid) return
  try {
    const d = getDB()
    const moi = (d.users || []).find((u) => u.id === uid)
    if (moi && etat.vus.users) delete etat.vus.users[uid]
    for (const [col, champs] of Object.entries(AUTEUR)) {
      for (const x of d[col] || []) {
        const aMoi = champs.some((c) => x[c] === uid) || (col === 'artisansCustom' && moi && String(moi.artisanId) === String(x.id))
        if (aMoi && etat.vus[col]) delete etat.vus[col][String(x.id)]
      }
    }
    sauverEtat()
  } catch { /* base pas prête */ }
}

// ---------- Démarrage : envoi automatique + lecture régulière ----------
let demarre = false
export function demarrerSync() {
  if (!SYNC_ACTIF || demarre) return
  demarre = true
  // À chaque ouverture du site, les publications refusées sont renvoyées une fois
  for (const col of Object.keys(etat.vus || {})) for (const [id, v] of Object.entries(etat.vus[col])) if (String(v).startsWith('refus:')) delete etat.vus[col][id]
  // … et le compte renvoie toujours ses propres publications : elles finissent sur le serveur, même envoyées avant la base commune
  renvoyerMesPublications()
  sauverEtat()
  surModification(planifier)
  const cycle = async () => { try { await pousser(); await tirer() } catch { /* hors ligne : on réessaie */ } }
  chargerMode()
  setInterval(chargerMode, 10 * 60 * 1000)
  cycle()
  setInterval(() => { if (document.visibilityState === 'visible') cycle() }, 12000)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') cycle() })
  window.addEventListener('online', cycle)
}
export const synchroniserMaintenant = async () => { await pousser(); await tirer() }
// Publications refusées par le serveur (pour prévenir leur auteur)
// Mode payant : activé tout seul quand MokeePay annonce son passage en mode réel
export const modePayant = () => Boolean(etat.payant)
export async function chargerMode() {
  if (!SYNC_ACTIF) return
  try { const r = await appel('etat'); if (Boolean(r.payant) !== Boolean(etat.payant)) { etat.payant = Boolean(r.payant); sauverEtat(); appliquer(() => {}) } } catch { /* hors ligne */ }
}
export const mesRefus = () => (etat.refus || []).filter((r) => Date.now() - r.at < 7 * 86400000)
export const oublierRefus = (col, id) => { etat.refus = (etat.refus || []).filter((r) => !(r.col === col && r.id === id)); sauverEtat() }
export const journalRefus = () => appel('admin_refus')
export const publicationsServeur = () => appel('admin_publications')
export const contactsServeur = (traite) => (traite ? appel('admin_contacts', { method: 'POST', body: { traite } }) : appel('admin_contacts'))
// « Contacter » : la demande du client part à la Direction MokeeWork (aperçu Claude : simulé)
export const contacterDirection = (body) => (SYNC_ACTIF ? appel('contact_client', { method: 'POST', body }) : new Promise((ok) => setTimeout(() => ok({ ok: true }), 600)))
export const publierParAdmin = (col, id) => appel('admin_publier', { method: 'POST', body: { col, id } })

// ---------- Fichiers (photos, CV) ----------
export async function envoyerFichierServeur(cle, blob, genre = 'image', nom = '') {
  if (!SYNC_ACTIF || !etat.jeton) return false
  const fd = new FormData()
  fd.append('cle', cle); fd.append('genre', genre); fd.append('nom', nom || cle)
  fd.append('fichier', blob, nom || cle)
  try { await appel('fichier_envoyer', { method: 'POST', form: fd }); return true } catch { return false }
}
export async function lireFichierServeur(cle) {
  if (!SYNC_ACTIF) return null
  try {
    const r = await fetch(`${API}?action=fichier&cle=${encodeURIComponent(cle)}`, { headers: etat.jeton ? { 'X-MW-Session': etat.jeton } : {} })
    if (!r.ok) return null
    return { blob: await r.blob(), nom: decodeURIComponent(r.headers.get('X-Nom-Fichier') || cle), type: r.headers.get('Content-Type') || '' }
  } catch { return null }
}
