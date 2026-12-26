import { useEffect, useState } from 'react'
import { Loader2, RefreshCw, Check } from 'lucide-react'
import { Vide, dateHeure, toast } from '../components/ui'
import { WhatsAppIcon } from '../components/Icons'
import { contactsServeur, SYNC_ACTIF } from '../services/sync'
import { waLink, waIntent, estAndroid, telLink } from '../lib/utils'

const TYPES = { artisan: 'Artisan', produit: 'Entreprise (produit/service)', offre: 'Entreprise (offre)', formation: 'Centre de formation' }

// Demandes des clients reçues par la Direction : le message au professionnel est déjà parti dans ses Messages
export default function AdminContacts() {
  const [liste, setListe] = useState(null)
  const charger = (traite) => contactsServeur(traite).then((r) => setListe(r.contacts || [])).catch((e) => { toast(e.message, 'err'); setListe([]) })
  useEffect(() => { if (SYNC_ACTIF) charger(); else setListe([]) }, [])
  if (!SYNC_ACTIF) return <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Les contacts clients sont visibles sur mokeework.com.</p>
  if (!liste) return <p className="text-sm text-slate-600"><Loader2 className="mr-2 inline h-4 w-4 animate-spin" />Chargement…</p>
  return (
    <div className="space-y-3">
      <div className="card flex items-center justify-between gap-3 p-4">
        <div>
          <p className="font-extrabold">Contacts clients</p>
          <p className="text-sm text-slate-600">Chaque demande est déjà envoyée automatiquement dans les Messages du professionnel (avec notification et e-mail). Le bouton WhatsApp le prévient aussi sur son téléphone.</p>
        </div>
        <button onClick={() => charger()} className="btn-ghost !px-3 !py-2 text-sm"><RefreshCw className="h-4 w-4" /></button>
      </div>
      {!liste.length && <Vide titre="Aucune demande pour l’instant" texte="Les demandes des clients (bouton « Contacter ») arrivent ici." />}
      {liste.map((c) => {
        const tel = String(c.pro_tel || '').replace(/\D/g, '')
        const num = tel.startsWith('243') ? tel : tel.replace(/^0/, '243')
        return (
          <div key={c.n} className={`card space-y-2 p-4 ${Number(c.traite) ? 'opacity-60' : ''}`}>
            <p className="text-xs font-bold uppercase text-slate-500">{TYPES[c.type] || c.type} · {dateHeure(c.at * 1000)}</p>
            <p className="font-extrabold">{c.pro_nom} <span className="font-normal text-slate-600">· « {c.titre} »</span></p>
            <div className="rounded-xl bg-slate-50 p-3 text-sm">
              <p><b>Client :</b> {c.nom} · <a href={telLink(c.tel)} className="font-bold text-cta">{c.tel}</a></p>
              {c.commune && <p><b>Commune :</b> {c.commune}</p>}
              <p><b>Besoin :</b> {c.besoin}</p>
              {c.date_souhaitee && <p><b>Date :</b> {c.date_souhaitee}</p>}
            </div>
            <details className="text-sm"><summary className="cursor-pointer font-bold text-slate-700">Message envoyé au professionnel</summary><p className="mt-2 whitespace-pre-line text-slate-700">{c.message_pro}</p></details>
            <div className="flex flex-wrap gap-2">
              {num.length >= 11 && (estAndroid()
                ? <><a href={waIntent(c.message_pro, false, num)} className="btn-wa !px-3 !py-2 text-sm"><WhatsAppIcon className="h-4 w-4" /> WhatsApp</a><a href={waIntent(c.message_pro, true, num)} className="btn !px-3 !py-2 text-sm text-white" style={{ background: '#128C7E' }}><WhatsAppIcon className="h-4 w-4" /> WA Business</a></>
                : <a href={waLink(num, c.message_pro)} target="_blank" rel="noopener noreferrer" className="btn-wa !px-3 !py-2 text-sm"><WhatsAppIcon className="h-4 w-4" /> Envoyer sur WhatsApp</a>)}
              {!Number(c.traite) && <button onClick={() => charger(c.n)} className="btn-ghost !px-3 !py-2 text-sm"><Check className="h-4 w-4" /> Marquer traité</button>}
            </div>
          </div>
        )
      })}
    </div>
  )
}
