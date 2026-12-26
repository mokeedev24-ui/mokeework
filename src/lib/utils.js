import { SITE } from '../config'

// 25000 -> "25.000"
export const formatCDF = (n) => new Intl.NumberFormat('fr-FR').format(n).replace(/ |\s/g, '.')

// Unsplash : on demande une taille adaptée pour aller vite sur téléphone
export const unsplash = (id, w = 600) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=70`

export const waLink = (numero, message) =>
  `https://wa.me/${String(numero).replace(/\D/g, '')}?text=${encodeURIComponent(message)}`

export const waArtisan = (a) =>
  waLink(
    a.telephone,
    `Bonjour ${a.prenom}, je vous ai trouvé sur MokeeWork (${SITE.domaine}). J'ai besoin d'un ${a.metier.toLowerCase()} à ${a.quartier}. Êtes-vous disponible ?`,
  )

export const telLink = (numero) => `tel:+${String(numero).replace(/\D/g, '')}`

// Normalise pour comparer sans accents ni majuscules : "Électricien" ~ "electricien"
export const norm = (s = '') =>
  s.toString().normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

export const ilYA = (jours) => {
  if (jours <= 0) return "Aujourd'hui"
  if (jours === 1) return 'Hier'
  if (jours < 7) return `Il y a ${jours} jours`
  const s = Math.round(jours / 7)
  return s === 1 ? 'Il y a 1 semaine' : `Il y a ${s} semaines`
}

export const initiales = (nom = '') =>
  nom.split(/\s+/).filter(Boolean).slice(0, 2).map((m) => m[0]).join('').toUpperCase()

// Android : on laisse choisir entre WhatsApp et WhatsApp Business (les deux applis peuvent être installées)
export const estAndroid = () => typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent || '')
export const waIntent = (texte, business = false, numero = '') =>
  `intent://send?${numero ? `phone=${String(numero).replace(/\D/g, '')}&` : ''}text=${encodeURIComponent(texte)}#Intent;scheme=whatsapp;package=${business ? 'com.whatsapp.w4b' : 'com.whatsapp'};S.browser_fallback_url=${encodeURIComponent(waLink(numero, texte))};end`
