// ============================================================
//  Fichiers des candidats (CV) – stockés dans IndexedDB du navigateur
//  (localStorage est trop petit pour des PDF).
//  Avec le serveur : saveFichier = upload, lireFichier = téléchargement
//  protégé (réservé à l'entreprise qui a publié l'offre).
// ============================================================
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
    tx.oncomplete = () => ok(true)
    tx.onerror = () => ko(tx.error)
  })
}

// Retourne { nom, type, taille, blob } ou null
export async function lireFichier(id) {
  const db = await ouvrir()
  return new Promise((ok, ko) => {
    const r = db.transaction(STORE).objectStore(STORE).get(id)
    r.onsuccess = () => ok(r.result || null)
    r.onerror = () => ko(r.error)
  })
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
    tx.oncomplete = () => ok(id)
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
  if (v) cacheImages.set(id, v)
  return v
}
export async function supprimerImage(id) {
  cacheImages.delete(id)
  try { const db = await ouvrir(); db.transaction(IMAGES, 'readwrite').objectStore(IMAGES).delete(id) } catch { /* rien */ }
}

// CV enregistré dans le profil du candidat (pour postuler plus vite)
export const cleCvProfil = (userId) => `profil_${userId}`
