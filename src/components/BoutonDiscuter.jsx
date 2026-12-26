import { useNavigate } from 'react-router-dom'
import { MessageCircle } from 'lucide-react'
import { useMoi } from '../services/db'
import { ouvrirConversationPro } from '../services/api'
import { toast } from './ui'

// « Discuter dans le chat » avec une entreprise ou un centre de formation (messages proposés + réponse automatique)
export default function BoutonDiscuter({ genre, cibleId, proUserId, proNom, sujet, lien, telephone, className = 'btn-ghost w-full' }) {
  const moi = useMoi()
  const nav = useNavigate()
  if (!proUserId || moi?.id === proUserId) return null
  async function ouvrir() {
    if (!moi) return nav(`/bienvenue?suite=${encodeURIComponent(lien || '/')}`)
    try { const id = await ouvrirConversationPro({ genre, cibleId, proUserId, proNom, sujet, lien, telephone }); nav(`/messages/${id}`) } catch (e) { toast(e.message, 'err') }
  }
  return <button type="button" onClick={ouvrir} className={className}><MessageCircle className="h-5 w-5" /> Discuter dans le chat</button>
}
