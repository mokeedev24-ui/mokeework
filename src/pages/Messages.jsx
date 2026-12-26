import { useEffect, useRef, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, Send, ImagePlus, Check, CheckCheck, Loader2, X } from 'lucide-react'
import { WhatsAppIcon } from '../components/Icons'
import Img from '../components/Img'
import { Vide, heure, toast, Avatar } from '../components/ui'
import NotFound from './NotFound'
import { useDB, useMoi } from '../services/db'
import { trouverArtisan } from '../services/selectors'
import { envoyerMessage, marquerVu } from '../services/api'
import { compresserImage } from '../lib/image'
import { waLink } from '../lib/utils'

function infosAutre(db, c, moi) {
  const jeSuisClient = c.clientId === moi.id
  const client = db.users.find((u) => u.id === c.clientId)
  if (c.genre === 'direction' && !jeSuisClient) return { nom: 'Direction MokeeWork', sous: 'Clients envoyés par MokeeWork' }
  if (!jeSuisClient) return { nom: c.clientNom, sous: c.sujet ? `Client · ${c.sujet}` : 'Client', tel: client?.telephone, photoData: client?.photo }
  if (c.genre && c.genre !== 'artisan') {
    const pro = db.users.find((u) => u.id === c.artisanUserId)
    return { nom: c.artisanNom, sous: c.sujet || (c.genre === 'formation' ? 'Centre de formation' : 'Entreprise'), tel: c.telephone || pro?.telephone, lien: c.lien }
  }
  const a = trouverArtisan(db, c.artisanId)
  return { nom: c.artisanNom, sous: a?.metier, tel: a?.telephone, photoId: a?.photo, photoData: a?.photoData, lien: `/artisan/${c.artisanId}` }
}

// Messages prêts à envoyer (un toucher) : pour le client, et pour le professionnel qui répond
function suggestions(db, c, moi) {
  const jeSuisClient = c.clientId === moi.id
  const prenomPro = String(c.artisanNom || '').split(' ')[0]
  const prenomClient = String(c.clientNom || '').split(' ')[0]
  const genre = c.genre || 'artisan'
  if (jeSuisClient) {
    if (genre === 'entreprise') return [
      `Bonjour ${c.artisanNom}, je vous ai vu sur MokeeWork${c.sujet ? ` pour « ${c.sujet} »` : ''}. Est-ce toujours disponible ?`,
      'Bonjour, pouvez-vous m’envoyer votre devis et vos conditions (prix, quantité, livraison) ?',
      'Livrez-vous dans ma commune ? Quel est le délai ?',
      'Merci, je suis intéressé(e). Comment passer commande ?',
    ]
    if (genre === 'formation') return [
      `Bonjour, je vous ai vu sur MokeeWork. J’aimerais des informations sur la formation${c.sujet ? ` « ${c.sujet} »` : ''}.`,
      'Quelles sont les dates, les horaires et le lieu de la formation ?',
      'Quel est le prix et comment s’inscrire ?',
      'Y a-t-il un certificat à la fin de la formation ?',
    ]
    const a = trouverArtisan(db, c.artisanId)
    const metier = String(a?.metier || 'vos services').toLowerCase()
    return [
      `Bonjour ${prenomPro}, je vous ai vu sur MokeeWork. Vous proposez des services de ${metier} : j’ai besoin de vos services.`,
      'Bonjour, pouvez-vous me faire un devis ? Je vous explique mon besoin.',
      'Êtes-vous disponible cette semaine ? Je suis dans la commune de…',
      'Pouvez-vous m’envoyer des photos de vos réalisations ?',
    ]
  }
  if (genre === 'direction') return [
    'Merci MokeeWork, je suis disponible : je contacte le client tout de suite.',
    'Merci, je ne suis pas disponible pour ce travail pour le moment.',
    'Bien reçu. Je m’engage à verser les 5 % en cas de marché conclu.',
  ]
  return [
    `Bonjour ${prenomClient}, merci pour votre message ! Je regarde votre demande et je reviens vers vous.`,
    'Pouvez-vous me donner plus de détails (quantité, commune, date souhaitée) pour préparer le devis ?',
    'Je vous envoie mon devis ici dans quelques minutes.',
    'On peut continuer sur WhatsApp si vous préférez.',
  ]
}

// ================= Liste des conversations =================
export function MessagesListe() {
  const db = useDB()
  const moi = useMoi()
  const convs = db.conversations.filter((c) => c.clientId === moi.id || c.artisanUserId === moi.id || (moi.admin && c.clientId === 'mokeework')).sort((a, b) => b.updatedAt - a.updatedAt)
  return (
    <section className="min-h-[60vh] bg-slate-50 pb-16">
      <div className="bg-night py-8 text-white"><div className="container-x max-w-2xl"><h1 className="text-3xl font-extrabold tracking-tight">Messages</h1><p className="text-slate-300">Discute avec les artisans sans quitter MokeeWork.</p></div></div>
      <div className="container-x mt-6 max-w-2xl">
        {!convs.length ? (
          <Vide titre="Aucune conversation" texte="Ouvre le profil d'un artisan et touche « Discuter ici »." action={{ to: '/artisans', label: 'Trouver un artisan' }} />
        ) : (
          <ul className="card divide-y divide-slate-100 overflow-hidden">
            {convs.map((c) => {
              const o = infosAutre(db, c, moi)
              const msgs = db.messages.filter((m) => m.convId === c.id)
              const dernier = msgs[msgs.length - 1]
              const nonLus = msgs.filter((m) => m.from !== moi.id && !m.vu).length
              return (
                <li key={c.id}>
                  <Link to={`/messages/${c.id}`} className="flex items-center gap-3 p-4 hover:bg-slate-50">
                    {o.photoId || o.photoData ? <Img id={o.photoId} src={o.photoData} alt="" w={100} fallbackText={o.nom} className="h-12 w-12 shrink-0 rounded-full" /> : <Avatar nom={o.nom} className="h-12 w-12" />}
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2"><b className="truncate">{o.nom}</b>{dernier && <span className="shrink-0 text-xs text-slate-400">{heure(dernier.at)}</span>}</span>
                      <span className={`block truncate text-sm ${nonLus ? 'font-bold text-night' : 'text-slate-600'}`}>{dernier ? (dernier.from === moi.id ? 'Toi : ' : '') + (dernier.texte || '📷 Photo') : 'Nouvelle conversation'}</span>
                    </span>
                    {nonLus > 0 && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-rouge px-1.5 text-xs font-bold text-white">{nonLus}</span>}
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}

// ================= Une conversation =================
export function Conversation() {
  const { id } = useParams()
  const db = useDB()
  const moi = useMoi()
  const [texte, setTexte] = useState('')
  const [photo, setPhoto] = useState(null)
  const [envoi, setEnvoi] = useState(false)
  const bas = useRef(null)
  const c = db.conversations.find((x) => x.id === id)
  const msgs = c ? db.messages.filter((m) => m.convId === id) : []

  useEffect(() => { if (c) marquerVu(id) }, [id, msgs.length]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { bas.current?.scrollIntoView({ block: 'end' }) }, [msgs.length])

  if (!c || (c.clientId !== moi.id && c.artisanUserId !== moi.id && !(moi.admin && c.clientId === 'mokeework'))) return <NotFound />
  const o = infosAutre(db, c, moi)

  async function envoyer(e) {
    e.preventDefault()
    if (!texte.trim() && !photo) return
    setEnvoi(true)
    try { await envoyerMessage(id, { texte, photo }); setTexte(''); setPhoto(null) } catch (x) { toast(x.message, 'err') }
    setEnvoi(false)
  }

  // regroupement par jour
  let jourPrec = ''
  return (
    <section className="flex h-[calc(100dvh-3.5rem)] flex-col bg-slate-100">
      <div className="flex items-center gap-3 bg-night px-3 py-2.5 text-white">
        <Link to="/messages" className="grid h-10 w-10 place-items-center rounded-xl hover:bg-white/10" aria-label="Retour"><ArrowLeft className="h-5 w-5" /></Link>
        {o.photoId || o.photoData ? <Img id={o.photoId} src={o.photoData} alt="" w={100} fallbackText={o.nom} className="h-10 w-10 rounded-full" /> : <Avatar nom={o.nom} />}
        <div className="min-w-0 flex-1">
          {o.lien ? <Link to={o.lien} className="block truncate font-bold">{o.nom}</Link> : <p className="truncate font-bold">{o.nom}</p>}
          <p className="text-xs text-slate-300">{o.sous}</p>
        </div>
        {o.tel && c.clientId !== moi.id && c.genre !== 'direction' && (
          <a href={waLink(o.tel, `Bonjour ${o.nom.split(' ')[0]}, je continue notre discussion MokeeWork ici.`)} target="_blank" rel="noopener noreferrer" className="btn-wa !px-3 !py-2 text-xs sm:text-sm">
            <WhatsAppIcon className="h-4 w-4" /> <span>Continuer sur WhatsApp</span>
          </a>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4">
        <div className="mx-auto max-w-2xl space-y-1.5">
          <p className="mx-auto mb-3 max-w-xs rounded-xl bg-amber-50 p-2 text-center text-xs text-amber-900">Pour ta sécurité, ne paie jamais d'avance tout le travail. <Link to="/securite" className="font-bold underline">Conseils</Link></p>
          {msgs.map((m) => {
            const mien = m.from === moi.id
            const jour = new Date(m.at).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
            const sep = jour !== jourPrec ? (jourPrec = jour) : null
            return (
              <div key={m.id}>
                {sep && <p className="my-3 text-center text-xs font-semibold text-slate-600">{sep}</p>}
                <div className={`flex ${mien ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[80%] rounded-2xl px-3 py-2 shadow-sm ${mien ? 'rounded-br-md bg-night text-white' : 'rounded-bl-md bg-white text-night'}`}>
                    {m.photo && <img src={m.photo} alt="Photo envoyée" className="mb-1 max-h-64 rounded-xl object-cover" />}
                    {m.auto && <p className={`mb-0.5 text-[11px] font-bold ${mien ? 'text-slate-300' : 'text-cta'}`}>Réponse automatique</p>}
                    {m.texte && <p className="whitespace-pre-wrap break-words text-[15px]">{m.texte}</p>}
                    <p className={`mt-0.5 flex items-center justify-end gap-1 text-[11px] ${mien ? 'text-slate-300' : 'text-slate-400'}`}>
                      {heure(m.at)}
                      {mien && (m.vu ? <CheckCheck className="h-3.5 w-3.5 text-brand" aria-label="Vu" /> : <Check className="h-3.5 w-3.5" aria-label="Envoyé" />)}
                    </p>
                  </div>
                </div>
              </div>
            )
          })}
          {!msgs.length && <p className="py-10 text-center text-sm text-slate-600">Écris ton premier message à {o.nom.split(' ')[0]}.</p>}
          <div ref={bas} />
        </div>
      </div>

      <form onSubmit={envoyer} className="border-t border-slate-200 bg-white p-2" style={{ paddingBottom: 'max(.5rem, env(safe-area-inset-bottom))' }}>
        {!texte && !photo && (msgs.length < 6 || !msgs.some((m) => m.from === moi.id)) && (
          <div className="mx-auto mb-2 flex max-w-2xl gap-2 overflow-x-auto pb-1">
            {suggestions(db, c, moi).map((s) => (
              <button key={s} type="button" disabled={envoi} onClick={async () => { setEnvoi(true); try { await envoyerMessage(id, { texte: s }) } catch (x) { toast(x.message, 'err') } setEnvoi(false) }}
                className="max-w-[17rem] shrink-0 rounded-2xl bg-brand-50 px-3 py-2 text-left text-xs font-semibold text-night ring-1 ring-brand/20 hover:bg-brand-100">{s}</button>
            ))}
          </div>
        )}
        {photo && (
          <div className="mx-auto mb-2 flex max-w-2xl items-center gap-2">
            <img src={photo} alt="" className="h-14 w-14 rounded-lg object-cover" />
            <button type="button" onClick={() => setPhoto(null)} className="grid h-8 w-8 place-items-center rounded-full bg-slate-100" aria-label="Retirer la photo"><X className="h-4 w-4" /></button>
          </div>
        )}
        <div className="mx-auto flex max-w-2xl items-end gap-2">
          <label className="grid h-12 w-12 shrink-0 cursor-pointer place-items-center rounded-xl text-night hover:bg-slate-100" aria-label="Envoyer une photo">
            <ImagePlus className="h-6 w-6" />
            <input type="file" accept="image/*" className="sr-only" onChange={async (e) => { try { setPhoto(await compresserImage(e.target.files?.[0], 1000)) } catch (x) { toast(x.message, 'err') } e.target.value = '' }} />
          </label>
          <textarea value={texte} onChange={(e) => setTexte(e.target.value)} rows={1} placeholder="Écris ton message…"
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && window.matchMedia('(min-width: 768px)').matches) envoyer(e) }}
            className="field max-h-32 min-h-12 flex-1 resize-none !py-3" />
          <button disabled={envoi || (!texte.trim() && !photo)} className="btn-cta h-12 w-12 shrink-0 !p-0" aria-label="Envoyer">
            {envoi ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
          </button>
        </div>
      </form>
    </section>
  )
}
