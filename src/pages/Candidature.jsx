// Page "Vérifier un candidat" (réservée à l'entreprise qui a publié l'offre)
import { useEffect, useState, lazy, Suspense } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, FileText, Phone, Check, X, Loader2, MapPin, Briefcase, CalendarClock, Mail, MessageSquareText, PartyPopper, ShieldCheck, UserCheck, RotateCcw, Eye, CalendarPlus, Star } from 'lucide-react'
import { Field, ErrorBox } from '../components/FormBits'
import { WhatsAppIcon } from '../components/Icons'
import { Badge, Modal, Avatar, toast, dateHeure, dateCourte } from '../components/ui'
import NotFound from './NotFound'
import { useDB, useMoi } from '../services/db'
import { trouverEmploi, STATUTS_CANDIDATURE } from '../services/selectors'
import { changerStatutCandidature, marquerCandidatureVue, afficherTel, majCandidatureEntreprise } from '../services/api'
import { waLink, telLink } from '../lib/utils'
import { formatMontant } from '../lib/monnaie'
import { TYPES_CONTRAT } from '../data/referentiels'

const LecteurCV = lazy(() => import('../components/LecteurCV'))
const ETAPES = [['en_attente', 'Reçue'], ['acceptee', 'Retenu(e)'], ['entretien', 'Entretien'], ['engage', 'Engagé(e)']]

export function texteContrat(c) {
  if (!c) return ''
  return `Contrat ${c.typeContrat}${c.duree ? ` de ${c.duree}` : ''} · ${formatMontant(c.salaire, c.devise)} / ${c.periode} · début le ${dateCourte(c.dateDebut)}`
}

export default function Candidature() {
  const { id } = useParams()
  const db = useDB()
  const moi = useMoi()
  const [cvOuvert, setCvOuvert] = useState(false)
  const [engager, setEngager] = useState(false)
  const [refuser, setRefuser] = useState(false)
  const [entretien, setEntretien] = useState(false)
  const [charge, setCharge] = useState(false)
  const c = db.candidatures.find((x) => x.id === id)
  const e = c ? trouverEmploi(db, c.emploiId) : null

  useEffect(() => { if (c && e?.entrepriseUserId === moi.id) marquerCandidatureVue(c.id) }, [c?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!c || !e || e.entrepriseUserId !== moi.id) return <NotFound />
  const profil = c.userId ? db.users.find((u) => u.id === c.userId) : null
  const prenom = c.nom.split(' ')[0]
  const idx = c.statut === 'refusee' ? -1 : ETAPES.findIndex(([s]) => s === c.statut)

  async function faire(statut, contrat) {
    setCharge(true)
    try {
      await changerStatutCandidature(c.id, statut, contrat)
      setEngager(false); setRefuser(false)
      toast({ entretien: `Entretien planifié : ${prenom} a reçu la date, l'heure et le lieu.`, acceptee: `${prenom} est retenu(e) et a reçu une notification.`, engage: `${prenom} est engagé(e) ! La bonne nouvelle lui a été envoyée.`, refusee: `${prenom} a été prévenu(e).` }[statut])
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (x) { toast(x.message, 'err') }
    setCharge(false)
  }

  // Message WhatsApp adapté à l'étape
  const msgWa = {
    en_attente: `Bonjour ${prenom}, ici ${moi.entreprise}. Nous avons bien reçu votre candidature MokeeWork pour le poste « ${c.titre} ».`,
    entretien: `Bonjour ${prenom}, ici ${moi.entreprise}. Nous confirmons votre entretien pour « ${c.titre} »${c.entretien ? ` le ${dateCourte(c.entretien.date)} à ${c.entretien.heure}, ${c.entretien.lieu}` : ''}. À bientôt.`,
    acceptee: `Bonjour ${prenom}, ici ${moi.entreprise}. Votre candidature pour « ${c.titre} » est retenue. Nous aimerions vous poser quelques questions. Nous allons ensuite vous confirmer : attendez notre retour sur MokeeWork.`,
    engage: `Bonjour ${prenom}, ici ${moi.entreprise}. Félicitations, vous êtes engagé(e) comme « ${c.titre} ». ${texteContrat(c.contrat)}. À bientôt !`,
    refusee: `Bonjour ${prenom}, ici ${moi.entreprise}, au sujet de votre candidature « ${c.titre} ».`,
  }[c.statut]

  return (
    <section className="bg-slate-50 pb-16">
      <div className="bg-night pb-20 pt-6 text-white">
        <div className="container-x max-w-3xl">
          <div className="mt-2 flex items-center gap-4">
            <Avatar user={profil} nom={c.nom} className="h-16 w-16 text-xl ring-4 ring-white/10" />
            <div className="min-w-0">
              <p className="text-sm text-slate-400">Vérification du candidat</p>
              <h1 className="text-2xl font-extrabold leading-tight sm:text-3xl">{c.nom}</h1>
              <p className="truncate text-sm text-slate-300">Pour « {c.titre} »</p>
            </div>
          </div>
        </div>
      </div>

      <div className="container-x -mt-12 max-w-3xl space-y-4">
        {/* Étapes */}
        <div className="card p-5">
          {c.statut === 'refusee' ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-semibold text-slate-600">Candidat non retenu.</p>
              <button disabled={charge} onClick={() => faire('acceptee')} className="btn-ghost !py-2 text-sm"><RotateCcw className="h-4 w-4" /> Reconsidérer et retenir</button>
            </div>
          ) : (
            <ol className="grid grid-cols-4 gap-1">
              {ETAPES.map(([s, label], i) => (
                <li key={s} className="text-center">
                  <span className={`mx-auto grid h-9 w-9 place-items-center rounded-full text-sm font-bold ${i <= idx ? 'bg-brand text-white' : 'bg-slate-100 text-slate-400'}`}>{i < idx || c.statut === 'engage' ? <Check className="h-4 w-4" /> : i + 1}</span>
                  <span className={`mt-1 block text-xs font-semibold ${i <= idx ? 'text-night' : 'text-slate-400'}`}>{label}</span>
                </li>
              ))}
            </ol>
          )}
        </div>

        {/* Engagé : résumé du contrat */}
        {c.statut === 'engage' && c.contrat && (
          <div className="rounded-2xl bg-brand-50 p-5 ring-1 ring-brand/30">
            <p className="flex items-center gap-2 text-lg font-extrabold text-brand-600"><PartyPopper className="h-6 w-6" /> {prenom} est engagé(e)</p>
            <Contrat contrat={c.contrat} />
            <p className="mt-2 text-xs text-slate-600">Confirmé le {dateHeure(c.contrat.confirmeLe)}. {prenom} a reçu la notification avec ces détails.</p>
          </div>
        )}

        {/* Retenu : étape suivante */}
        {c.statut === 'acceptee' && (
          <div className="rounded-2xl bg-sky-50 p-5 text-sky-900 ring-1 ring-sky-200">
            <p className="font-extrabold">Étape suivante</p>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-[15px]">
              <li>Appelle ou écris à {prenom} sur WhatsApp et pose tes questions.</li>
              <li>Dis-lui : « Nous allons vous confirmer, attendez notre retour. »</li>
              <li>Reviens ici et appuie sur <b>Engager</b> pour confirmer le poste, le contrat et le salaire.</li>
            </ol>
          </div>
        )}

        {/* Entretien prévu */}
        {c.entretien && c.statut === 'entretien' && (
          <div className="rounded-2xl bg-violet-50 p-5 text-violet-900 ring-1 ring-violet-200">
            <p className="flex items-center gap-2 font-extrabold"><CalendarPlus className="h-5 w-5" /> Entretien prévu</p>
            <p className="mt-1">{new Date(c.entretien.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} à <b>{c.entretien.heure}</b> · {c.entretien.lieu}</p>
            {c.entretien.message && <p className="mt-1 text-sm">« {c.entretien.message} »</p>}
          </div>
        )}

        {/* Actions principales */}
        <div className="card space-y-2 p-5">
          <button onClick={() => setCvOuvert(true)} className="btn w-full bg-night !py-4 text-base text-white hover:bg-night-800"><Eye className="h-5 w-5" /> Ouvrir le CV</button>
          {c.statut === 'en_attente' && (
            <div className="grid grid-cols-2 gap-2">
              <button disabled={charge} onClick={() => faire('acceptee')} className="btn-cta"><UserCheck className="h-5 w-5" /> Retenir</button>
              <button onClick={() => setRefuser(true)} className="btn-ghost"><X className="h-5 w-5" /> Refuser</button>
            </div>
          )}
          {['en_attente', 'acceptee', 'entretien'].includes(c.statut) && (
            <button onClick={() => setEntretien(true)} className="btn w-full bg-violet-600 text-white hover:bg-violet-700"><CalendarPlus className="h-5 w-5" /> {c.statut === 'entretien' ? "Modifier l'entretien" : 'Planifier un entretien'}</button>
          )}
          {c.statut === 'entretien' && (
            <div className="grid grid-cols-[1fr_auto] gap-2">
              <button onClick={() => setEngager(true)} className="btn-cta !py-4 text-base"><PartyPopper className="h-5 w-5" /> Engager</button>
              <button onClick={() => setRefuser(true)} className="btn-ghost">Ne pas retenir</button>
            </div>
          )}
          {c.statut === 'acceptee' && (
            <div className="grid grid-cols-[1fr_auto] gap-2">
              <button onClick={() => setEngager(true)} className="btn-cta !py-4 text-base"><PartyPopper className="h-5 w-5" /> Engager</button>
              <button onClick={() => setRefuser(true)} className="btn-ghost">Ne pas retenir</button>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <a href={waLink(c.telephone, msgWa)} target="_blank" rel="noopener noreferrer" className="btn-wa"><WhatsAppIcon className="h-5 w-5" /> WhatsApp</a>
            <a href={telLink(c.telephone)} className="btn-ghost"><Phone className="h-5 w-5" /> Appeler</a>
          </div>
        </div>

        <NotesPrivees c={c} />

        {/* Toutes les informations fournies */}
        <div className="card p-5">
          <h2 className="mb-3 text-lg font-extrabold">Informations du candidat</h2>
          <dl className="grid grid-cols-[minmax(0,130px)_minmax(0,1fr)] gap-y-2.5 text-[15px]">
            <Info icon={Phone} label="WhatsApp">{afficherTel(c.telephone)}</Info>
            {c.email && <Info icon={Mail} label="E-mail">{c.email}</Info>}
            <Info icon={MapPin} label="Commune">{c.quartier || profil?.quartier || 'Non précisé'}</Info>
            <Info icon={Briefcase} label="Expérience">{c.experience || 'Non précisée'}</Info>
            <Info icon={CalendarClock} label="Disponible">{c.disponibilite || 'Non précisé'}</Info>
            <Info icon={FileText} label="CV">
              <button onClick={() => setCvOuvert(true)} className="break-all text-left font-semibold text-night-600 underline">{c.cvNom || 'CV'}</button>
            </Info>
            <Info icon={CalendarClock} label="Candidature">{dateHeure(c.at)}</Info>
          </dl>
          {c.message && (
            <div className="mt-4 rounded-xl bg-slate-50 p-4">
              <p className="mb-1 flex items-center gap-1.5 text-sm font-bold text-slate-600"><MessageSquareText className="h-4 w-4" /> Son message</p>
              <p className="whitespace-pre-wrap text-slate-700">{c.message}</p>
            </div>
          )}
          {profil && (
            <p className="mt-3 flex items-start gap-2 rounded-xl bg-brand-50 p-3 text-sm text-brand-600">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" /> Compte MokeeWork confirmé par code WhatsApp{profil.description ? ` · « ${profil.description} »` : ''}
            </p>
          )}
        </div>

        {(profil?.identite || profil?.parcours) && <ProfilCandidat u={profil} />}

        <div className="card p-5">
          <h2 className="mb-3 text-lg font-extrabold">Historique</h2>
          <ol className="space-y-3 border-l-2 border-slate-100 pl-4">
            {[...(c.historique || [{ statut: 'en_attente', at: c.at }])].reverse().map((h, i) => (
              <li key={i} className="relative">
                <span className="absolute -left-[23px] top-1 h-3 w-3 rounded-full bg-brand ring-4 ring-white" />
                <p className="font-semibold">{h.statut === 'en_attente' ? 'Candidature reçue' : STATUTS_CANDIDATURE[h.statut]?.label}</p>
                <p className="text-xs text-slate-600">{dateHeure(h.at)}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>

      {cvOuvert && (
        <Suspense fallback={<div className="fixed inset-0 z-[60] grid place-items-center bg-night-950/95 text-white"><Loader2 className="h-6 w-6 animate-spin" /></div>}>
          <LecteurCV candidature={c} onClose={() => setCvOuvert(false)} />
        </Suspense>
      )}
      {engager && <ModalEngager c={c} e={e} charge={charge} onClose={() => setEngager(false)} onOk={(contrat) => faire('engage', contrat)} />}
      {entretien && (
        <Modal titre={`Entretien avec ${c.nom}`} onClose={() => setEntretien(false)}>
          <form onSubmit={(ev) => { ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.currentTarget)); faire('entretien', f).then(() => setEntretien(false)) }} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Date"><input name="date" type="date" required min={new Date().toISOString().slice(0, 10)} defaultValue={c.entretien?.date || ''} className="field" /></Field>
              <Field label="Heure"><input name="heure" type="time" required defaultValue={c.entretien?.heure || '09:00'} className="field" /></Field>
            </div>
            <Field label="Lieu"><input name="lieu" required defaultValue={c.entretien?.lieu || e.lieu || e.quartier} className="field" /></Field>
            <Field label="Message (facultatif)"><textarea name="message" rows={3} defaultValue={c.entretien?.message || ''} className="field resize-none" placeholder="Ex : Apportez votre carte d'électeur et vos diplômes." /></Field>
            <p className="text-sm text-slate-600">{prenom} reçoit une notification avec ces informations.</p>
            <button disabled={charge} className="btn w-full bg-violet-600 text-white hover:bg-violet-700"><CalendarPlus className="h-5 w-5" /> Envoyer l'invitation</button>
          </form>
        </Modal>
      )}
      {refuser && (
        <Modal titre={`Ne pas retenir ${prenom} ?`} onClose={() => setRefuser(false)}>
          <p className="text-slate-600">{prenom} recevra un message poli lui disant que sa candidature n'est pas retenue. Tu pourras changer d'avis plus tard.</p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button onClick={() => setRefuser(false)} className="btn-ghost">Annuler</button>
            <button disabled={charge} onClick={() => faire('refusee')} className="btn-cta">Confirmer</button>
          </div>
        </Modal>
      )}
    </section>
  )
}

function Info({ icon: Icon, label, children }) {
  return (
    <>
      <dt className="flex items-center gap-1.5 text-slate-600"><Icon className="h-4 w-4 shrink-0" /> {label}</dt>
      <dd className="min-w-0 font-semibold">{children}</dd>
    </>
  )
}

export function Contrat({ contrat: k }) {
  return (
    <dl className="mt-3 grid grid-cols-[minmax(0,120px)_minmax(0,1fr)] gap-y-1.5 text-[15px]">
      <dt className="text-slate-600">Contrat</dt><dd className="font-bold">{k.typeContrat}{k.duree && ` · ${k.duree}`}</dd>
      <dt className="text-slate-600">Salaire</dt><dd className="font-bold">{formatMontant(k.salaire, k.devise)} / {k.periode}</dd>
      <dt className="text-slate-600">Début</dt><dd className="font-bold">{new Date(k.dateDebut).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</dd>
      {k.lieu && <><dt className="text-slate-600">Lieu</dt><dd className="font-semibold">{k.lieu}</dd></>}
      {k.horaires && <><dt className="text-slate-600">Horaires</dt><dd className="font-semibold">{k.horaires}</dd></>}
      {k.message && <><dt className="text-slate-600">Message</dt><dd className="whitespace-pre-wrap">{k.message}</dd></>}
    </dl>
  )
}

// Date de début proposée par défaut : le lundi suivant (date locale)
function lundiProchain() {
  const d = new Date()
  d.setDate(d.getDate() + (((8 - d.getDay()) % 7) || 7))
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const DUREES = ['1 mois', '3 mois', '6 mois', '12 mois', '24 mois']

function ModalEngager({ c, e, charge, onClose, onOk }) {
  const [k, setK] = useState({
    typeContrat: e.type || 'CDD', duree: e.type === 'CDI' ? '' : '6 mois', salaire: e.salaire, devise: e.devise || 'CDF', periode: e.periode || 'mois',
    dateDebut: lundiProchain(), lieu: e.lieu || e.quartier, horaires: 'Lundi – vendredi, 8 h – 17 h', message: '',
  })
  const [erreur, setErreur] = useState('')
  const set = (champ) => (ev) => setK({ ...k, [champ]: ev.target.value })
  const sansDuree = k.typeContrat === 'CDI'

  function valider(ev) {
    ev.preventDefault()
    if (!(Number(k.salaire) > 0)) return setErreur('Indique le salaire.')
    if (!k.dateDebut) return setErreur('Indique la date de début.')
    if (!sansDuree && !k.duree) return setErreur('Indique la durée du contrat.')
    onOk({ ...k, duree: sansDuree ? 'durée indéterminée' : k.duree })
  }

  return (
    <Modal titre={`Engager ${c.nom}`} onClose={onClose} large>
      <form onSubmit={valider} className="space-y-4">
        <p className="text-slate-600">Ces informations sont envoyées à {c.nom.split(' ')[0]} dans sa notification « Vous êtes engagé(e) ».</p>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Type de contrat">
            <select value={k.typeContrat} onChange={set('typeContrat')} className="field">{TYPES_CONTRAT.map((t) => <option key={t}>{t}</option>)}</select>
          </Field>
          <Field label="Durée">
            {sansDuree ? <input disabled value="Indéterminée" className="field bg-slate-50" /> : (
              <>
                <input value={k.duree} onChange={set('duree')} list="durees" className="field" placeholder="6 mois" />
                <datalist id="durees">{DUREES.map((d) => <option key={d} value={d} />)}</datalist>
              </>
            )}
          </Field>
          <Field label="Salaire">
            <input type="number" min={0} step="any" inputMode="decimal" value={k.salaire} onChange={set('salaire')} className="field" />
          </Field>
          <Field label="Devise · par">
            <span className="grid grid-cols-2 gap-1">
              <select value={k.devise} onChange={set('devise')} className="field !px-2" aria-label="Devise du salaire"><option value="CDF">CDF</option><option value="USD">USD $</option></select>
              <select value={k.periode} onChange={set('periode')} className="field !px-2" aria-label="Période"><option value="mois">Mois</option><option value="jour">Jour</option></select>
            </span>
          </Field>
          <Field label="Date de début">
            <input type="date" value={k.dateDebut} min={new Date().toISOString().slice(0, 10)} onChange={set('dateDebut')} className="field" />
          </Field>
          <Field label="Lieu de travail">
            <input value={k.lieu} onChange={set('lieu')} className="field" />
          </Field>
        </div>
        <Field label="Horaires"><input value={k.horaires} onChange={set('horaires')} className="field" /></Field>
        <Field label="Message au candidat (facultatif)">
          <textarea value={k.message} onChange={set('message')} rows={3} className="field resize-none" placeholder="Ex : Présentez-vous lundi à 8 h avec votre carte d'électeur et 2 photos passeport." />
        </Field>
        <div className="rounded-xl bg-brand-50 p-4 text-sm text-slate-700 ring-1 ring-brand/20">
          <p className="font-bold text-brand-600">Aperçu de la notification</p>
          <p className="mt-1">🎉 Félicitations, tu es engagé(e) ! {e.entreprise} t'engage comme « {c.titre} ». Contrat {k.typeContrat}{!sansDuree && k.duree ? ` de ${k.duree}` : ''}, salaire {formatMontant(Number(k.salaire) || 0, k.devise)} / {k.periode}{k.dateDebut ? `, début le ${dateCourte(k.dateDebut)}` : ''}.</p>
        </div>
        <ErrorBox message={erreur} />
        <button disabled={charge} className="btn-cta w-full !py-4 text-base">{charge ? <Loader2 className="h-5 w-5 animate-spin" /> : <PartyPopper className="h-5 w-5" />} Confirmer l'engagement</button>
      </form>
    </Modal>
  )
}

// Identité et parcours renseignés par le candidat dans son profil MokeeWork
function ProfilCandidat({ u }) {
  const id = u.identite || {}
  const p = u.parcours || {}
  const age = id.dateNaissance ? Math.floor((Date.now() - new Date(id.dateNaissance)) / 31557600000) : null
  return (
    <div className="card p-5">
      <h2 className="mb-3 text-lg font-extrabold">Profil du candidat</h2>
      <dl className="grid grid-cols-[minmax(0,130px)_minmax(0,1fr)] gap-y-2 text-[15px]">
        {id.sexe && <><dt className="text-slate-600">Sexe</dt><dd className="font-semibold">{id.sexe}</dd></>}
        {age != null && <><dt className="text-slate-600">Âge</dt><dd className="font-semibold">{age} ans{id.lieuNaissance ? ` · né(e) à ${id.lieuNaissance}` : ''}</dd></>}
        {id.nationalite && <><dt className="text-slate-600">Nationalité</dt><dd className="font-semibold">{id.nationalite}</dd></>}
        {id.etatCivil && <><dt className="text-slate-600">État civil</dt><dd className="font-semibold">{id.etatCivil}</dd></>}
        {p.etudes && <><dt className="text-slate-600">Études</dt><dd className="font-semibold">{p.etudes}{p.filiere ? ` · ${p.filiere}` : ''}</dd></>}
        {p.langues?.length > 0 && <><dt className="text-slate-600">Langues</dt><dd className="font-semibold">{p.langues.join(', ')}</dd></>}
      </dl>
      {p.competences?.length > 0 && (
        <div className="mt-3">
          <p className="mb-1.5 text-sm font-bold text-slate-600">Compétences</p>
          <ul className="flex flex-wrap gap-2">{p.competences.map((c) => <li key={c} className="chip bg-night/5 text-night">{c}</li>)}</ul>
        </div>
      )}
      {p.experiences?.length > 0 && (
        <div className="mt-3">
          <p className="mb-1.5 text-sm font-bold text-slate-600">Expériences</p>
          <ul className="space-y-2">
            {p.experiences.map((x, i) => (
              <li key={i} className="rounded-xl bg-slate-50 p-3"><b className="block">{x.poste}</b><span className="text-sm text-slate-600">{[x.entreprise, x.periode].filter(Boolean).join(' · ')}</span></li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

// Notes privées et étiquettes (jamais visibles par le candidat)
const ETIQUETTES = ['Très bon profil', 'À rappeler', 'Expérimenté', 'Débutant', 'Disponible vite', 'Loin du lieu']
function NotesPrivees({ c }) {
  const [notes, setNotes] = useState(c.prive?.notes || '')
  const tags = c.prive?.etiquettes || []
  const maj = (patch) => majCandidatureEntreprise(c.id, patch).catch((x) => toast(x.message, 'err'))
  return (
    <div className="card space-y-3 p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-extrabold">Mes notes privées</h2>
        <button onClick={() => maj({ favori: !c.prive?.favori })} aria-pressed={Boolean(c.prive?.favori)} className={`chip !py-1.5 ${c.prive?.favori ? 'bg-amber-400 text-amber-950' : 'bg-slate-100 text-slate-700'}`}><Star className="h-3.5 w-3.5" /> {c.prive?.favori ? 'Favori' : 'Mettre en favori'}</button>
      </div>
      <div className="flex flex-wrap gap-2">
        {ETIQUETTES.map((t) => (
          <button key={t} onClick={() => maj({ etiquettes: tags.includes(t) ? tags.filter((x) => x !== t) : [...tags, t] })} aria-pressed={tags.includes(t)}
            className={`rounded-full px-3 py-1.5 text-sm font-semibold ring-1 ${tags.includes(t) ? 'bg-night text-white ring-night' : 'bg-white text-slate-700 ring-slate-200'}`}>{t}</button>
        ))}
      </div>
      <textarea value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={() => notes !== (c.prive?.notes || '') && maj({ notes })} rows={3} className="field resize-none" placeholder="Ce que tu as retenu de l'appel ou de l'entretien…" />
      <p className="text-xs text-slate-500">Visible seulement par ton entreprise. Enregistré automatiquement.</p>
    </div>
  )
}
