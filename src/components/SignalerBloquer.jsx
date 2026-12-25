import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Flag, Ban, Loader2 } from 'lucide-react'
import { Modal, toast } from './ui'
import { useDB, useMoi } from '../services/db'
import { signaler, basculerBlocage } from '../services/api'
import { signalerServeur } from '../lib/verification'

const RAISONS_OFFRE = ['Fausse offre / arnaque', 'On m’a demandé de l’argent pour ce travail', 'Entreprise qui n’existe pas', 'Informations trompeuses (salaire, lieu…)', 'Autre']
const RAISONS_PRODUIT = ['Arnaque / faux produit', 'On m’a demandé de payer avant de voir le produit ou le bien', 'Prix ou photos trompeurs', 'Entreprise injoignable', 'Autre']
const RAISONS_FORMATION = ['Faux centre / arnaque', 'On m’a demandé de l’argent pour m’inscrire', 'Formation qui n’a pas eu lieu', 'Informations trompeuses', 'Autre']
const RAISONS = ['Faux profil / arnaque', 'Demande d’argent à l’avance', 'Comportement irrespectueux', 'Travail non fait après paiement', 'Photos ou infos trompeuses', 'Autre']

export default function SignalerBloquer({ cible = 'artisan', cibleId, nom }) {
  const [ouvert, setOuvert] = useState(false)
  const [envoi, setEnvoi] = useState(false)
  const db = useDB()
  const moi = useMoi()
  const nav = useNavigate()
  const bloque = moi && (db.blocages[moi.id] || []).some((x) => String(x) === String(cibleId))

  async function envoyer(ev) {
    ev.preventDefault()
    const f = new FormData(ev.currentTarget)
    setEnvoi(true)
    try {
      await signaler({ cible, cibleId, raison: f.get('raison'), details: f.get('details') })
      // Signalement partagé : après 3 signalements, l'élément est caché jusqu'à la décision de l'admin
      await signalerServeur(`${cible}:${cibleId}`, f.get('raison'), f.get('details'), nom)
      setOuvert(false); toast('Merci. Notre équipe va vérifier sous 24 h.')
    } catch (e) { toast(e.message, 'err') }
    setEnvoi(false)
  }
  async function bloquer() {
    if (!moi) return nav(`/bienvenue?suite=${encodeURIComponent(location.pathname)}`)
    const b = await basculerBlocage(cibleId)
    toast(b ? `${nom} est bloqué. Tu ne verras plus son profil.` : `${nom} est débloqué.`)
    if (b) nav('/artisans')
  }

  return (
    <>
      <div className="flex flex-wrap justify-center gap-x-5 gap-y-1">
        <button onClick={() => setOuvert(true)} className="inline-flex items-center gap-1.5 py-2 text-sm font-semibold text-slate-600 hover:text-rouge"><Flag className="h-4 w-4" /> {cible === 'produit' ? 'Signaler cette annonce' : cible === 'offre' ? 'Signaler cette offre' : cible === 'formation' ? 'Signaler cette formation' : 'Signaler ce profil'}</button>
        {cible === 'artisan' && (
          <button onClick={bloquer} className="inline-flex items-center gap-1.5 py-2 text-sm font-semibold text-slate-600 hover:text-rouge"><Ban className="h-4 w-4" /> {bloque ? 'Débloquer' : 'Bloquer'}</button>
        )}
      </div>
      {ouvert && (
        <Modal titre={`Signaler ${nom}`} onClose={() => setOuvert(false)}>
          <form onSubmit={envoyer} className="space-y-3">
            <p className="text-sm text-slate-600">Ton signalement est anonyme pour la personne signalée.</p>
            <fieldset className="space-y-2">
              {(cible === 'produit' ? RAISONS_PRODUIT : cible === 'offre' ? RAISONS_OFFRE : cible === 'formation' ? RAISONS_FORMATION : RAISONS).map((r) => (
                <label key={r} className="flex cursor-pointer items-center gap-3 rounded-xl p-3 ring-1 ring-slate-200 has-[:checked]:bg-rouge-50 has-[:checked]:ring-rouge">
                  <input type="radio" name="raison" value={r} required className="h-4 w-4 accent-[#DC2626]" />
                  <span className="text-[15px]">{r}</span>
                </label>
              ))}
            </fieldset>
            <textarea name="details" rows={3} className="field resize-none" placeholder="Explique ce qui s'est passé (facultatif)" />
            <button disabled={envoi} className="btn-cta w-full">{envoi ? <Loader2 className="h-5 w-5 animate-spin" /> : <Flag className="h-5 w-5" />} Envoyer le signalement</button>
          </form>
        </Modal>
      )}
    </>
  )
}
