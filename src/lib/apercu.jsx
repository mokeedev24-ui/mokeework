// ============================================================
//  Mode APERÇU (uniquement dans l'aperçu Claude, jamais sur mokeework.com)
//  - on entre directement, sans connexion (Google ne marche pas dans l'aperçu)
//  - un petit bouton permet de voir le site avec chaque rôle
// ============================================================
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, X } from 'lucide-react'
import { getDB, modifier, useMoi } from '../services/db'

export const APERCU = import.meta.env.VITE_APERCU === '1'

const PROPRIO = { id: 'u_proprio', role: 'admin', espace: 'admin', email: 'mokeedev24@gmail.com', nom: 'Propriétaire MokeeWork', telephone: '243810000099', quartier: 'Gombe', createdAt: Date.now() }
const APPRENANT = { id: 'u_apprenant_apercu', role: 'apprenant', espace: 'apprenant', email: 'apprenant@demo.mokeework.com', nom: 'Rachel Mwamba', telephone: '243810000098', quartier: 'Lemba', apprenant: { niveau: 'Diplôme d’État', interets: ['Informatique', 'Couture et mode'] }, demo: true, createdAt: Date.now() }

const ROLES = [
  ['u_proprio', 'Propriétaire (admin)', '/admin'],
  ['u_ent_1', 'Entreprise', '/compte'],
  ['u_art_1', 'Artisan', '/compte'],
  ['u_cand_1', 'Chercheur d’emploi', '/emplois'],
  ['u_cli_1', 'Chercheur d’artisan', '/artisans'],
  ['u_form_1', 'Formateur', '/compte'],
  ['u_apprenant_apercu', 'Apprenant', '/formations'],
  [null, 'Visiteur sans compte', '/formations'],
]

// Appelé une fois au démarrage : comptes de l'aperçu + entrée directe
export function preparerApercu() {
  if (!APERCU) return
  modifier((d) => {
    for (const u of [PROPRIO, APPRENANT]) if (!d.users.some((x) => x.id === u.id)) d.users.push({ ...u })
    if (!d.session && !d.apercuDejaOuvert) d.session = PROPRIO.id
    d.apercuDejaOuvert = true
  })
}

export function BarreApercu() {
  const moi = useMoi()
  const nav = useNavigate()
  const [ouvert, setOuvert] = useState(false)
  if (!APERCU) return null
  function entrer(id, lien) {
    modifier((d) => { d.session = id; d.connexionEnCours = null })
    setOuvert(false)
    nav(lien)
  }
  const actuel = ROLES.find(([id]) => id === (moi?.id || null))
  return (
    <>
      <button onClick={() => setOuvert(true)} className="fixed bottom-24 left-3 z-[75] flex items-center gap-1.5 rounded-full bg-amber-400 px-3 py-2 text-xs font-extrabold text-amber-950 shadow-lg ring-2 ring-white" aria-label="Changer de rôle (aperçu)">
        <Eye className="h-4 w-4" /> Aperçu : {actuel ? actuel[1] : moi?.nom || 'Visiteur'}
      </button>
      {ouvert && (
        <div className="fixed inset-0 z-[90] flex items-end justify-center bg-night/60 p-3 sm:items-center" onClick={() => setOuvert(false)} role="dialog" aria-modal="true">
          <div className="w-full max-w-sm rounded-3xl bg-white p-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <p className="text-lg font-extrabold text-night">Voir le site comme…</p>
              <button onClick={() => setOuvert(false)} className="grid h-9 w-9 place-items-center rounded-full bg-slate-100" aria-label="Fermer"><X className="h-4 w-4" /></button>
            </div>
            <p className="mt-1 text-xs text-slate-600">Uniquement dans l'aperçu Claude. Sur mokeework.com, chacun se connecte normalement.</p>
            <ul className="mt-3 grid gap-2">
              {ROLES.map(([id, label, lien]) => (
                <li key={label}><button onClick={() => entrer(id, lien)} className={`w-full rounded-xl px-4 py-3 text-left text-sm font-bold ring-1 ${actuel?.[0] === id ? 'bg-night text-white ring-night' : 'bg-white text-night ring-slate-200'}`}>{label}</button></li>
              ))}
            </ul>
            <button onClick={() => { try { localStorage.clear() } catch { /* */ } location.reload() }} className="mt-3 w-full text-xs font-semibold text-slate-500 underline">Remettre les données d'exemple à zéro</button>
          </div>
        </div>
      )}
    </>
  )
}
export { getDB }
