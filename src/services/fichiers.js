// ============================================================
//  Fichiers des candidats (CV) – stockés dans IndexedDB du navigateur
//  (localStorage est trop petit pour des PDF).
//  Avec le serveur : saveFichier = upload, lireFichier = téléchargement
//  protégé (réservé à l'entreprise qui a publié l'offre).
// ============================================================
import { envoyerFichierServeur, lireFichierServeur, jetonServeur } from './sync'

const DB = 'mokeework_fichiers'
const STORE = 'cv'
const IMAGES = 'images' // photos des réalisations (trop lourdes pour localStorage)

function ouvrir() {
  return new Promise((ok, ko) => {
    if (!('indexedDB' in window)) return ko(new Error('Stockage de fichiers indisponible sur ce navigateur.'))
    const r = indexedDB.open(DB, 2)
    r.onupgradeneeded = () => {
      if (!r.result.objectStoreNames.contains(STORE)) r.result.createObjectStore(STORE)
      if (!r.result.objectStoreNames.contains(IMAGES)) r.result.createObjectStore(IMAGES)
    }
    r.onsuccess = () => ok(r.result)
    r.onerror = () => ko(r.error)
  })
}

export async function saveFichier(id, file) {
  const db = await ouvrir()
  const data = { nom: file.name, type: file.type || typeDepuisNom(file.name), taille: file.size, blob: file }
  return new Promise((ok, ko) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put(data, id)
    tx.oncomplete = () => { envoyer(id, 'cv'); ok(true) }
    tx.onerror = () => ko(tx.error)
  })
}

// ---------- Copie sur le serveur (visible depuis les autres téléphones) ----------
const CLE_ATTENTE = 'mw_fichiers_a_envoyer'
const attente = () => { try { return JSON.parse(localStorage.getItem(CLE_ATTENTE) || '[]') } catch { return [] } }
const garderAttente = (l) => { try { localStorage.setItem(CLE_ATTENTE, JSON.stringify([...new Set(l)].slice(-500))) } catch { /* plein */ } }
async function envoyer(id, genre) {
  try {
    let blob, nom = id
    if (genre === 'cv') { const f = await lireLocal(STORE, id); if (!f) return; blob = f.blob; nom = f.nom }
    else { const u = await lireLocal(IMAGES, id); if (!u) return; blob = await (await fetch(u)).blob() }
    const ok = await envoyerFichierServeur(id, blob, genre, nom)
    garderAttente(ok ? attente().filter((x) => x.id !== id) : [...attente().filter((x) => x.id !== id), { id, genre }])
  } catch { garderAttente([...attente(), { id, genre }]) }
}
export async function renvoyerFichiersEnAttente() {
  if (!jetonServeur()) return
  // Une seule fois par téléphone : photos et CV enregistrés avant la base de données
  const cleMigre = `mw_fichiers_migres_${jetonServeur().slice(0, 8)}`
  if (!localStorage.getItem(cleMigre)) {
    try {
      const db = await ouvrir()
      const cles = (store) => new Promise((ok) => { const r = db.transaction(store).objectStore(store).getAllKeys(); r.onsuccess = () => ok(r.result || []); r.onerror = () => ok([]) })
      const images = await cles(IMAGES)
      const docs = await cles(STORE)
      garderAttente([...attente(), ...images.map((id) => ({ id: String(id), genre: 'image' })), ...docs.map((id) => ({ id: String(id), genre: 'cv' }))])
      localStorage.setItem(cleMigre, '1')
    } catch { /* on réessaiera */ }
  }
  for (const x of attente()) await envoyer(x.id, x.genre)
}
function lireLocal(store, id) {
  return ouvrir().then((db) => new Promise((ok, ko) => {
    const r = db.transaction(store).objectStore(store).get(id)
    r.onsuccess = () => ok(r.result || null)
    r.onerror = () => ko(r.error)
  }))
}
function ecrireLocal(store, id, v) {
  return ouvrir().then((db) => new Promise((ok) => {
    const tx = db.transaction(store, 'readwrite'); tx.objectStore(store).put(v, id); tx.oncomplete = () => ok(true); tx.onerror = () => ok(false)
  })).catch(() => false)
}
const enDataUrl = (blob) => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => ko(r.error); r.readAsDataURL(blob) })

// Retourne { nom, type, taille, blob } ou null (pris sur le serveur s'il n'est pas sur ce téléphone)
export async function lireFichier(id) {
  const local = await lireLocal(STORE, id).catch(() => null)
  if (local) return local
  const s = await lireFichierServeur(id)
  if (!s) return null
  const f = { nom: s.nom, type: s.type || typeDepuisNom(s.nom), taille: s.blob.size, blob: s.blob }
  ecrireLocal(STORE, id, f)
  return f
}

export async function supprimerFichier(id) {
  try {
    const db = await ouvrir()
    db.transaction(STORE, 'readwrite').objectStore(STORE).delete(id)
  } catch { /* rien */ }
}

export function typeDepuisNom(nom = '') {
  const ext = nom.split('.').pop().toLowerCase()
  return { pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }[ext] || ''
}

// Formats que MokeeWork sait afficher dans son lecteur intégré
export const FORMATS_CV = '.pdf,.docx,.jpg,.jpeg,.png,.webp'
export function cvAccepte(file) {
  if (!file) return 'Ajoute ton CV.'
  if (file.size > 5 * 1024 * 1024) return 'CV trop lourd : 5 Mo maximum.'
  if (!typeDepuisNom(file.name)) return 'Format non accepté. Envoie ton CV en PDF, Word (.docx) ou photo.'
  return null
}

// ---------- Images des réalisations ----------
export async function saveImage(id, dataUrl) {
  const db = await ouvrir()
  return new Promise((ok, ko) => {
    const tx = db.transaction(IMAGES, 'readwrite')
    tx.objectStore(IMAGES).put(dataUrl, id)
    tx.oncomplete = () => { envoyer(id, 'image'); ok(id) }
    tx.onerror = () => ko(tx.error)
  })
}
const cacheImages = new Map()
export async function lireImage(id) {
  if (cacheImages.has(id)) return cacheImages.get(id)
  const db = await ouvrir()
  const v = await new Promise((ok, ko) => {
    const r = db.transaction(IMAGES).objectStore(IMAGES).get(id)
    r.onsuccess = () => ok(r.result || null)
    r.onerror = () => ko(r.error)
  })
  if (v) { cacheImages.set(id, v); return v }
  // Photo enregistrée depuis un autre téléphone
  const s = await lireFichierServeur(id)
  if (!s) return null
  const url = await enDataUrl(s.blob)
  cacheImages.set(id, url)
  ecrireLocal(IMAGES, id, url)
  return url
}
export async function supprimerImage(id) {
  cacheImages.delete(id)
  try { const db = await ouvrir(); db.transaction(IMAGES, 'readwrite').objectStore(IMAGES).delete(id) } catch { /* rien */ }
}

// CV enregistré dans le profil du candidat (pour postuler plus vite)
export const cleCvProfil = (userId) => `profil_${userId}`
