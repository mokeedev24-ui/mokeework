import { useState } from 'react'
import { EyeOff, Eye, Lock, Trash2, Loader2, Clock } from 'lucide-react'
import { Modal, toast } from './ui'
import { casserPublication, demanderSuppressionPublication, annulerSuppressionPublication, basculerVisibilitePublication } from '../services/api'

// Boutons de l'auteur sur une publication déjà faite :
// « Casser » = plus jamais visible par les visiteurs (reste dans son profil) ;
// la vraie suppression doit être approuvée par l'administrateur.
export default function ActionsPublication({ type, item, petit = true }) {
  const [fenetre, setFenetre] = useState(null) // casser | supprimer
  const [raison, setRaison] = useState('')
  const [charge, setCharge] = useState(false)
  const dejaPubliee = item.publieLe || ['publiee', 'pause', 'cloturee', 'expiree', 'validee', 'cassee', 'terminee'].includes(item.statut)
  if (!dejaPubliee) return null
  const cls = petit ? 'btn-ghost !px-3 !py-1.5 text-xs' : 'btn-ghost !px-3 !py-2 text-sm'
  async function faire(fn, msg) {
    setCharge(true)
    try { await fn(); toast(msg); setFenetre(null) } catch (e) { toast(e.message, 'err') }
    setCharge(false)
  }
  return (
    <>
      {item.statut !== 'cassee' && (item.masqueParAuteur
        ? <button onClick={() => faire(() => basculerVisibilitePublication(type, item.id), 'Publication de nouveau visible par tout le monde')} className={`${cls} text-brand-700`}><Eye className="h-3.5 w-3.5" /> Rendre publique</button>
        : <button onClick={() => faire(() => basculerVisibilitePublication(type, item.id), 'Visible par toi seulement : cachée au public')} className={cls}><Lock className="h-3.5 w-3.5" /> Visible par moi seulement</button>)}
      {item.masqueParAuteur && <span className="chip bg-amber-100 text-amber-800"><Lock className="h-3 w-3" /> Cachée au public</span>}
      {item.statut !== 'cassee' && <button onClick={() => setFenetre('casser')} className={cls}><EyeOff className="h-3.5 w-3.5" /> Casser la publication</button>}
      {item.suppressionDemandee
        ? <button onClick={() => faire(() => annulerSuppressionPublication(type, item.id), 'Demande de suppression annulée')} className={`${cls} text-amber-800`}><Clock className="h-3.5 w-3.5" /> Suppression demandée · annuler</button>
        : <button onClick={() => setFenetre('supprimer')} className={`${cls} text-rouge-700`}><Trash2 className="h-3.5 w-3.5" /> Demander la suppression</button>}
      {fenetre === 'casser' && (
        <Modal titre="Casser cette publication ?" onClose={() => setFenetre(null)}>
          <p className="text-slate-600">Elle ne sera <b>plus jamais visible</b> par les visiteurs du site. Tu la verras encore dans ton profil. Cette action ne peut pas être annulée.</p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button onClick={() => setFenetre(null)} className="btn-ghost">Annuler</button>
            <button disabled={charge} onClick={() => faire(() => casserPublication(type, item.id), 'Publication cassée : elle n’est plus visible')} className="btn-cta">{charge && <Loader2 className="h-4 w-4 animate-spin" />} Casser</button>
          </div>
        </Modal>
      )}
      {fenetre === 'supprimer' && (
        <Modal titre="Demander la suppression" onClose={() => setFenetre(null)}>
          <p className="text-slate-600">Une publication déjà faite ne peut être supprimée qu’avec l’accord de MokeeWork. Explique pourquoi (facultatif).</p>
          <textarea rows={3} className="field mt-3" value={raison} onChange={(e) => setRaison(e.target.value)} placeholder="Ex. le poste est pourvu, erreur dans l’annonce…" />
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button onClick={() => setFenetre(null)} className="btn-ghost">Annuler</button>
            <button disabled={charge} onClick={() => faire(() => demanderSuppressionPublication(type, item.id, raison), 'Demande envoyée à MokeeWork')} className="btn-cta">{charge && <Loader2 className="h-4 w-4 animate-spin" />} Envoyer</button>
          </div>
        </Modal>
      )}
    </>
  )
}
