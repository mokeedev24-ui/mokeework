import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Heart, MessageCircle, Send, Trash2, Loader2, Share2 } from 'lucide-react'
import { useDB, useMoi } from '../services/db'
import { basculerJaime, commenter, supprimerCommentaire, estAdmin } from '../services/api'
import { BlocPartage } from './Partage'
import { WhatsAppIcon } from './Icons'
import { toast, dateHeure } from './ui'
import { lienPartage } from '../pages/LienPartage'
import { waLink } from '../lib/utils'
import { etatVerification } from '../lib/verification'
import { SITE } from '../config'

// « J'aime » + commentaires d'une publication (visibles par tous, partagés via la base de données)
export function Reactions({ type, pubId, auteurId }) {
  const db = useDB()
  const moi = useMoi()
  const [texte, setTexte] = useState('')
  const [tout, setTout] = useState(false)
  const [envoi, setEnvoi] = useState(false)
  const jaimes = (db.jaimes || []).filter((j) => j.type === type && String(j.pubId) === String(pubId))
  const coms = (db.commentaires || []).filter((c) => c.type === type && String(c.pubId) === String(pubId)).sort((a, b) => b.at - a.at)
  const aime = moi && jaimes.some((j) => j.userId === moi.id)
  async function aimer() {
    if (!moi) return toast('Connecte-toi pour aimer cette publication.')
    try { await basculerJaime(type, pubId) } catch (e) { toast(e.message, 'err') }
  }
  async function envoyer(e) {
    e.preventDefault()
    setEnvoi(true)
    try { await commenter(type, pubId, texte, auteurId); setTexte('') } catch (x) { toast(x.message, 'err') }
    setEnvoi(false)
  }
  const visibles = tout ? coms : coms.slice(0, 3)
  return (
    <div className="card p-4">
      <div className="flex items-center gap-4">
        <button onClick={aimer} className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold ring-1 transition ${aime ? 'bg-rouge-50 text-rouge-700 ring-rouge/30' : 'bg-white text-slate-700 ring-slate-200 hover:bg-slate-50'}`} aria-pressed={Boolean(aime)}>
          <Heart className={`h-5 w-5 ${aime ? 'fill-current' : ''}`} /> {jaimes.length} J’aime
        </button>
        <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-600"><MessageCircle className="h-5 w-5" /> {coms.length} commentaire{coms.length > 1 ? 's' : ''}</span>
      </div>
      {visibles.length > 0 && (
        <ul className="mt-3 space-y-2">
          {visibles.map((c) => (
            <li key={c.id} className="rounded-xl bg-slate-50 px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-bold">{c.nom}{c.userId === auteurId && <span className="ml-1 text-xs font-semibold text-brand-700">· auteur</span>}</p>
                <span className="text-[11px] text-slate-400">{dateHeure(c.at)}</span>
              </div>
              <p className="whitespace-pre-line break-words text-[15px] text-slate-700">{c.texte}</p>
              {moi && (c.userId === moi.id || estAdmin(moi)) && <button onClick={() => supprimerCommentaire(c.id)} className="mt-1 inline-flex items-center gap-1 text-xs text-slate-500"><Trash2 className="h-3.5 w-3.5" /> Supprimer</button>}
            </li>
          ))}
        </ul>
      )}
      {coms.length > 3 && <button onClick={() => setTout(!tout)} className="mt-2 text-sm font-bold text-cta">{tout ? 'Voir moins' : `Voir les ${coms.length} commentaires`}</button>}
      {moi ? (
        <form onSubmit={envoyer} className="mt-3 flex items-end gap-2">
          <textarea rows={1} value={texte} onChange={(e) => setTexte(e.target.value)} maxLength={1000} placeholder="Écris un commentaire…" className="field min-h-[44px] flex-1 resize-none" />
          <button disabled={envoi || texte.trim().length < 2} className="btn-cta !px-3 !py-3" aria-label="Envoyer">{envoi ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}</button>
        </form>
      ) : <p className="mt-3 text-sm text-slate-500"><Link to="/bienvenue" className="font-bold text-cta">Connecte-toi</Link> pour commenter.</p>}
    </div>
  )
}

// Collé sous la publication de l'auteur : partager (WhatsApp, Facebook, TikTok…) et contacter MokeeWork
export function PartageAuteur({ type, pubId, message }) {
  const [wa, setWa] = useState('')
  useEffect(() => { etatVerification().then((r) => setWa(r.whatsapp || '')).catch(() => {}) }, [])
  return (
    <div className="card space-y-3 p-4">
      <p className="flex items-center gap-2 font-extrabold"><Share2 className="h-5 w-5 text-cta" /> Partage ta publication</p>
      <BlocPartage compact lien={lienPartage(type, pubId)} message={message} />
      <a href={wa ? waLink(wa, 'Bonjour MokeeWork, j’ai une question sur ma publication.') : `mailto:${SITE.email}`} target="_blank" rel="noreferrer" className="btn-ghost w-full text-sm">
        <WhatsAppIcon className="h-4 w-4" /> Contacter l’administrateur
      </a>
    </div>
  )
}
