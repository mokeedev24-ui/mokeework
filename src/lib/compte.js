// « Connexion une seule fois » : on visite librement, on ne demande le compte
// qu'au moment d'agir (postuler, contacter un artisan, s'inscrire à une formation),
// puis on ramène la personne exactement sur la page qu'elle regardait.
import { useLocation, useNavigate } from 'react-router-dom'
import { useMoi } from '../services/db'

const CLE = 'mw_suite'

export function memoriserSuite(chemin) {
  try { if (chemin && chemin !== '/') sessionStorage.setItem(CLE, chemin) } catch { /* navigation privée */ }
}
// Lit (et efface) la page à retrouver après la création du profil
export function reprendreSuite() {
  try { const s = sessionStorage.getItem(CLE); sessionStorage.removeItem(CLE); return s } catch { return null }
}
export function lireSuite() {
  try { return sessionStorage.getItem(CLE) } catch { return null }
}
export function exigerCompte(nav, chemin) {
  memoriserSuite(chemin)
  nav(`/bienvenue?suite=${encodeURIComponent(chemin)}`)
}
// Espace conseillé pour continuer vers cette page
export function espacePourSuite(chemin) {
  if (!chemin) return null
  if (/^\/(f\/|formation|formations)/.test(chemin)) return 'formation'
  if (/^\/(offre|emplois|entreprise)/.test(chemin)) return 'candidat'
  if (/^\/(artisan|artisans|demande)/.test(chemin)) return 'client'
  return null
}

// Pour un bouton : exécute l'action si connecté, sinon passe par la connexion
export function useAvecCompte() {
  const moi = useMoi()
  const nav = useNavigate()
  const loc = useLocation()
  return (ev, action) => {
    if (moi) return action?.()
    ev?.preventDefault?.()
    exigerCompte(nav, loc.pathname + loc.search)
  }
}

// Seuls les artisans, entreprises et centres (et l'admin) peuvent écrire au WhatsApp de MokeeWork ; les clients passent par « Contacter »
export function usePeutContacterMokeeWork() {
  const moi = useMoi()
  return Boolean(moi && (moi.admin || ['artisan', 'entreprise', 'formateur'].includes(moi.role) || ['mokeedev24@gmail.com', 'contact@mokeework.com'].includes(String(moi.email || '').toLowerCase())))
}
