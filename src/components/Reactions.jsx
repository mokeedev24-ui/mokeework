import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Heart, MessageCircle, Send, Trash2, Loader2, Share2 } from 'lucide-react'
import { useDB, useMoi } from '../services/db'
import { basculerJaime, commenter, supprimerCommentaire, estAdmin } from '../services/api'
import { BlocPartage } from './Partage'
import { toast, dateHeure, Modal } from './ui'
import { lienPartage } from '../pages/LienPartage'

// « J'aime » + commentaires d'une publication (visibles par tous, partagés via la base de données)
export function Reactions({ type, pubId, auteurId, message, lienId }) {
  const db = useDB()
  const moi = useMoi()
  const [texte, setTexte] = useState('')
  const [tout, setTout] = useState(false)
  const [envoi, setEnvoi] = useState(false)
  const [partage, setPartage] = useState(false)
  const champ = useRef(null)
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
      <div className="grid grid-cols-3 gap-2 border-y border-slate-100 py-1">
        <button onClick={aimer} aria-pressed={Boolean(aime)} className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-bold hover:bg-slate-50 ${aime ? 'text-rouge-700' : 'text-slate-700'}`}>
          <Heart className={`h-5 w-5 ${aime ? 'fill-current' : ''}`} /> J’aime{jaimes.length > 0 && ` (${jaimes.length})`}
        </button>
        <button onClick={() => (moi ? champ.current?.focus() : toast('Connecte-toi pour commenter.'))} className="flex items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-bold text-slate-700 hover:bg-slate-50">
          <MessageCircle className="h-5 w-5" /> Commenter{coms.length > 0 && ` (${coms.length})`}
        </button>
        <button onClick={() => setPartage(true)} className="flex items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-bold text-slate-700 hover:bg-slate-50">
          <Share2 className="h-5 w-5" /> Partager
        </button>
      </div>
      {partage && (
        <Modal titre="Partager" onClose={() => setPartage(false)}>
          <BlocPartage compact lien={lienPartage(type, lienId || pubId)} message={message} />
        </Modal>
      )}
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
          <textarea ref={champ} rows={1} value={texte} onChange={(e) => setTexte(e.target.value)} maxLength={1000} placeholder="Écris un commentaire…" className="field min-h-[44px] flex-1 resize-none" />
          <button disabled={envoi || texte.trim().length < 2} className="btn-cta !px-3 !py-3" aria-label="Envoyer">{envoi ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}</button>
        </form>
      ) : <p className="mt-3 text-sm text-slate-500"><Link to="/bienvenue" className="font-bold text-cta">Connecte-toi</Link> pour commenter.</p>}
    </div>
  )
}

// Version compacte pour les cartes (accueil, listes) : aimer, commenter et partager sans ouvrir la publication
export function ReactionsCarte({ type, pubId, auteurId, message, lienId }) {
  const db = useDB()
  const moi = useMoi()
  const [com, setCom] = useState(false)
  const [partage, setPartage] = useState(false)
  const jaimes = (db.jaimes || []).filter((j) => j.type === type && String(j.pubId) === String(pubId))
  const nbComs = (db.commentaires || []).filter((c) => c.type === type && String(c.pubId) === String(pubId)).length
  const aime = moi && jaimes.some((j) => j.userId === moi.id)
  const stop = (f) => (e) => { e.preventDefault(); e.stopPropagation(); f() }
  const aimer = async () => {
    if (!moi) return toast('Connecte-toi pour aimer cette publication.')
    try { await basculerJaime(type, pubId) } catch (e) { toast(e.message, 'err') }
  }
  const btn = 'flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-bold hover:bg-slate-50'
  return (
    <>
      <div className="mt-3 grid grid-cols-3 gap-1 border-t border-slate-100 pt-2">
        <button onClick={stop(aimer)} aria-pressed={Boolean(aime)} className={`${btn} ${aime ? 'text-rouge-700' : 'text-slate-600'}`}><Heart className={`h-4 w-4 ${aime ? 'fill-current' : ''}`} /> J’aime{jaimes.length > 0 && ` ${jaimes.length}`}</button>
        <button onClick={stop(() => setCom(true))} className={`${btn} text-slate-600`}><MessageCircle className="h-4 w-4" /> Commenter{nbComs > 0 && ` ${nbComs}`}</button>
        <button onClick={stop(() => setPartage(true))} className={`${btn} text-slate-600`}><Share2 className="h-4 w-4" /> Partager</button>
      </div>
      {com && <Modal titre="Commentaires" onClose={() => setCom(false)}><Reactions type={type} pubId={pubId} auteurId={auteurId} message={message} lienId={lienId} /></Modal>}
      {partage && <Modal titre="Partager" onClose={() => setPartage(false)}><BlocPartage compact lien={lienPartage(type, lienId || pubId)} message={message} /></Modal>}
    </>
  )
}
