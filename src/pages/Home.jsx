import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Search, MapPin, ArrowRight, BadgeCheck, Tags, ShieldCheck, Hammer, Briefcase, CheckCircle2 } from 'lucide-react'
import ArtisanCard from '../components/ArtisanCard'
import JobCard from '../components/JobCard'
import ApplyModal from '../components/ApplyModal'
import Img from '../components/Img'
import { WhatsAppIcon } from '../components/Icons'
import { ARTISANS } from '../data/artisans'
import { QUARTIERS, METIERS } from '../data/referentiels'

import { useDB, useMoi } from '../services/db'
import { artisansVisibles, emploisPublies } from '../services/selectors'
import { useMonnaie } from '../lib/monnaie'
import { TARIFS } from '../config'

export default function Home() {
  const [job, setJob] = useState(null)
  // Données vivantes : notes mises à jour, profils Premium en premier, nouvelles offres publiées
  const db = useDB()
  const moi = useMoi()
  const populaires = artisansVisibles(db, moi?.id).filter((a) => a.populaire || a.premium)
    .sort((a, b) => Number(b.premium) - Number(a.premium) || b.note - a.note || b.avis - a.avis).slice(0, 6)
  const dernieres = emploisPublies(db).sort((a, b) => a.joursDepuis - b.joursDepuis).slice(0, 6)
  // Chaque espace ne voit que ce qui le concerne : candidat = offres, client = artisans, pros = tout
  const voitArtisans = moi?.role !== 'candidat'
  const voitEmplois = moi?.role !== 'client'
  return (
    <>
      <Hero voitArtisans={voitArtisans} />
      {voitArtisans && <Section
        titre="Artisans populaires"
        sousTitre="Les mieux notés par les Congolais cette semaine"
        lien={{ to: '/artisans', label: 'Tous les artisans' }}
      >
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {populaires.map((a) => <ArtisanCard key={a.id} a={a} />)}
        </div>
      </Section>}

      {voitEmplois && <Section
        titre="Dernières offres d'emploi"
        sousTitre="Des entreprises congolaises recrutent maintenant"
        lien={{ to: '/emplois', label: 'Toutes les offres' }}
        gris
      >
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {dernieres.map((e) => <JobCard key={e.id} e={e} onApply={setJob} />)}
        </div>
      </Section>}

      <CommentCaMarche />
      <Pourquoi />
      <AppelPublier />
      {job && <ApplyModal job={job} onClose={() => setJob(null)} />}
    </>
  )
}

function Hero({ voitArtisans }) {
  const navigate = useNavigate()
  const modeEmploi = !voitArtisans // un candidat cherche des offres
  const [q, setQ] = useState('')
  const [quartier, setQuartier] = useState('')

  function chercher(e) {
    e.preventDefault()
    const p = new URLSearchParams()
    if (q.trim()) p.set('q', q.trim())
    if (quartier) p.set('quartier', quartier)
    navigate(`${modeEmploi ? '/emplois' : '/artisans'}${p.toString() ? `?${p}` : ''}`)
  }

  return (
    <section className="relative bg-night text-white">
      {/* halos de couleur (dans leur propre calque pour ne pas couper la barre de recherche) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-cta/20 blur-3xl" />
        <div className="absolute -bottom-40 -left-24 h-96 w-96 rounded-full bg-brand/15 blur-3xl" />
      </div>

      <div className="container-x relative pb-28 pt-8 sm:pt-12 lg:pb-32">
        <span className="chip bg-white/10 text-brand ring-1 ring-white/10"><BadgeCheck className="h-3.5 w-3.5" /> Professionnels vérifiés partout en RDC</span>
        {/* Titre en deux colonnes : à gauche ceux qui cherchent, à droite ceux qui proposent */}
        <h1 className="mt-5 grid grid-cols-2 gap-x-4 text-[1.32rem] font-extrabold leading-[1.15] tracking-tight min-[400px]:text-[1.45rem] sm:gap-x-10 sm:text-4xl lg:text-[3rem]">
          <span className="flex flex-col gap-1.5 sm:gap-2">
            <span>Besoin d'un artisan ?</span>
            <span>Besoin d'un emploi ?</span>
          </span>
          <span className="flex flex-col gap-1.5 border-l border-white/15 pl-4 text-ciel sm:gap-2 sm:pl-10">
            <span>Des services à proposer ?</span>
            <span>Vous recrutez ?</span>
          </span>
        </h1>
        <p className="mt-6 font-texte text-[1.05rem] font-semibold leading-relaxed text-white/90 sm:text-lg">
          MokeeWork est la plateforme qui met en relation les Congolais avec des professionnels vérifiés et des employeurs sérieux, partout en RDC. Vous cherchez un service, un emploi ou de nouveaux clients ? MokeeWork vous trouve la bonne personne, rapidement et en toute confiance.
        </p>
      </div>

      {/* Barre de recherche centrale */}
      <div className="container-x relative -mt-20 pb-0">
        <form onSubmit={chercher} className="relative z-10 -mb-12 grid gap-2 rounded-2xl bg-white p-2.5 shadow-2xl shadow-night/30 sm:grid-cols-[1fr_220px_auto] sm:gap-0 sm:p-2">
          <label className="flex items-center gap-3 rounded-xl px-3 sm:border-r sm:border-slate-100">
            <Search className="h-5 w-5 shrink-0 text-slate-400" />
            <span className="sr-only">Que cherches-tu ?</span>
            <input value={q} onChange={(e) => setQ(e.target.value)} list={modeEmploi ? undefined : 'metiers-list'} placeholder={modeEmploi ? 'Quel poste ? Vendeur, comptable, chauffeur…' : 'Que cherches-tu ? Un métier, un nom…'} className="h-12 w-full bg-transparent text-night outline-none placeholder:text-slate-400" />
            <datalist id="metiers-list">{METIERS.map((m) => <option key={m} value={m} />)}</datalist>
          </label>
          <label className="flex items-center gap-3 rounded-xl bg-slate-50 px-3 sm:bg-transparent">
            <MapPin className="h-5 w-5 shrink-0 text-slate-400" />
            <span className="sr-only">Commune</span>
            <select value={quartier} onChange={(e) => setQuartier(e.target.value)} className="h-12 w-full cursor-pointer bg-transparent text-night outline-none">
              <option value="">Toutes les communes</option>
              {QUARTIERS.map((x) => <option key={x}>{x}</option>)}
            </select>
          </label>
          <button type="submit" className="btn-cta h-12 !px-7">Rechercher</button>
        </form>
      </div>
    </section>
  )
}

function Section({ titre, sousTitre, lien, gris, children }) {
  return (
    <section className={gris ? 'bg-slate-100/70 py-14 sm:py-20' : 'bg-slate-50 pb-14 pt-24 sm:pb-20 sm:pt-28'}>
      <div className="container-x">
        <div className="mb-7 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{titre}</h2>
            <p className="mt-1 text-slate-600">{sousTitre}</p>
          </div>
          <Link to={lien.to} className="hidden shrink-0 items-center gap-1 text-sm font-bold text-night-600 hover:text-cta sm:inline-flex">{lien.label} <ArrowRight className="h-4 w-4" /></Link>
        </div>
        {children}
        <Link to={lien.to} className="btn-ghost mt-6 w-full sm:hidden">{lien.label} <ArrowRight className="h-4 w-4" /></Link>
      </div>
    </section>
  )
}

function CommentCaMarche() {
  const etapes = [
    { n: 1, icon: Search, titre: 'Cherche', texte: 'Choisis un métier et ton quartier. Compare les notes, les prix et les avis.' },
    { n: 2, icon: WhatsAppIcon, titre: 'Contacte sur WhatsApp', texte: "Un clic et tu discutes directement avec l'artisan. Pas d'intermédiaire." },
    { n: 3, icon: CheckCircle2, titre: 'Travail fait', texte: 'Le travail est fait au prix convenu. Laisse un avis pour aider les autres Congolais.' },
  ]
  return (
    <section className="bg-night py-16 text-white sm:py-20">
      <div className="container-x">
        <h2 className="text-center text-2xl font-extrabold tracking-tight sm:text-3xl">Comment ça marche</h2>
        <p className="mt-2 text-center text-slate-400">Trois étapes, quelques minutes.</p>
        <ol className="mt-10 grid gap-5 md:grid-cols-3">
          {etapes.map(({ n, icon: Icon, titre, texte }) => (
            <li key={n} className="relative rounded-2xl bg-night-800 p-6 ring-1 ring-white/5">
              <span className="absolute right-5 top-4 text-5xl font-extrabold text-white/5">{n}</span>
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-brand/15 text-brand"><Icon className="h-6 w-6" /></span>
              <h3 className="mt-4 text-lg font-bold">{n}. {titre}</h3>
              <p className="mt-1.5 text-slate-400">{texte}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

function Pourquoi() {
  const items = [
    { icon: BadgeCheck, titre: 'Artisans vérifiés', texte: "Nous vérifions la pièce d'identité, le numéro de téléphone et les références de chaque artisan avant d'afficher le badge vert." },
    { icon: Tags, titre: 'Prix clairs', texte: 'Chaque profil affiche ses prix en francs congolais. Tu sais combien tu vas payer avant d’appeler.' },
    { icon: ShieldCheck, titre: 'Paiement sécurisé', texte: 'Les abonnements et publications se paient par M-Pesa, Orange Money ou Airtel Money, avec une référence et un reçu.' },
  ]
  return (
    <section className="bg-white py-16 sm:py-20">
      <div className="container-x">
        <h2 className="text-center text-2xl font-extrabold tracking-tight sm:text-3xl">Pourquoi MokeeWork ?</h2>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {items.map(({ icon: Icon, titre, texte }) => (
            <div key={titre} className="rounded-2xl bg-slate-50 p-6 ring-1 ring-slate-100">
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-brand text-white"><Icon className="h-6 w-6" /></span>
              <h3 className="mt-4 text-lg font-bold">{titre}</h3>
              <p className="mt-1.5 text-slate-600">{texte}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function AppelPublier() {
  const { double } = useMonnaie()
  return (
    <section className="bg-slate-50 py-14 sm:py-20">
      <div className="container-x">
        <div className="grid gap-6 overflow-hidden rounded-3xl bg-night p-7 text-white sm:p-10 md:grid-cols-2 md:items-center">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Tu es artisan ou tu recrutes ?</h2>
            <p className="mt-2 text-slate-300">Artisans : sois en haut des résultats dans ta commune pour {double(TARIFS.artisanMensuel, 'USD')} par mois. Entreprises : publie ton offre pour {double(TARIFS.offreEmploi, 'USD')}.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 md:justify-self-end">
            <Link to="/publier" className="btn-cta !py-4">Publier mon profil</Link>
            <Link to="/publier?onglet=entreprise" className="btn !bg-white/10 !py-4 text-white ring-1 ring-white/20 hover:!bg-white/15">Publier une offre</Link>
          </div>
        </div>
      </div>
    </section>
  )
}
