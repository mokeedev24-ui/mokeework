// « Connexion une seule fois » : on visite librement, on ne demande le compte
// qu'au moment d'agir (postuler, contacter un artisan, s'inscrire à une formation),
// puis on ramène la personne exactement sur la page qu'elle regardait.
import { useLocation, useNavigate } from 'react-router-dom'
import { useMoi } from '../services/db'
import { toast } from '../components/ui'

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
  toast('Connecte-toi ou crée ton compte (une seule fois) : tu reviens ensuite ici.')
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
