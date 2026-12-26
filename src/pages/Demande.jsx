import { useState } from 'react'
import { useSearchParams, useNavigate, useParams, Link } from 'react-router-dom'
import { Loader2, Camera, ArrowLeft, Check, Star, X, Phone, MessageCircle, Clock } from 'lucide-react'
import Img from '../components/Img'
import { Field, ErrorBox, SuccessBox } from '../components/FormBits'
import { WhatsAppIcon } from '../components/Icons'
import { Badge, toast, dateHeure, Modal, Avatar } from '../components/ui'
import NotFound from './NotFound'
import { useDB, useMoi } from '../services/db'
import { trouverArtisan, STATUTS_DEMANDE } from '../services/selectors'
import { estExemple, MESSAGES_INDISPONIBLE } from '../lib/exemple'
import { creerDemande, changerStatutDemande, laisserAvis, ouvrirConversation, afficherTel } from '../services/api'
import { compresserImage } from '../lib/image'
import { useMonnaie } from '../lib/monnaie'
import { formatCDF, waLink, telLink } from '../lib/utils'
import { QUARTIERS } from '../data/referentiels'

// ================= Nouvelle demande : Quoi ? Où ? Quand ? Budget ? Photo =================
export function NouvelleDemande() {
  const [params] = useSearchParams()
  const db = useDB()
  const moi = useMoi()
  const nav = useNavigate()
  const a = trouverArtisan(db, params.get('artisan'))
  const [photo, setPhoto] = useState(null)
  const [erreur, setErreur] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const { fmt } = useMonnaie()
  if (!a || a.banni) return <NotFound />
  if (estExemple(a)) return (
    <section className="bg-slate-50 py-12"><div className="container-x max-w-md">
      <div className="card p-6 text-center">
        <p className="text-lg font-extrabold">{MESSAGES_INDISPONIBLE.artisan}</p>
        <p className="mt-2 text-sm text-slate-600">Découvre les autres artisans disponibles sur MokeeWork.</p>
        <button onClick={() => nav('/artisans')} className="btn-cta mt-5 w-full">Voir les artisans</button>
      </div>
    </div></section>
  )

  const demain = new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  const aujourdhui = new Date().toISOString().slice(0, 10)

  async function soumettre(ev) {
    ev.preventDefault()
    const f = Object.fromEntries(new FormData(ev.currentTarget))
    setErreur(''); setEnvoi(true)
    try {
      const d = await creerDemande({ ...f, service: f.service === 'Autre' ? f.autre : f.service, artisanId: a.id, photo })
      toast('Demande envoyée à ' + a.prenom)
      nav(`/demandes/${d.id}`, { replace: true })
    } catch (e) { setErreur(e.message); setEnvoi(false) }
  }

  return (
    <section className="bg-slate-50 pb-16">
      <div className="bg-night pb-20 pt-6 text-white">
        <div className="container-x max-w-2xl">
          <div className="mt-2 flex items-center gap-3">
            <Img id={a.photo} src={a.photoData} alt="" w={120} fallbackText={a.nom} className="h-14 w-14 rounded-full" />
            <div><p className="text-sm text-slate-300">Demande à</p><h1 className="text-2xl font-extrabold">{a.nom}</h1><p className="text-sm text-slate-300">{a.metier} · {a.quartier}</p></div>
          </div>
        </div>
      </div>
      <form onSubmit={soumettre} className="container-x -mt-12 max-w-2xl">
        <div className="card space-y-5 p-5 sm:p-7">
          <Etape n="1" titre="Quoi ?">
            <select name="service" required defaultValue="" className="field" onChange={(e) => e.target.form.autre.required = e.target.value === 'Autre'}>
              <option value="" disabled>Choisis le service</option>
              {a.services.map((s) => <option key={s.nom} value={s.nom}>{s.nom} – dès {fmt(s.prix, a.devise)}</option>)}
              <option value="Autre">Autre besoin</option>
            </select>
            <input name="autre" className="field mt-2" placeholder="Si autre : écris ton besoin" />
            <textarea name="details" rows={3} className="field mt-2 resize-none" placeholder="Explique le problème : depuis quand, ce qui est cassé, la taille…" />
          </Etape>
          <Etape n="2" titre="Où ?">
            <div className="grid gap-2 sm:grid-cols-2">
              <select name="quartier" required defaultValue={moi?.quartier || ''} className="field">
                <option value="" disabled>Commune</option>
                {QUARTIERS.map((q) => <option key={q}>{q}</option>)}
              </select>
              <input name="adresse" className="field" placeholder="Avenue, repère (ex : près de l'église)" />
            </div>
            <p className="mt-1 text-xs text-slate-600">L'adresse complète n'est visible que par l'artisan.</p>
          </Etape>
          <Etape n="3" titre="Quand ?">
            <div className="grid grid-cols-2 gap-2">
              <input name="date" type="date" required min={aujourdhui} defaultValue={demain} className="field" />
              <select name="creneau" className="field" defaultValue="Matin">
                <option>Matin</option><option>Après-midi</option><option>Soir</option><option>Urgent, dès que possible</option>
              </select>
            </div>
          </Etape>
          <Etape n="4" titre="Budget ?">
            <div className="grid grid-cols-[1fr_110px] gap-2">
              <input name="budget" type="number" min={0} step="any" inputMode="decimal" className="field" placeholder={String(a.prix)} aria-label="Budget" />
              <select name="devise" defaultValue={a.devise || 'CDF'} className="field" aria-label="Devise du budget"><option value="CDF">CDF</option><option value="USD">USD ($)</option></select>
            </div>
            <p className="mt-1 text-xs text-slate-600">Prix de départ de {a.prenom} : {fmt(a.prix, a.devise)}. Le prix final est confirmé quand il accepte.</p>
          </Etape>
          <Etape n="5" titre="Photo du problème (facultatif)">
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 p-3">
              {photo ? <img src={photo} alt="" className="h-16 w-16 rounded-lg object-cover" /> : <span className="grid h-16 w-16 place-items-center rounded-lg bg-white ring-1 ring-slate-200"><Camera className="h-6 w-6 text-slate-400" /></span>}
              <span className="text-sm"><b className="block">{photo ? 'Photo ajoutée ✔' : 'Prendre ou choisir une photo'}</b><span className="text-slate-600">Aide l'artisan à prévoir le matériel</span></span>
              <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={async (e) => { try { setPhoto(await compresserImage(e.target.files?.[0])) } catch (x) { setErreur(x.message) } }} />
            </label>
          </Etape>
          <ErrorBox message={erreur} />
          <button disabled={envoi} className="btn-cta w-full !py-4 text-base">{envoi && <Loader2 className="h-5 w-5 animate-spin" />} Envoyer ma demande</button>
          <p className="text-center text-xs text-slate-600">Gratuit. {a.prenom} reçoit ta demande et peut l'accepter ou la refuser.</p>
        </div>
      </form>
    </section>
  )
}

function Etape({ n, titre, children }) {
  return (
    <fieldset>
      <legend className="mb-2 flex items-center gap-2 text-lg font-extrabold"><span className="grid h-7 w-7 place-items-center rounded-full bg-night text-sm text-white">{n}</span>{titre}</legend>
      {children}
    </fieldset>
  )
}

// ================= Détail d'une demande : statuts + actions + avis =================
const ORDRE = ['en_attente', 'acceptee', 'en_cours', 'terminee']

export function DemandeDetail() {
  const { id } = useParams()
  const db = useDB()
  const moi = useMoi()
  const nav = useNavigate()
  const [action, setAction] = useState(null) // 'accepter' | 'refuser' | 'annuler' | 'terminer'
  const { fmt } = useMonnaie()
  const [charge, setCharge] = useState(false)
  const d = db.demandes.find((x) => x.id === id)
  if (!d || !moi || (d.clientId !== moi.id && d.artisanUserId !== moi.id)) return <NotFound />
  const jeSuisArtisan = d.artisanUserId === moi.id
  const a = trouverArtisan(db, d.artisanId)
  const etapeIdx = ORDRE.indexOf(d.statut)

  async function faire(statut, extra) {
    setCharge(true)
    try { await changerStatutDemande(d.id, statut, extra); setAction(null); toast('Demande mise à jour') }
    catch (e) { toast(e.message, 'err') }
    setCharge(false)
  }
  async function discuter() {
    try {
      if (jeSuisArtisan) {
        const c = db.conversations.find((x) => x.clientId === d.clientId && String(x.artisanId) === String(d.artisanId))
        if (c) return nav(`/messages/${c.id}`)
        return toast('Le client ne t’a pas encore écrit : contacte-le sur WhatsApp.', 'err')
      }
      nav(`/messages/${await ouvrirConversation(d.artisanId)}`)
    } catch (e) { toast(e.message, 'err') }
  }

  const contactTel = jeSuisArtisan ? d.clientTel : a?.telephone
  const contactNom = jeSuisArtisan ? d.clientNom : d.artisanNom

  return (
    <section className="bg-slate-50 pb-16">
      <div className="bg-night pb-20 pt-6 text-white">
        <div className="container-x max-w-2xl">
          <p className="mt-2 text-sm text-slate-400">Demande {d.numero}</p>
          <h1 className="text-2xl font-extrabold leading-tight">{d.service}</h1>
          <div className="mt-2"><Badge s={d.statut} map={STATUTS_DEMANDE} /></div>
        </div>
      </div>
      <div className="container-x -mt-12 max-w-2xl space-y-4">
        {/* Barre de progression */}
        <div className="card p-5">
          {['annulee', 'refusee'].includes(d.statut) ? (
            <p className="font-semibold text-slate-600">{d.statut === 'annulee' ? 'Cette demande a été annulée.' : `${d.artisanNom} n'a pas pu prendre cette demande.`}{d.motif && <span className="block text-sm font-normal">Motif : {d.motif}</span>}</p>
          ) : (
            <ol className="grid grid-cols-4 gap-1">
              {ORDRE.map((s, i) => (
                <li key={s} className="text-center">
                  <span className={`mx-auto grid h-8 w-8 place-items-center rounded-full text-sm font-bold ${i <= etapeIdx ? 'bg-brand text-white' : 'bg-slate-100 text-slate-400'}`}>{i < etapeIdx || d.statut === 'terminee' ? <Check className="h-4 w-4" /> : i + 1}</span>
                  <span className={`mt-1 block text-[11px] font-semibold leading-tight sm:text-xs ${i <= etapeIdx ? 'text-night' : 'text-slate-400'}`}>{STATUTS_DEMANDE[s].label}</span>
                </li>
              ))}
            </ol>
          )}
        </div>

        {/* Actions selon le rôle et l'étape */}
        <div className="card space-y-2 p-5">
          {jeSuisArtisan && d.statut === 'en_attente' && (
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => setAction('accepter')} className="btn-cta"><Check className="h-5 w-5" /> Accepter</button>
              <button onClick={() => setAction('refuser')} className="btn-ghost"><X className="h-5 w-5" /> Refuser</button>
            </div>
          )}
          {jeSuisArtisan && d.statut === 'acceptee' && <button disabled={charge} onClick={() => faire('en_cours')} className="btn-cta w-full">Commencer le travail</button>}
          {jeSuisArtisan && d.statut === 'en_cours' && <button onClick={() => setAction('terminer')} className="btn-cta w-full">Marquer comme terminé</button>}
          {!jeSuisArtisan && ['en_attente', 'acceptee'].includes(d.statut) && <button onClick={() => setAction('annuler')} className="btn-ghost w-full">Annuler la demande</button>}
          {!jeSuisArtisan && d.statut === 'en_attente' && <p className="flex items-center gap-2 text-sm text-slate-600"><Clock className="h-4 w-4" /> En attente de la réponse de {d.artisanNom}.</p>}
          <div className={`grid gap-2 pt-1 ${jeSuisArtisan ? 'grid-cols-3' : 'grid-cols-1'}`}>
            {jeSuisArtisan && <a href={waLink(contactTel, `Bonjour ${contactNom.split(' ')[0]}, c'est au sujet de la demande MokeeWork ${d.numero} (${d.service}).`)} target="_blank" rel="noopener noreferrer" className="btn-wa !px-2 text-sm"><WhatsAppIcon className="h-4 w-4" /> WhatsApp</a>}
            {jeSuisArtisan && <a href={telLink(contactTel)} className="btn-ghost !px-2 text-sm"><Phone className="h-4 w-4" /> Appeler</a>}
            <button onClick={discuter} className="btn-ghost !px-2 text-sm"><MessageCircle className="h-4 w-4" /> Chat</button>
          </div>
        </div>

        {!jeSuisArtisan && d.statut === 'terminee' && <BlocAvis d={d} />}

        <div className="card p-5">
          <h2 className="mb-3 text-lg font-extrabold">Détails</h2>
          <dl className="grid grid-cols-[110px_1fr] gap-y-2 text-[15px]">
            <dt className="text-slate-600">{jeSuisArtisan ? 'Client' : 'Artisan'}</dt><dd className="font-semibold">{contactNom} · {afficherTel(contactTel)}</dd>
            <dt className="text-slate-600">Où</dt><dd>{d.quartier}{d.adresse && `, ${d.adresse}`}</dd>
            <dt className="text-slate-600">Quand</dt><dd>{new Date(d.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}{d.creneau && ` · ${d.creneau}`}</dd>
            <dt className="text-slate-600">Budget</dt><dd>{d.budget ? fmt(d.budget, d.devise) : 'Non précisé'}</dd>
            {d.prixConvenu != null && <><dt className="text-slate-600">Prix convenu</dt><dd className="font-extrabold">{fmt(d.prixConvenu, d.devise)}</dd></>}
            {d.details && <><dt className="text-slate-600">Détails</dt><dd>{d.details}</dd></>}
          </dl>
          {d.photo && <img src={d.photo} alt="Photo du problème" className="mt-3 max-h-64 rounded-xl object-cover" />}
        </div>

        <div className="card p-5">
          <h2 className="mb-3 text-lg font-extrabold">Historique</h2>
          <ol className="space-y-3 border-l-2 border-slate-100 pl-4">
            {[...d.historique].reverse().map((h, i) => (
              <li key={i} className="relative">
                <span className="absolute -left-[23px] top-1 h-3 w-3 rounded-full bg-brand ring-4 ring-white" />
                <p className="font-semibold">{STATUTS_DEMANDE[h.statut]?.label}</p>
                <p className="text-xs text-slate-600">{dateHeure(h.at)}{h.motif && ` · ${h.motif}`}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>

      {action === 'accepter' && (
        <ActionModal titre="Accepter la demande" bouton="Confirmer" charge={charge} onClose={() => setAction(null)}
          onOk={(f) => faire('acceptee', { prix: f.prix })} champPrix devise={d.devise || 'CDF'} defaut={d.budget || ((a?.devise || 'CDF') === (d.devise || 'CDF') ? a?.prix : '')} texte="Indique ton prix pour ce travail (il sera visible par le client)." />
      )}
      {action === 'terminer' && (
        <ActionModal titre="Travail terminé" bouton="Confirmer la fin" charge={charge} onClose={() => setAction(null)}
          onOk={(f) => faire('terminee', { prix: f.prix })} champPrix devise={d.devise || 'CDF'} defaut={d.prixConvenu || d.budget} texte="Montant final payé par le client (compte dans tes gains)." />
      )}
      {action === 'refuser' && (
        <ActionModal titre="Refuser la demande" bouton="Refuser" charge={charge} onClose={() => setAction(null)}
          onOk={(f) => faire('refusee', { motif: f.motif })} champMotif motifs={['Pas disponible à cette date', 'Trop loin de mon quartier', 'Hors de mes services', 'Budget trop bas']} />
      )}
      {action === 'annuler' && (
        <ActionModal titre="Annuler la demande" bouton="Annuler la demande" charge={charge} onClose={() => setAction(null)}
          onOk={(f) => faire('annulee', { motif: f.motif })} champMotif motifs={['J’ai trouvé une autre solution', 'Je ne suis plus disponible', 'Le prix ne me convient pas', 'Autre raison']} />
      )}
    </section>
  )
}

function ActionModal({ titre, texte, bouton, onOk, onClose, charge, champPrix, devise = 'CDF', defaut, champMotif, motifs }) {
  return (
    <Modal titre={titre} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); onOk(Object.fromEntries(new FormData(e.currentTarget))) }} className="space-y-3">
        {texte && <p className="text-slate-600">{texte}</p>}
        {champPrix && <Field label={`Prix (${devise === 'USD' ? '$' : 'CDF'})`}><input name="prix" type="number" min={0} step="any" required defaultValue={defaut || ''} inputMode="numeric" className="field" /></Field>}
        {champMotif && (
          <select name="motif" required defaultValue="" className="field">
            <option value="" disabled>Choisis une raison</option>
            {motifs.map((m) => <option key={m}>{m}</option>)}
          </select>
        )}
        <button disabled={charge} className="btn-cta w-full">{charge && <Loader2 className="h-5 w-5 animate-spin" />} {bouton}</button>
      </form>
    </Modal>
  )
}

function BlocAvis({ d }) {
  const [note, setNote] = useState(0)
  const [photo, setPhoto] = useState(null)
  const [erreur, setErreur] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const db = useDB()
  const monAvis = db.avis.find((r) => r.demandeId === d.id)

  if (monAvis) {
    return (
      <div id="avis" className="card p-5">
        <SuccessBox title="Merci pour ton avis !">
          <p>{'★'.repeat(monAvis.note)}{'☆'.repeat(5 - monAvis.note)} – « {monAvis.texte} »</p>
        </SuccessBox>
      </div>
    )
  }
  async function envoyer(ev) {
    ev.preventDefault()
    setErreur(''); setEnvoi(true)
    try { await laisserAvis(d.id, { note, texte: new FormData(ev.currentTarget).get('texte'), photo }); toast('Avis publié. La note de l’artisan est mise à jour.') }
    catch (e) { setErreur(e.message) }
    setEnvoi(false)
  }
  return (
    <form id="avis" onSubmit={envoyer} className="card space-y-3 p-5">
      <h2 className="text-lg font-extrabold">Note le travail de {d.artisanNom.split(' ')[0]}</h2>
      <div className="flex gap-1" role="radiogroup" aria-label="Note sur 5">
        {[1, 2, 3, 4, 5].map((i) => (
          <button type="button" key={i} onClick={() => setNote(i)} role="radio" aria-checked={note === i} aria-label={`${i} étoile${i > 1 ? 's' : ''}`} className="p-1">
            <Star className={`h-9 w-9 transition ${i <= note ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
          </button>
        ))}
      </div>
      <textarea name="texte" required minLength={5} rows={3} className="field resize-none" placeholder="Ponctualité, qualité du travail, respect du prix…" />
      <label className="flex cursor-pointer items-center gap-3 text-sm font-semibold text-night-600">
        {photo ? <img src={photo} alt="" className="h-12 w-12 rounded-lg object-cover" /> : <Camera className="h-5 w-5" />}
        {photo ? 'Photo ajoutée ✔' : 'Ajouter une photo du résultat'}
        <input type="file" accept="image/*" className="sr-only" onChange={async (e) => { try { setPhoto(await compresserImage(e.target.files?.[0], 800)) } catch (x) { setErreur(x.message) } }} />
      </label>
      <ErrorBox message={erreur} />
      <button disabled={envoi || !note} className="btn-cta w-full">{envoi && <Loader2 className="h-5 w-5 animate-spin" />} Publier mon avis</button>
    </form>
  )
}

