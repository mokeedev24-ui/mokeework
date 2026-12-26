// ============================================================
//  Bloc FORMATION
//   /formations            : toutes les formations (inscription gratuite)
//   /formation/:id         : détails d'une formation + inscription
//   /formations/publier    : un formateur publie sa formation (payant)
// ============================================================
import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Search, MapPin, CalendarDays, Clock, Users, GraduationCap, Award, Languages, CheckCircle2, Share2, ShieldCheck, Gift, Building2, Navigation, Phone, Plus, Trash2, Loader2, ArrowRight, Sparkles, BookOpenCheck, PenLine, BadgeCheck, Ticket, X, Laptop, SlidersHorizontal, Eye } from 'lucide-react'
import NotFound from './NotFound'
import Img from '../components/Img'
import { ImageStockee, EditeurPhotosEntreprise } from '../components/Realisations'
import { WhatsAppIcon } from '../components/Icons'
import { Field, ErrorBox } from '../components/FormBits'
import { Modal, Badge, Vide, toast, dateCourte } from '../components/ui'
import { useDB, useMoi } from '../services/db'
import BoutonDiscuter from '../components/BoutonDiscuter'
import SignalerBloquer from '../components/SignalerBloquer'
import { Reactions, ReactionsCarte } from '../components/Reactions'
import { estExemple, indisponible } from '../lib/exemple'
import { estMasque, formationsVisibles, trouverFormation, etatFormation, formateurDe, monInscription, STATUTS_INSCRIPTION, lienFormation, MESSAGES_PARTAGE } from '../services/selectors'
import { BlocPartage } from '../components/Partage'
import { exigerCompte } from '../lib/compte'
import { inscrireFormation, annulerInscriptionFormation, publierFormation, modifierFormation, compter, afficherTel } from '../services/api'
import { DOMAINES_FORMATION, domaineFormation, VILLES, NIVEAUX_FORMATION, MODES_FORMATION, NIVEAUX_ETUDES } from '../data/formations'
import { QUARTIERS } from '../data/referentiels'
import { useMonnaie } from '../lib/monnaie'
import { waLink, telLink, norm } from '../lib/utils'
import { TARIFS, SITE } from '../config'

const jourLong = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const jourCourt = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
const lieuTexte = (f) => (f.mode === 'en_ligne' ? 'En ligne' : [f.commune, f.ville].filter(Boolean).join(', '))

export const TYPES_PHOTOS_FORMATION = [
  { cle: 'couverture', label: 'La salle ou l’atelier', aide: 'Obligatoire · photo principale' },
  { cle: 'seance', label: 'Une séance de formation', aide: 'Formateur et apprenants' },
  { cle: 'entree', label: 'L’entrée du centre', aide: 'Pour trouver le lieu' },
  { cle: 'materiel', label: 'Le matériel', aide: 'Machines, ordinateurs, outils…' },
]

// Photo principale : photo du formateur, sinon photo du domaine
export function PhotoFormation({ f, className = '', w = 700 }) {
  const cle = f.photos?.couverture
  if (cle) return <ImageStockee cle={cle} alt={f.titre} w={w} className={className} fallbackText={f.organisme} />
  return <Img id={f.photo || domaineFormation(f.domaine).photo} alt={f.titre} w={w} className={className} fallbackText={f.organisme} />
}

function BarrePlaces({ et, places, sombre }) {
  const pct = Math.min(100, Math.round((et.pris / Math.max(1, places)) * 100))
  return (
    <div>
      <div className={`h-2 overflow-hidden rounded-full ${sombre ? 'bg-white/20' : 'bg-slate-100'}`}><div className={`h-full rounded-full ${et.restantes <= 3 ? 'bg-rouge' : 'bg-brand'}`} style={{ width: `${pct}%` }} /></div>
      <p className={`mt-1 text-xs font-semibold ${sombre ? 'text-white/80' : et.restantes <= 3 ? 'text-rouge' : 'text-slate-600'}`}>{et.restantes === 0 ? 'Plus de place' : `${et.restantes} place${et.restantes > 1 ? 's' : ''} restante${et.restantes > 1 ? 's' : ''}`} sur {places}</p>
    </div>
  )
}

// ---------- Carte d'une formation ----------
export function CarteFormation({ f }) {
  const db = useDB()
  const moi = useMoi()
  const et = etatFormation(db, f)
  const dom = domaineFormation(f.domaine)
  const inscrit = monInscription(db, f.id, moi?.id)
  return (
    <div className="card group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lg">
    <Link to={`/formation/${f.id}`} className="flex flex-1 flex-col">
      <div className="relative">
        <PhotoFormation f={f} className="aspect-[16/9] w-full transition duration-500 group-hover:scale-[1.03]" />
        <div className="absolute inset-0 bg-gradient-to-t from-night/70 via-transparent to-transparent" />
        <span className={`chip absolute left-3 top-3 shadow ${et.cls}`}>{et.label}</span>
        <span className="chip absolute right-3 top-3 bg-white text-brand-600 shadow"><Gift className="h-3.5 w-3.5" /> Gratuit</span>
        <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-xs font-bold text-night"><dom.icon className="h-3.5 w-3.5" /> {f.domaine}</span>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="text-[17px] font-extrabold leading-snug text-night">{f.titre}</h3>
        <p className="mt-0.5 flex items-center gap-1 text-sm text-slate-600"><Building2 className="h-3.5 w-3.5" /> {f.organisme}</p>
        <ul className="mt-3 space-y-1 text-sm text-slate-700">
          <li className="flex items-center gap-2"><CalendarDays className="h-4 w-4 shrink-0 text-cta" /> Début le <b>{jourCourt(f.dateDebut)}</b>{f.dureeTexte && <span className="truncate text-slate-500">· {f.dureeTexte}</span>}</li>
          <li className="flex items-center gap-2"><MapPin className="h-4 w-4 shrink-0 text-cta" /> {lieuTexte(f)}<span className="text-slate-500">· {MODES_FORMATION[f.mode]}</span></li>
          <li className="flex items-center gap-2"><GraduationCap className="h-4 w-4 shrink-0 text-cta" /> {f.niveau}{f.certificat && <span className="inline-flex items-center gap-0.5 text-brand-600"><Award className="h-3.5 w-3.5" /> Attestation</span>}</li>
        </ul>
        <div className="mt-auto pt-3"><BarrePlaces et={et} places={f.places} /></div>
        <span className={`mt-3 flex items-center justify-center gap-1 rounded-xl py-2.5 text-sm font-bold ${inscrit ? 'bg-brand-50 text-brand-600' : 'bg-cta text-white'}`}>{inscrit ? <><CheckCircle2 className="h-4 w-4" /> Je suis inscrit(e)</> : <>Voir la formation <ArrowRight className="h-4 w-4" /></>}</span>
      </div>
    </Link>
      <div className="px-4 pb-3"><ReactionsCarte type="formation" pubId={f.id} auteurId={f.formateurUserId} message={`Découvre cette formation sur MokeeWork : ${f.titre}`} /></div>
    </div>
  )
}

// ---------- Liste des formations ----------
const ETATS_FILTRE = [['', 'Toutes'], ['ouvertes', 'Inscriptions ouvertes'], ['bientot', 'Commencent bientôt'], ['en_cours', 'Déjà en cours']]

export function Formations() {
  const db = useDB()
  const moi = useMoi()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState(params.get('q') || '')
  const [filtres, setFiltres] = useState(false)
  const domaine = params.get('domaine') || ''
  const etat = params.get('etat') || ''
  const ville = params.get('ville') || ''
  const mode = params.get('mode') || ''
  const tri = params.get('tri') || 'date'
  const maj = (k, v) => { const p = new URLSearchParams(params); v ? p.set(k, v) : p.delete(k); setParams(p, { replace: true }) }
  const toutes = formationsVisibles(db)
  const liste = useMemo(() => toutes.filter((f) => {
    const et = etatFormation(db, f)
    if (domaine && f.domaine !== domaine) return false
    if (ville && f.ville !== ville) return false
    if (mode && f.mode !== mode) return false
    if (etat === 'ouvertes' && !et.ouverte) return false
    if (etat === 'bientot' && et.cle !== 'bientot') return false
    if (etat === 'en_cours' && et.cle !== 'en_cours') return false
    if (q && !norm([f.titre, f.organisme, f.domaine, f.commune, f.ville, f.resume].join(' ')).includes(norm(q))) return false
    return true
  }).sort((a, b) => {
    if (tri === 'places') return etatFormation(db, b).restantes - etatFormation(db, a).restantes
    if (tri === 'populaires') return (b.vues || 0) - (a.vues || 0)
    // par date : d'abord celles où l'on peut encore s'inscrire
    return Number(Boolean(b.reel || b.vrai)) - Number(Boolean(a.reel || a.vrai)) || Number(etatFormation(db, b).ouverte) - Number(etatFormation(db, a).ouverte) || a.dateDebut.localeCompare(b.dateDebut)
  }), [db, domaine, ville, mode, etat, q, tri]) // eslint-disable-line react-hooks/exhaustive-deps
  const centres = new Set(toutes.map((f) => f.formateurUserId)).size
  const ouvertes = toutes.filter((f) => etatFormation(db, f).ouverte).length
  const lienFormateur = moi?.role === 'formateur' ? '/formations/publier' : '/espace/formation'
  const nbFiltres = [ville, mode, tri !== 'date' ? tri : ''].filter(Boolean).length

  return (
    <section className="bg-slate-50 pb-16">
      {/* En-tête */}
      <div className="relative overflow-hidden bg-night text-white">
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <div className="absolute -right-20 -top-24 h-72 w-72 rounded-full bg-cta/40 blur-3xl" />
          <div className="absolute -bottom-24 -left-10 h-64 w-64 rounded-full bg-brand/30 blur-3xl" />
        </div>
        <div className="container-x relative py-10 sm:py-14">
          <span className="chip bg-white/10 text-white ring-1 ring-white/20"><Sparkles className="h-3.5 w-3.5 text-amber-300" /> Nouveau sur MokeeWork</span>
          <h1 className="mt-3 max-w-2xl text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">Apprends un métier. <span className="text-ciel">Gratuitement.</span></h1>
          <p className="mt-3 max-w-xl text-[16px] font-semibold text-slate-200">Des centres de formation de toute la RDC publient leurs formations ici. Tu choisis, tu t'inscris en 1 minute, et c'est gratuit sur MokeeWork.</p>
          <form onSubmit={(e) => { e.preventDefault(); maj('q', q) }} className="mt-6 flex max-w-xl gap-2 rounded-2xl bg-white p-1.5 shadow-xl">
            <label className="flex flex-1 items-center gap-2 px-2"><Search className="h-5 w-5 shrink-0 text-slate-400" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Informatique, couture, solaire…" className="h-11 w-full min-w-0 bg-transparent text-night outline-none" aria-label="Rechercher une formation" /></label>
            <button className="btn-cta !px-5">Chercher</button>
          </form>
          <div className="mt-5 flex flex-wrap gap-2 text-sm">
            <span className="chip bg-white/10 !py-1.5 text-white"><BookOpenCheck className="h-4 w-4" /> {ouvertes} formations ouvertes</span>
            <span className="chip bg-white/10 !py-1.5 text-white"><Building2 className="h-4 w-4" /> {centres} centres</span>
            <span className="chip bg-brand !py-1.5 text-white"><Gift className="h-4 w-4" /> Inscription 100 % gratuite</span>
          </div>
        </div>
      </div>

      {/* Domaines */}
      <div className="sticky top-16 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="no-scrollbar container-x flex gap-2 overflow-x-auto py-3">
          <button onClick={() => maj('domaine', '')} className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold ${!domaine ? 'bg-night text-white' : 'bg-slate-100 text-slate-700'}`}>Tous</button>
          {DOMAINES_FORMATION.filter((d) => d.nom !== 'Autre').map((d) => (
            <button key={d.nom} onClick={() => maj('domaine', domaine === d.nom ? '' : d.nom)} className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold ${domaine === d.nom ? 'bg-night text-white' : 'bg-slate-100 text-slate-700'}`}><d.icon className="h-4 w-4" />{d.nom}</button>
          ))}
        </div>
      </div>

      <div className="container-x mt-5 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {ETATS_FILTRE.map(([k, l]) => <button key={k} onClick={() => maj('etat', k)} className={`rounded-xl px-3 py-2 text-sm font-semibold ring-1 ${etat === k ? 'bg-cta text-white ring-cta' : 'bg-white text-slate-700 ring-slate-200'}`}>{l}</button>)}
          <button onClick={() => setFiltres(!filtres)} className="btn-ghost ml-auto !px-3 !py-2 text-sm"><SlidersHorizontal className="h-4 w-4" /> Filtres{nbFiltres > 0 && ` (${nbFiltres})`}</button>
        </div>
        {filtres && (
          <div className="card grid gap-3 p-4 sm:grid-cols-3">
            <Field label="Ville"><select value={ville} onChange={(e) => maj('ville', e.target.value)} className="field"><option value="">Toute la RDC</option>{VILLES.map((v) => <option key={v}>{v}</option>)}</select></Field>
            <Field label="Comment"><select value={mode} onChange={(e) => maj('mode', e.target.value)} className="field"><option value="">En salle ou en ligne</option>{Object.entries(MODES_FORMATION).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
            <Field label="Trier par"><select value={tri} onChange={(e) => maj('tri', e.target.value)} className="field"><option value="date">Date de début</option><option value="places">Plus de places libres</option><option value="populaires">Les plus vues</option></select></Field>
          </div>
        )}
        <p className="text-sm font-semibold text-slate-600">{liste.length} formation{liste.length > 1 ? 's' : ''}{domaine && ` en ${domaine}`}</p>
        {!liste.length ? <Vide titre="Aucune formation pour cette recherche" texte="Essaie un autre domaine ou une autre ville. De nouvelles formations arrivent chaque semaine." /> : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{liste.map((f) => <CarteFormation key={f.id} f={f} />)}</div>
        )}
      </div>

      {/* Comment ça marche */}
      <div className="container-x mt-12">
        <h2 className="text-2xl font-extrabold tracking-tight text-night">Comment ça marche ?</h2>
        <ol className="mt-4 grid gap-3 sm:grid-cols-3">
          {[[Search, 'Choisis ta formation', 'Regarde le programme, les dates, l’adresse et le nombre de places.'], [Ticket, 'Inscris-toi gratuitement', 'Ton nom et ton numéro WhatsApp suffisent. Tu reçois un numéro d’inscription.'], [BadgeCheck, 'Le centre confirme ta place', 'Tu reçois une notification. Le jour J, présente-toi à l’adresse indiquée.']].map(([Icon, t, x], i) => (
            <li key={t} className="card relative p-5"><span className="absolute right-4 top-4 text-4xl font-extrabold text-slate-100">{i + 1}</span><span className="grid h-11 w-11 place-items-center rounded-xl bg-cta text-white"><Icon className="h-5 w-5" /></span><p className="mt-3 font-extrabold text-night">{t}</p><p className="mt-1 text-sm text-slate-600">{x}</p></li>
          ))}
        </ol>
      </div>

      {/* Pour les formateurs */}
      {moi?.role !== 'apprenant' && <AppelFormateurs lien={lienFormateur} />}
    </section>
  )
}

export function AppelFormateurs({ lien = '/espace/formation' }) {
  const { double } = useMonnaie()
  return (
    <div className="container-x mt-10">
      <div className="relative overflow-hidden rounded-3xl bg-night p-6 text-white sm:p-10">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-cta/40 blur-3xl" aria-hidden="true" />
        <div className="relative grid gap-6 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <p className="text-sm font-bold uppercase tracking-wider text-ciel">Centres de formation, formateurs</p>
            <h2 className="mt-1 text-2xl font-extrabold sm:text-3xl">Tu formes dans un domaine ? Remplis ta salle.</h2>
            <ul className="mt-4 grid gap-2 text-[15px] sm:grid-cols-2">
              {['Ta formation vue partout en RDC', 'Inscriptions reçues directement', 'Confirme les places en 1 clic', 'Liste des inscrits, présences, export'].map((p) => <li key={p} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-brand" />{p}</li>)}
            </ul>
          </div>
          <div className="rounded-2xl bg-white/10 p-5 text-center ring-1 ring-white/15">
            <p className="text-sm text-slate-300">Location de l'espace</p>
            <p className="text-3xl font-extrabold">{double(TARIFS.formation, 'USD')}</p>
            <p className="text-sm text-slate-300">par formation publiée</p>
            <Link to={lien} className="btn-cta mt-4 w-full">Publier ma formation</Link>
          </div>
        </div>
      </div>
    </div>
  )
}

// ---------- Page d'une formation ----------
export function FormationDetail() {
  const { id } = useParams()
  const db = useDB()
  const moi = useMoi()
  const nav = useNavigate()
  const [paramsDetail, setParamsDetail] = useSearchParams()
  const [inscrire, setInscrire] = useState(false)
  const [recu, setRecu] = useState(null)
  const [zoom, setZoom] = useState(null)
  const f = trouverFormation(db, id)
  useEffect(() => { if (f && f.formateurUserId !== moi?.id) compter('vuesFormation', f.id) }, [f?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const formateur = f && formateurDe(db, f)
  const proprietaire = f && moi?.id === f.formateurUserId
  // Retour après connexion : on rouvre directement le formulaire d'inscription
  useEffect(() => {
    if (paramsDetail.get('inscrire') && moi && f && !estExemple(f) && !proprietaire && !monInscription(db, f.id, moi.id) && etatFormation(db, f).ouverte) setInscrire(true)
    if (paramsDetail.get('inscrire')) { const p = new URLSearchParams(paramsDetail); p.delete('inscrire'); setParamsDetail(p, { replace: true }) }
  }, [moi?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!f || (!proprietaire && (!['publiee', 'pause'].includes(f.statut) || formateur?.banni || estMasque('formation', f.id)))) return <NotFound />
  const et = etatFormation(db, f)
  const dom = domaineFormation(f.domaine)
  const insc = monInscription(db, f.id, moi?.id)
  const autres = db.formations.filter((x) => x.formateurUserId === f.formateurUserId && x.id !== f.id && x.statut === 'publiee' && etatFormation(db, x).cle !== 'terminee')
  const photos = TYPES_PHOTOS_FORMATION.filter((t) => f.photos?.[t.cle])
  const carte = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([f.adresse, f.commune, f.ville, 'RDC'].filter(Boolean).join(', '))}`
  const partager = `Formation gratuite sur MokeeWork : ${f.titre} (${f.organisme}), début le ${jourCourt(f.dateDebut)}. Inscris-toi : ${lienFormation(f)}`
  const messagePartage = `🎓 Formation gratuite sur MokeeWork : ${f.titre} – ${f.organisme}, ${lieuTexte(f)}. Début le ${jourCourt(f.dateDebut)}. Inscris-toi ici :`
  function cliquerInscrire() {
    if (estExemple(f)) return indisponible('formation')
    if (!moi) return exigerCompte(nav, `/formation/${f.id}?inscrire=1`)
    setInscrire(true)
  }

  const infos = [
    [CalendarDays, 'Début', jourLong(f.dateDebut)],
    [CalendarDays, 'Fin', jourLong(f.dateFin || f.dateDebut)],
    [Clock, 'Horaires', f.horaires],
    [BookOpenCheck, 'Durée', f.dureeTexte || '—'],
    [GraduationCap, 'Niveau', f.niveau],
    [Languages, 'Langue', f.langue],
    [Laptop, 'Format', MODES_FORMATION[f.mode]],
    [Award, 'À la fin', f.certificat ? (f.certificatTexte || 'Attestation de formation') : 'Pas d’attestation'],
  ]

  return (
    <section className="bg-slate-50 pb-28">
      <div className="relative">
        <PhotoFormation f={f} w={1400} className="aspect-[16/9] max-h-[380px] w-full sm:aspect-[16/7]" />
        <div className="absolute inset-0 bg-gradient-to-t from-night via-night/40 to-transparent" />
        <div className="container-x absolute inset-x-0 bottom-0 pb-5 text-white">
          <div className="flex flex-wrap gap-2">
            <span className={`chip ${et.cls}`}>{et.label}</span>
            <span className="chip bg-white/90 text-night"><dom.icon className="h-3.5 w-3.5" /> {f.domaine}</span>
          </div>
          <h1 className="mt-2 max-w-3xl text-2xl font-extrabold leading-tight sm:text-4xl">{f.titre}</h1>
          <p className="mt-1 flex items-center gap-1 text-sm font-semibold text-white/90"><Building2 className="h-4 w-4" /> {f.organisme}</p>
        </div>
      </div>

      <div className="container-x mt-4 grid max-w-5xl grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div className="min-w-0 space-y-4">
          {proprietaire && f.statut !== 'publiee' && <p className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">Aperçu : cette formation n'est pas encore visible par le public ({f.statut === 'attente_paiement' ? 'paiement en attente' : f.statut}).</p>}
          {insc && <MonInscription insc={insc} f={f} />}

          <div className="card p-5">
            <div className="flex items-center gap-3 rounded-2xl bg-brand-50 p-3 text-brand-600"><Gift className="h-6 w-6 shrink-0" /><p className="text-sm"><b className="block text-base">Inscription gratuite</b>Tu ne paies rien pour t'inscrire sur MokeeWork.</p></div>
            <p className="mt-4 text-[17px] font-semibold leading-relaxed text-night">{f.resume}</p>
            <dl className="mt-4 grid grid-cols-2 gap-3">
              {infos.map(([Icon, l, v]) => (
                <div key={l} className="min-w-0 break-words rounded-xl bg-slate-50 p-3"><dt className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500"><Icon className="h-3.5 w-3.5" /> {l}</dt><dd className="mt-1 text-[15px] font-semibold first-letter:uppercase text-night">{v}</dd></div>
              ))}
            </dl>
            <div className="mt-4"><BarrePlaces et={et} places={f.places} /></div>
          </div>

          <BlocPartage lien={lienFormation(f)} message={messagePartage} qr={proprietaire} nomFichier={`qr-${f.slug || f.id}`}
            titre={proprietaire ? 'Le lien de ta formation' : 'Invite tes amis'}
            aide={proprietaire ? 'Ce lien ne change jamais. Publie-le sur WhatsApp, Facebook, TikTok, Instagram : les gens arrivent directement ici et s’inscrivent.' : 'Envoie ce lien à tes amis : ils arrivent directement sur cette formation et peuvent s’inscrire gratuitement.'} />

          <div className="card p-5">
            <h2 className="text-lg font-extrabold">Ce que tu vas apprendre</h2>
            <ol className="mt-4 space-y-0">
              {f.programme.map((m, i) => (
                <li key={i} className="relative flex gap-3 pb-5 last:pb-0">
                  {i < f.programme.length - 1 && <span className="absolute left-[15px] top-8 h-[calc(100%-2rem)] w-0.5 bg-slate-200" aria-hidden="true" />}
                  <span className="relative grid h-8 w-8 shrink-0 place-items-center rounded-full bg-cta text-sm font-extrabold text-white">{i + 1}</span>
                  <div className="pt-1"><p className="font-bold text-night">{m.titre}</p>{m.detail && <p className="text-sm text-slate-600">{m.detail}</p>}</div>
                </li>
              ))}
            </ol>
          </div>

          <div className="card p-5">
            <h2 className="text-lg font-extrabold">La formation</h2>
            <p className="mt-2 whitespace-pre-wrap text-[16px] leading-relaxed text-slate-700">{f.description}</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {[['Pour qui ?', f.publicCible], ['Conditions', f.prerequis], ['À apporter', f.aApporter]].filter(([, v]) => v).map(([t, v]) => (
                <div key={t} className="rounded-xl bg-slate-50 p-3"><p className="text-sm font-extrabold text-night">{t}</p><p className="mt-1 text-sm text-slate-700">{v}</p></div>
              ))}
            </div>
          </div>

          {photos.length > 0 && (
            <div className="card p-5">
              <h2 className="text-lg font-extrabold">En images</h2>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {photos.map((t, i) => (
                  <button key={t.cle} onClick={() => setZoom(i)} className="overflow-hidden rounded-xl bg-slate-100 text-left">
                    <ImageStockee cle={f.photos[t.cle]} alt={t.label} className="aspect-[4/3] w-full" />
                    <span className="block px-2 py-1.5 text-xs font-bold text-slate-700">{t.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <aside className="min-w-0 space-y-4 lg:sticky lg:top-20">
          <div className="card space-y-3 p-5">
            <h2 className="text-lg font-extrabold">Où ?</h2>
            {f.mode === 'en_ligne' ? <p className="text-slate-700">Formation en ligne. Le lien de connexion est envoyé aux inscrits confirmés.</p> : (
              <>
                <p className="flex gap-2 text-[15px] text-slate-700"><MapPin className="mt-0.5 h-5 w-5 shrink-0 text-cta" /><span><b className="block text-night">{f.adresse}</b>{f.commune}, {f.ville}{f.repere && <span className="block text-sm text-slate-500">Repère : {f.repere}</span>}</span></p>
                <a href={carte} target="_blank" rel="noopener noreferrer" className="btn-ghost w-full"><Navigation className="h-4 w-4" /> Voir sur la carte</a>
              </>
            )}
          </div>
          <div className="card space-y-3 p-5">
            <h2 className="text-lg font-extrabold">Le formateur</h2>
            <div className="flex items-center gap-3">
              {formateur?.photo ? <img src={formateur.photo} alt="" className="h-12 w-12 rounded-xl object-cover" /> : <span className="grid h-12 w-12 place-items-center rounded-xl bg-night text-white"><Building2 className="h-6 w-6" /></span>}
              <div className="min-w-0"><p className="font-extrabold text-night">{f.organisme}</p><p className="text-sm text-slate-600">{formateur?.nom}{formateur?.formateur?.annees ? ` · ${formateur.formateur.annees} ans d'expérience` : ''}</p></div>
            </div>
            {formateur?.description && <p className="text-sm text-slate-700">{formateur.description}</p>}
            <div className="grid grid-cols-2 gap-2">
              <a href={waLink(f.telephone, `Bonjour ${f.organisme}, j'ai vu votre formation « ${f.titre} » sur MokeeWork. J'aimerais avoir plus d'informations.`)} target="_blank" rel="noopener noreferrer" className="btn-wa !py-2.5 text-sm"><WhatsAppIcon className="h-4 w-4" /> WhatsApp</a>
              <a href={telLink(f.telephone)} className="btn-ghost !py-2.5 text-sm"><Phone className="h-4 w-4" /> Appeler</a>
            </div>
            {!proprietaire && <BoutonDiscuter genre="formation" cibleId={f.id} proUserId={f.formateurUserId} proNom={f.organisme} sujet={f.titre} lien={`/formation/${f.slug || f.id}`} telephone={f.telephone} className="btn-ghost w-full !py-2.5 text-sm" />}
          </div>
          {autres.length > 0 && (
            <div className="card p-5">
              <h2 className="font-extrabold">Du même centre</h2>
              <ul className="mt-2 space-y-2">{autres.map((x) => <li key={x.id}><Link to={`/formation/${x.id}`} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 p-3 text-sm font-semibold text-night"><span className="min-w-0 truncate">{x.titre}</span><ArrowRight className="h-4 w-4 shrink-0 text-cta" /></Link></li>)}</ul>
            </div>
          )}
          <p className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" /> L'inscription sur MokeeWork est gratuite. Si quelqu'un te demande de l'argent pour t'inscrire, signale-le à {SITE.email}.</p>
          <Reactions type="formation" pubId={f.id} auteurId={f.formateurUserId} message={proprietaire ? `${MESSAGES_PARTAGE.formation} : ${f.titre}` : `Découvre cette formation sur MokeeWork : ${f.titre}`} />
          {!proprietaire && <SignalerBloquer cible="formation" cibleId={f.id} nom={`la formation « ${f.titre} »`} />}
        </aside>
      </div>

      {/* Barre d'action fixe */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 p-3 backdrop-blur" style={{ paddingBottom: 'max(.75rem, env(safe-area-inset-bottom))' }}>
        <div className="container-x grid max-w-3xl grid-cols-[auto_1fr] gap-2 !px-0">
          <a href={waLink('', partager)} target="_blank" rel="noopener noreferrer" className="btn-ghost !px-4" aria-label="Partager la formation"><Share2 className="h-5 w-5" /></a>
          {proprietaire ? <Link to="/compte?onglet=inscrits" className="btn bg-night text-white"><Users className="h-5 w-5" /> C'est ta formation · Voir les inscrits</Link>
            : insc ? <span className="btn bg-brand-50 text-brand-600"><CheckCircle2 className="h-5 w-5" /> Tu es inscrit(e) · {insc.numero}</span>
            : et.ouverte ? <button onClick={cliquerInscrire} className="btn-cta !py-3.5 text-base"><Ticket className="h-5 w-5" /> M'inscrire gratuitement</button>
            : <span className="btn bg-slate-100 text-slate-500">{et.cle === 'complet' ? 'Complet : plus de place' : et.cle === 'en_cours' ? 'Formation déjà commencée' : 'Inscriptions fermées'}</span>}
        </div>
      </div>

      {inscrire && <ModalInscription f={f} onClose={() => setInscrire(false)} onOk={(i) => { setInscrire(false); setRecu(i) }} />}
      {recu && <ModalRecu i={recu} f={f} onClose={() => setRecu(null)} />}
      {zoom != null && (
        <div className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-black/90 p-4" onClick={() => setZoom(null)} role="dialog" aria-modal="true">
          <button className="absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white" aria-label="Fermer"><X /></button>
          <div className="w-full max-w-3xl overflow-hidden rounded-2xl" onClick={(e) => e.stopPropagation()}>
            <ImageStockee cle={f.photos[photos[zoom].cle]} alt={photos[zoom].label} className="max-h-[75vh] w-full !object-contain" />
            <p className="bg-black/60 px-4 py-3 text-center text-sm font-semibold text-white">{photos[zoom].label}</p>
          </div>
        </div>
      )}
    </section>
  )
}

function MonInscription({ insc, f }) {
  const [annuler, setAnnuler] = useState(false)
  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between gap-3 bg-brand p-4 text-white">
        <div><p className="text-sm text-white/80">Mon inscription</p><p className="font-mono text-lg font-extrabold">{insc.numero}</p></div>
        <Ticket className="h-8 w-8" />
      </div>
      <div className="space-y-2 p-4">
        <Badge s={insc.statut} map={STATUTS_INSCRIPTION} />
        <p className="text-sm text-slate-700">{insc.statut === 'confirme' ? `Ta place est confirmée. Rendez-vous le ${jourLong(f.dateDebut)} : ${f.horaires}.` : 'Le centre va confirmer ta place. Tu recevras une notification.'}</p>
        {insc.reponse && <p className="rounded-xl bg-slate-50 p-3 text-sm">Message du centre : « {insc.reponse} »</p>}
        {!annuler ? <button onClick={() => setAnnuler(true)} className="text-sm font-semibold text-rouge">Annuler mon inscription</button> : (
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-rouge-50 p-3 text-sm text-rouge-700">
            <span className="flex-1">Libérer ta place pour quelqu'un d'autre ?</span>
            <button onClick={() => setAnnuler(false)} className="btn-ghost !px-3 !py-1.5 text-xs">Non</button>
            <button onClick={async () => { await annulerInscriptionFormation(insc.id); toast('Inscription annulée') }} className="btn bg-rouge !px-3 !py-1.5 text-xs text-white">Oui, annuler</button>
          </div>
        )}
      </div>
    </div>
  )
}

function ModalInscription({ f, onClose, onOk }) {
  const moi = useMoi()
  const [erreur, setErreur] = useState('')
  const [envoi, setEnvoi] = useState(false)
  async function envoyer(ev) {
    ev.preventDefault()
    const v = Object.fromEntries(new FormData(ev.currentTarget))
    setErreur(''); setEnvoi(true)
    try { onOk(await inscrireFormation(f.id, v)) } catch (x) { setErreur(x.message) }
    setEnvoi(false)
  }
  return (
    <Modal titre="M'inscrire à la formation" onClose={onClose}>
      <form onSubmit={envoyer} className="space-y-3">
        <div className="flex gap-3 rounded-xl bg-slate-50 p-3">
          <PhotoFormation f={f} w={200} className="h-14 w-14 shrink-0 rounded-lg" />
          <div className="min-w-0 text-sm"><b className="block leading-snug text-night">{f.titre}</b><span className="text-slate-600">Début le {jourCourt(f.dateDebut)} · {lieuTexte(f)}</span></div>
        </div>
        <Field label="Nom complet"><input name="nom" required minLength={3} defaultValue={moi?.nom || ''} className="field" autoComplete="name" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="WhatsApp"><input name="telephone" required type="tel" inputMode="tel" defaultValue={moi?.telephone ? afficherTel(moi.telephone) : ''} className="field" placeholder="081 234 5678" /></Field>
          <Field label="Commune"><input name="commune" defaultValue={moi?.quartier || ''} className="field" list="communes-rdc" /></Field>
        </div>
        <Field label="Niveau d'études"><select name="niveau" defaultValue={moi?.apprenant?.niveau || ''} className="field"><option value="">—</option>{NIVEAUX_ETUDES.map((n) => <option key={n}>{n}</option>)}</select></Field>
        <Field label="Pourquoi veux-tu suivre cette formation ? (facultatif)"><textarea name="motivation" rows={3} className="field resize-none" placeholder="Ex : Je veux ouvrir mon propre atelier de couture." /></Field>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" required className="mt-0.5 h-5 w-5 accent-[#10B981]" /> Je m'engage à venir ou à prévenir le centre si je ne peux plus.</label>
        <p className="flex items-center gap-2 rounded-xl bg-brand-50 p-3 text-sm font-semibold text-brand-600"><Gift className="h-4 w-4 shrink-0" /> C'est gratuit : tu ne paies rien sur MokeeWork.</p>
        <ErrorBox message={erreur} />
        <button disabled={envoi} className="btn-cta w-full !py-4 text-base">{envoi ? <Loader2 className="h-5 w-5 animate-spin" /> : <Ticket className="h-5 w-5" />} Confirmer mon inscription</button>
        <datalist id="communes-rdc">{QUARTIERS.map((q) => <option key={q} value={q} />)}</datalist>
      </form>
    </Modal>
  )
}

function ModalRecu({ i, f, onClose }) {
  return (
    <Modal titre="Inscription enregistrée" onClose={onClose}>
      <div className="space-y-4 text-center">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-brand text-white"><CheckCircle2 className="h-9 w-9" /></span>
        <div><p className="text-xl font-extrabold text-night">Bravo {i.nom.split(' ')[0]} !</p><p className="text-slate-600">Tu es inscrit(e). {f.organisme} va confirmer ta place.</p></div>
        <div className="rounded-2xl border-2 border-dashed border-slate-200 p-4 text-left text-sm">
          <p className="text-xs font-bold uppercase text-slate-500">Numéro d'inscription</p>
          <p className="font-mono text-2xl font-extrabold text-night">{i.numero}</p>
          <ul className="mt-3 space-y-1.5 text-slate-700">
            <li className="flex gap-2"><BookOpenCheck className="h-4 w-4 shrink-0 text-cta" /> {f.titre}</li>
            <li className="flex gap-2"><CalendarDays className="h-4 w-4 shrink-0 text-cta" /> {jourLong(f.dateDebut)} · {f.horaires}</li>
            <li className="flex gap-2"><MapPin className="h-4 w-4 shrink-0 text-cta" /> {f.mode === 'en_ligne' ? 'En ligne' : `${f.adresse}, ${f.commune}, ${f.ville}`}</li>
          </ul>
        </div>
        <a href={waLink(f.telephone, `Bonjour ${f.organisme}, je viens de m'inscrire sur MokeeWork à la formation « ${f.titre} » (inscription ${i.numero}). Mon nom : ${i.nom}.`)} target="_blank" rel="noopener noreferrer" className="btn-wa w-full"><WhatsAppIcon className="h-5 w-5" /> Prévenir le centre sur WhatsApp</a>
        <Link to="/compte?onglet=mesformations" className="btn-ghost w-full">Mes formations</Link>
      </div>
    </Modal>
  )
}

// ---------- Publier (ou modifier) une formation ----------
const vierge = (moi) => ({ titre: '', domaine: moi?.formateur?.domaines?.[0] || '', niveau: 'Débutant', resume: '', description: '', programme: [{ titre: '', detail: '' }, { titre: '', detail: '' }, { titre: '', detail: '' }],
  publicCible: '', prerequis: '', aApporter: '', langue: 'Français, Lingala', certificat: true, certificatTexte: 'Attestation de fin de formation',
  dateDebut: '', dateFin: '', horaires: '', dureeTexte: '', mode: 'presentiel', ville: moi?.formateur?.ville || 'Kinshasa', commune: moi?.quartier || '', adresse: '', repere: '', lienEnLigne: '',
  places: 20, telephone: moi?.telephone ? afficherTel(moi.telephone) : '', email: moi?.email || '', photos: {} })

export function PublierFormation() {
  const db = useDB()
  const moi = useMoi()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const idModif = params.get('modifier')
  const existante = idModif ? trouverFormation(db, idModif) : null
  const [f, setF] = useState(() => existante ? { ...structuredClone(existante), telephone: afficherTel(existante.telephone) } : vierge(moi))
  const [erreur, setErreur] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const { double } = useMonnaie()
  if (!moi) return <Navigate to="/bienvenue?suite=/formations/publier" replace />
  if (moi.role !== 'formateur') return <Navigate to="/espace/formation" replace />
  if (idModif && (!existante || existante.formateurUserId !== moi.id)) return <NotFound />
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))
  const majModule = (i, k, v) => set('programme', f.programme.map((m, j) => (j === i ? { ...m, [k]: v } : m)))
  const aujourdhui = new Date().toISOString().slice(0, 10)

  async function envoyer(ev) {
    ev.preventDefault()
    setErreur('')
    if (!f.photos?.couverture && !existante?.photo) { setErreur('Ajoute au moins la photo de la salle ou de l’atelier.'); window.scrollTo({ top: 0, behavior: 'smooth' }); return }
    setEnvoi(true)
    try {
      if (existante) { await modifierFormation(existante.id, f); toast('Formation modifiée. Les inscrits sont prévenus si la date ou le lieu change.'); nav('/compte?onglet=formations') }
      else { const x = await publierFormation(f); toast('Formation enregistrée. Dernière étape : le paiement.'); nav(`/paiement?objet=formation&ref=${x.id}`) }
    } catch (x) { setErreur(x.message); window.scrollTo({ top: 0, behavior: 'smooth' }) }
    setEnvoi(false)
  }

  const Bloc = ({ n, titre, children }) => (
    <fieldset className="card space-y-4 p-5">
      <legend className="sr-only">{titre}</legend>
      <p className="flex items-center gap-2 text-lg font-extrabold"><span className="grid h-7 w-7 place-items-center rounded-full bg-cta text-sm text-white">{n}</span>{titre}</p>
      {children}
    </fieldset>
  )

  return (
    <section className="bg-slate-50 pb-16">
      <div className="bg-night pb-16 pt-6 text-white">
        <div className="container-x max-w-2xl">
          <p className="text-sm text-slate-300">{moi.formateur?.organisme}</p>
          <h1 className="text-3xl font-extrabold tracking-tight">{existante ? 'Modifier ma formation' : 'Publier une formation'}</h1>
          <p className="mt-1 text-slate-300">{existante ? 'Les inscrits sont prévenus si la date, l’heure ou le lieu changent.' : `Remplis tout : plus ton annonce est claire, plus tu as d'inscrits. Publication : ${double(TARIFS.formation, 'USD')}.`}</p>
        </div>
      </div>
      <form onSubmit={envoyer} className="container-x -mt-10 max-w-2xl space-y-4">
        <ErrorBox message={erreur} />
        {Bloc({ n: 1, titre: 'La formation', children: (<>
          <Field label="Titre de la formation"><input value={f.titre} onChange={(e) => set('titre', e.target.value)} required className="field" placeholder="Ex : Bureautique complète : Word, Excel et PowerPoint" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Domaine"><select value={f.domaine} onChange={(e) => set('domaine', e.target.value)} required className="field"><option value="" disabled>Choisis</option>{DOMAINES_FORMATION.map((d) => <option key={d.nom}>{d.nom}</option>)}</select></Field>
            <Field label="Niveau"><select value={f.niveau} onChange={(e) => set('niveau', e.target.value)} className="field">{NIVEAUX_FORMATION.map((n) => <option key={n}>{n}</option>)}</select></Field>
          </div>
          <Field label="Résumé en une phrase" hint="Affiché sur la carte de la formation"><input value={f.resume} onChange={(e) => set('resume', e.target.value)} required maxLength={140} className="field" placeholder="Ex : Apprends à utiliser un ordinateur pour le bureau." /></Field>
          <Field label="Description complète"><textarea value={f.description} onChange={(e) => set('description', e.target.value)} required rows={5} className="field resize-none" placeholder="Comment se passe la formation, ce que l'apprenant saura faire à la fin, la méthode (pratique, théorie)…" /></Field>
        </>) })}

        {Bloc({ n: 2, titre: 'Le programme', children: (<>
          <p className="text-sm text-slate-600">Les grandes étapes, dans l'ordre.</p>
          <ol className="space-y-2">
            {f.programme.map((m, i) => (
              <li key={i} className="flex gap-2 rounded-xl bg-slate-50 p-2">
                <span className="mt-2 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-night text-xs font-bold text-white">{i + 1}</span>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <input value={m.titre} onChange={(e) => majModule(i, 'titre', e.target.value)} className="field !py-2" placeholder="Titre de l'étape" aria-label={`Étape ${i + 1}`} />
                  <input value={m.detail} onChange={(e) => majModule(i, 'detail', e.target.value)} className="field !py-2 text-sm" placeholder="Ce qu'on y apprend (facultatif)" aria-label={`Détail de l'étape ${i + 1}`} />
                </div>
                {f.programme.length > 1 && <button type="button" onClick={() => set('programme', f.programme.filter((_, j) => j !== i))} className="grid h-9 w-9 shrink-0 place-items-center text-rouge" aria-label="Retirer l'étape"><Trash2 className="h-4 w-4" /></button>}
              </li>
            ))}
          </ol>
          {f.programme.length < 15 && <button type="button" onClick={() => set('programme', [...f.programme, { titre: '', detail: '' }])} className="btn-ghost !py-2 text-sm"><Plus className="h-4 w-4" /> Ajouter une étape</button>}
        </>) })}

        {Bloc({ n: 3, titre: 'Pour qui ?', children: (<>
          <Field label="Public visé"><input value={f.publicCible} onChange={(e) => set('publicCible', e.target.value)} className="field" placeholder="Ex : Jeunes diplômés, mamans, commerçants…" /></Field>
          <Field label="Conditions pour s'inscrire"><input value={f.prerequis} onChange={(e) => set('prerequis', e.target.value)} className="field" placeholder="Ex : Savoir lire et écrire. Avoir 17 ans." /></Field>
          <Field label="À apporter"><input value={f.aApporter} onChange={(e) => set('aApporter', e.target.value)} className="field" placeholder="Ex : Un cahier, un stylo, une clé USB" /></Field>
          <Field label="Langue(s)"><input value={f.langue} onChange={(e) => set('langue', e.target.value)} className="field" /></Field>
          <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={f.certificat} onChange={(e) => set('certificat', e.target.checked)} className="h-5 w-5 accent-[#10B981]" /> Une attestation ou un certificat est remis à la fin</label>
          {f.certificat && <Field label="Nom du document remis"><input value={f.certificatTexte} onChange={(e) => set('certificatTexte', e.target.value)} className="field" /></Field>}
        </>) })}

        {Bloc({ n: 4, titre: 'Dates et horaires', children: (<>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Date de début"><input type="date" value={f.dateDebut} min={existante ? undefined : aujourdhui} onChange={(e) => set('dateDebut', e.target.value)} required className="field" /></Field>
            <Field label="Date de fin"><input type="date" value={f.dateFin} min={f.dateDebut || aujourdhui} onChange={(e) => set('dateFin', e.target.value)} className="field" /></Field>
          </div>
          <Field label="Jours et heures"><input value={f.horaires} onChange={(e) => set('horaires', e.target.value)} required className="field" placeholder="Ex : Lundi, mercredi et vendredi · 9 h – 12 h" /></Field>
          <Field label="Durée totale"><input value={f.dureeTexte} onChange={(e) => set('dureeTexte', e.target.value)} className="field" placeholder="Ex : 6 semaines · 54 heures" /></Field>
        </>) })}

        {Bloc({ n: 5, titre: 'Le lieu', children: (<>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Format">
            {Object.entries(MODES_FORMATION).map(([k, v]) => <button type="button" key={k} onClick={() => set('mode', k)} aria-pressed={f.mode === k} className={`rounded-xl px-2 py-3 text-sm font-bold ring-1 ${f.mode === k ? 'bg-night text-white ring-night' : 'bg-white text-slate-700 ring-slate-200'}`}>{v}</button>)}
          </div>
          {f.mode !== 'en_ligne' && (<>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Ville"><select value={f.ville} onChange={(e) => set('ville', e.target.value)} className="field">{VILLES.map((v) => <option key={v}>{v}</option>)}</select></Field>
              <Field label="Commune"><input value={f.commune} onChange={(e) => set('commune', e.target.value)} required list="communes-form" className="field" placeholder="Ex : Gombe" /></Field>
            </div>
            <Field label="Adresse complète"><input value={f.adresse} onChange={(e) => set('adresse', e.target.value)} required className="field" placeholder="Ex : Avenue de la Justice n° 45, 2e étage" /></Field>
            <Field label="Point de repère"><input value={f.repere} onChange={(e) => set('repere', e.target.value)} className="field" placeholder="Ex : En face de la station Total" /></Field>
            <datalist id="communes-form">{QUARTIERS.map((q) => <option key={q} value={q} />)}</datalist>
          </>)}
          {f.mode !== 'presentiel' && <Field label="Plateforme en ligne" hint="Envoyée seulement aux inscrits confirmés"><input value={f.lienEnLigne} onChange={(e) => set('lienEnLigne', e.target.value)} className="field" placeholder="Ex : Google Meet, Zoom, WhatsApp" /></Field>}
        </>) })}

        {Bloc({ n: 6, titre: 'Places et contact', children: (<>
          <Field label="Nombre de places"><input type="number" min={1} max={1000} value={f.places} onChange={(e) => set('places', e.target.value)} required className="field" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="WhatsApp du centre"><input type="tel" value={f.telephone} onChange={(e) => set('telephone', e.target.value)} required className="field" placeholder="081 234 5678" /></Field>
            <Field label="E-mail"><input type="email" value={f.email} onChange={(e) => set('email', e.target.value)} className="field" /></Field>
          </div>
        </>) })}

        {Bloc({ n: 7, titre: 'Photos', children: (
          <EditeurPhotosEntreprise valeur={f.photos} onChange={(v) => set('photos', v)} types={TYPES_PHOTOS_FORMATION}
            intro={<>Une vraie photo de ta salle ou de ton atelier est <b>obligatoire</b>. Les autres rassurent les apprenants et donnent envie de venir.</>} />
        ) })}

        <div className="card flex items-center gap-3 p-4">
          <PenLine className="h-6 w-6 shrink-0 text-cta" />
          <p className="text-sm text-slate-700">{existante ? 'Tes changements sont visibles tout de suite.' : <>Après l'envoi : paiement de <b>{double(TARIFS.formation, 'USD')}</b> (Mobile Money) et ta formation est en ligne jusqu'à sa date de fin. Les apprenants s'inscrivent gratuitement.</>}</p>
        </div>
        <button disabled={envoi} className="btn-cta w-full !py-4 text-base">{envoi && <Loader2 className="h-5 w-5 animate-spin" />} {existante ? 'Enregistrer les modifications' : 'Continuer vers le paiement'}</button>
        {existante && <Link to={`/formation/${existante.id}`} className="flex items-center justify-center gap-1 py-2 text-sm font-semibold text-slate-600"><Eye className="h-4 w-4" /> Voir la page</Link>}
      </form>
    </section>
  )
}
