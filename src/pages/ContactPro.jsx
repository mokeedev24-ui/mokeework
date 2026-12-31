// Page seule (sans menu) : le client remplit le formulaire, voit le message préparé pour la Direction MokeeWork, puis « Contact réussi »
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { CheckCircle2, Loader2, Send, ShieldCheck } from 'lucide-react'
import { useDB, useMoi } from '../services/db'
import { trouverArtisan, trouverProduit, trouverFormation, trouverEmploi } from '../services/selectors'
import { contacterDirection } from '../services/sync'
import { pixelEvenement } from '../lib/pixel'
import { estExemple, MESSAGES_INDISPONIBLE } from '../lib/exemple'
import Logo from '../components/Logo'
import { toast } from '../components/ui'

const QUI = { artisan: 'l’artisan', produit: 'l’entreprise', offre: 'l’entreprise', formation: 'le centre de formation' }
const GENRE_EX = { artisan: 'artisan', produit: 'produit', offre: 'offre', formation: 'formation' }

function publication(db, type, id) {
  if (type === 'artisan') { const a = trouverArtisan(db, id); return a && { titre: a.metier, nom: a.nom, x: a } }
  if (type === 'produit') { const p = trouverProduit(db, id); return p && { titre: p.titre, nom: p.entrepriseNom, x: p } }
  if (type === 'formation') { const f = trouverFormation(db, id); return f && { titre: f.titre, nom: f.organisme, x: f } }
  if (type === 'offre') { const e = trouverEmploi(db, id); return e && { titre: e.titre, nom: e.entreprise, x: e } }
  return null
}

export default function ContactPro() {
  const { type, id } = useParams()
  const db = useDB()
  const moi = useMoi()
  const pub = publication(db, type, id)
  const [etape, setEtape] = useState(1)
  const [f, setF] = useState({ nom: moi?.nom || '', telephone: moi?.telephone || '', commune: moi?.quartier || '', besoin: '', date: '' })
  const [envoi, setEnvoi] = useState(false)
  const [attente, setAttente] = useState(true)
  useEffect(() => { const t = setTimeout(() => setAttente(false), 9000); return () => clearTimeout(t) }, [])
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  const qui = QUI[type] || 'le professionnel'
  const message = `Bonjour la Direction MokeeWork,\n\nJe suis ${f.nom}. J’ai vu ${pub ? `« ${pub.titre} » (${pub.nom})` : 'une publication'} sur MokeeWork et je souhaite être mis(e) en contact avec ${qui}.\n\nMon besoin : ${f.besoin}${f.commune ? `\nCommune / quartier : ${f.commune}` : ''}${f.date ? `\nDate souhaitée : ${f.date}` : ''}\nMon numéro : ${f.telephone}\n\nMerci.`

  function suivant(e) {
    e.preventDefault()
    if (f.nom.trim().length < 2 || f.telephone.replace(/\D/g, '').length < 9 || f.besoin.trim().length < 5) return toast('Remplis ton nom, ton numéro et ton besoin.', 'err')
    setEtape(2)
  }
  async function contacter() {
    setEnvoi(true)
    try { await contacterDirection({ type, id, ...f, message }); pixelEvenement('Contact', { content_category: type }); setEtape(3) } catch (x) { toast(x.message, 'err') }
    setEnvoi(false)
  }

  let corps
  if (!pub && attente) {
    corps = <div className="py-20 text-center text-slate-600"><Loader2 className="mx-auto h-8 w-8 animate-spin" /><p className="mt-2">Chargement…</p></div>
  } else if (!pub || estExemple(pub.x)) {
    corps = <div className="py-16 text-center"><p className="text-lg font-extrabold">{pub ? MESSAGES_INDISPONIBLE[GENRE_EX[type]] : 'Publication indisponible'}</p></div>
  } else if (etape === 1) {
    corps = (
      <form onSubmit={suivant} className="space-y-3">
        <h1 className="text-2xl font-extrabold tracking-tight">Contacter {qui}</h1>
        <p className="text-sm text-slate-600">« {pub.titre} » · {pub.nom}</p>
        <label className="block text-sm font-bold">Ton nom<input className="field mt-1" value={f.nom} onChange={set('nom')} required /></label>
        <label className="block text-sm font-bold">Ton numéro (WhatsApp ou appel)<input className="field mt-1" inputMode="tel" value={f.telephone} onChange={set('telephone')} placeholder="081 234 5678" required /></label>
        <label className="block text-sm font-bold">Ta commune ou ton quartier<input className="field mt-1" value={f.commune} onChange={set('commune')} placeholder="Ex. Ngaliema, Gombe…" /></label>
        <label className="block text-sm font-bold">Ton besoin<textarea className="field mt-1 min-h-[110px]" value={f.besoin} onChange={set('besoin')} placeholder="Explique ce que tu veux : travail, produit, quantité, détails…" required /></label>
        <label className="block text-sm font-bold">Date souhaitée<input className="field mt-1" value={f.date} onChange={set('date')} placeholder="Ex. samedi prochain, dès que possible…" /></label>
        <button className="btn-cta w-full !py-3.5 text-base">Terminer</button>
        <p className="flex items-center justify-center gap-1.5 text-xs text-slate-500"><ShieldCheck className="h-4 w-4" /> Tes coordonnées vont uniquement à la Direction MokeeWork.</p>
      </form>
    )
  } else if (etape === 2) {
    corps = (
      <div className="space-y-4">
        <h1 className="text-2xl font-extrabold tracking-tight">Ton message à la Direction</h1>
        <p className="text-sm text-slate-600">La Direction MokeeWork transmet ta demande à {qui} et te met en contact.</p>
        <p className="whitespace-pre-line rounded-2xl bg-slate-50 p-4 text-[15px] text-slate-800 ring-1 ring-slate-200">{message}</p>
        <button onClick={contacter} disabled={envoi} className="btn-cta w-full !py-3.5 text-base">{envoi ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />} Contacter</button>
        <button onClick={() => setEtape(1)} className="w-full text-sm font-semibold text-slate-600">Modifier</button>
      </div>
    )
  } else {
    corps = (
      <div className="flex min-h-[60vh] flex-col items-center justify-center rounded-3xl bg-emerald-500 p-8 text-center text-white">
        <CheckCircle2 className="h-20 w-20" />
        <p className="mt-4 text-3xl font-extrabold">Contact réussi</p>
        <p className="mt-2 text-white/90">La Direction MokeeWork a bien reçu ta demande. {qui.charAt(0).toUpperCase() + qui.slice(1)} va te contacter très vite.</p>
      </div>
    )
  }
  return (
    <div className="min-h-screen bg-white">
      <div className="bg-night px-4 py-3"><Logo /></div>
      <div className="mx-auto max-w-lg p-4">{corps}</div>
    </div>
  )
}
