import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { MessageCircle, Search, MapPin, ArrowRight, BadgeCheck, Tags, ShieldCheck, Hammer, Briefcase, CheckCircle2, Wrench, Zap, Car, Scissors, Ruler, BrickWall, Smartphone, PaintRoller, Sparkles, Camera, Music, Truck, Flame, Snowflake, Shirt, Grid3x3, KeyRound, Laptop, ChefHat, Baby, Brush, Square, Refrigerator, Trees, PackageOpen, Flower2, Lightbulb, GraduationCap } from 'lucide-react'
import ArtisanCard from '../components/ArtisanCard'
import JobCard from '../components/JobCard'
import ApplyModal from '../components/ApplyModal'
import { BlocProduitsAccueil } from './Produits'
import Img from '../components/Img'
import FondDiaporama from '../components/FondDiaporama'
import { WhatsAppIcon } from '../components/Icons'
import { ARTISANS } from '../data/artisans'
import { QUARTIERS, METIERS } from '../data/referentiels'

import { useDB, useMoi } from '../services/db'
import { artisansVisibles, emploisPublies, entreprisePublique } from '../services/selectors'
import { ImageStockee } from '../components/Realisations'
import { CompanyLogo } from '../components/JobCard'
import { CarteFormation } from './Formations'
import { formationsVisibles, etatFormation } from '../services/selectors'
import { DOMAINES_FORMATION } from '../data/formations'
import { useMonnaie } from '../lib/monnaie'
import { TARIFS } from '../config'

export default function Home() {
  const [job, setJob] = useState(null)
  // Données vivantes : notes mises à jour, profils Premium en premier, nouvelles offres publiées
  const db = useDB()
  const moi = useMoi()
  // 8 artisans (2 rangées pleines sur grand écran) : populaires/Premium d'abord, puis les mieux notés
  const tousArtisans = artisansVisibles(db, moi?.id)
  const triArtisans = (a, b) => Number(Boolean(b.reel || b.vrai)) - Number(Boolean(a.reel || a.vrai)) || Number(b.premium) - Number(a.premium) || b.note - a.note || b.avis - a.avis
  const tete = tousArtisans.filter((a) => a.reel || a.vrai || a.populaire || a.premium).sort(triArtisans)
  const populaires = [...tete, ...tousArtisans.filter((a) => !tete.includes(a)).sort(triArtisans)].slice(0, 8)
  const dernieres = emploisPublies(db).sort((a, b) => Number(Boolean(b.reel || b.vrai)) - Number(Boolean(a.reel || a.vrai)) || a.joursDepuis - b.joursDepuis).slice(0, 8)
  // Chaque espace ne voit que ce qui le concerne : candidat = offres, client = artisans, pros = tout
  const voitArtisans = !['candidat', 'apprenant', 'formateur'].includes(moi?.role)
  const voitEmplois = !['client', 'formateur'].includes(moi?.role)
  const espaceFormation = ['apprenant', 'formateur'].includes(moi?.role)
  return (
    <>
      <Hero voitArtisans={voitArtisans} />
      {espaceFormation && <SectionFormations db={db} />}
      {voitArtisans && <Section
        titre="Artisans populaires"
        sousTitre="Les mieux notés par les Congolais cette semaine"
        lien={{ to: '/artisans', label: 'Tous les artisans' }}
      >
        <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
          {populaires.map((a) => <ArtisanCard key={a.id} a={a} />)}
        </div>
      </Section>}

      {voitEmplois && <Section
        titre="Dernières offres d'emploi"
        sousTitre="Des entreprises congolaises recrutent maintenant"
        lien={{ to: '/emplois', label: 'Toutes les offres' }}
        gris
      >
        <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
          {dernieres.map((e) => <JobCard key={e.id} e={e} onApply={setJob} />)}
        </div>
      </Section>}

      {!espaceFormation && <SectionFormations db={db} />}
      {voitArtisans && <GrilleMetiers artisans={artisansVisibles(db, moi?.id)} />}
      {voitEmplois && <EntreprisesQuiRecrutent db={db} offres={emploisPublies(db)} />}
      {(voitArtisans || !moi || moi.role === 'entreprise') && <BlocProduitsAccueil />}
      <CommentCaMarche />
      <Pourquoi />
      <Conseils voitArtisans={voitArtisans} voitEmplois={voitEmplois} />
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
    <section className="fond-nuit relative overflow-hidden text-white">
      <FondDiaporama />
      <div className="container-x relative pb-28 pt-8 sm:pt-12 lg:pb-32">
        {/* Bandeau titre façon ICDD : étiquette, grand nom espacé, citation */}
        <div className="mb-10 flex flex-col items-center text-center">
          <span className="mot-anime eyebrow max-sm:text-[10px] max-sm:tracking-[0.12em]">Artisans · Emplois · Formations · RDC</span>
          <div className="mt-6 flex w-full items-center justify-center gap-4 sm:gap-8">
            <span className="hidden h-px flex-1 max-w-[220px] bg-gradient-to-r from-transparent to-ciel/60 sm:block" />
            <p className="titre-brille titre-zoom font-titre text-5xl font-extrabold tracking-[0.18em] max-sm:text-[2.4rem] max-sm:tracking-[0.1em] sm:text-7xl lg:text-8xl">MOKEEWORK</p>
            <span className="hidden h-px flex-1 max-w-[220px] bg-gradient-to-l from-transparent to-ciel/60 sm:block" />
          </div>
          <p className="mt-5 rounded-full bg-night/80 px-5 py-2.5 text-sm ring-1 ring-white/10 sm:text-base"><span className="text-ciel">“</span> <i className="text-slate-300">Le bon professionnel,</i> <b>vérifié, près de chez vous</b> <span className="text-ciel">”</span></p>
        </div>
        <span className="chip bg-white/10 text-brand ring-1 ring-white/10"><BadgeCheck className="h-3.5 w-3.5" /> Professionnels vérifiés partout en RDC</span>
        {/* Titre en deux colonnes : à gauche ceux qui cherchent, à droite ceux qui proposent */}
        <h1 className="mt-5 grid grid-cols-2 gap-x-4 text-[1.32rem] font-extrabold leading-[1.15] tracking-tight min-[400px]:text-[1.45rem] sm:gap-x-10 sm:text-4xl lg:text-[3rem]">
          <span className="flex flex-col gap-1.5 sm:gap-2">
            <span className="mot-anime" style={{ '--d': '0.1s' }}>Besoin d'un artisan ?</span>
            <span className="mot-anime" style={{ '--d': '0.35s' }}>Besoin d'un emploi ?</span>
          </span>
          <span className="flex flex-col gap-1.5 border-l border-white/15 pl-4 sm:gap-2 sm:pl-10">
            <span className="mot-anime texte-ciel-brille" style={{ '--d': '0.6s' }}>Des services à proposer ?</span>
            <span className="mot-anime texte-ciel-brille" style={{ '--d': '0.85s' }}>Vous recrutez ?</span>
          </span>
        </h1>
        <p className="mot-anime mt-6 font-texte text-[1.05rem] font-semibold leading-relaxed text-white/90 sm:text-lg">
          MokeeWork est la plateforme qui met en relation les Congolais avec des professionnels vérifiés et des employeurs sérieux, partout en RDC. Vous cherchez un service, un emploi ou de nouveaux clients ? MokeeWork vous trouve la bonne personne, rapidement et en toute confiance.
        </p>
      </div>

      {/* Barre de recherche centrale */}
      <div className="container-x relative -mt-20 pb-0">
        <form onSubmit={chercher} className="relative z-10 -mb-12 grid gap-2 rounded-3xl bg-white p-2.5 shadow-2xl shadow-night/30 sm:grid-cols-[1fr_220px_auto] sm:gap-0 sm:p-2">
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
    <section className={`fond-clair ${gris ? 'py-3 sm:py-4' : 'pb-3 pt-16 sm:pb-4 sm:pt-20'}`}>
      <div className="container-x">
        {/* En-tête clair arrondi façon ICDD */}
        <div className="entete-section mb-7">
          <div>
            <span className="chip bg-cta-50 text-cta ring-1 ring-cta/20">✦ {sousTitre}</span>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">{titre}</h2>
          </div>
          <Link to={lien.to} className="btn-nuit shrink-0 !py-3 text-sm">{lien.label} <ArrowRight className="h-4 w-4" /></Link>
        </div>
        {children}
      </div>
    </section>
  )
}

function CommentCaMarche() {
  const etapes = [
    { n: 1, icon: Search, titre: 'Cherche', texte: 'Choisis un métier et ton quartier. Compare les notes, les réalisations et les avis.' },
    { n: 2, icon: WhatsAppIcon,titre: 'Contacte', texte: "Clique sur « Contacter » ou écris-lui dans le chat MokeeWork. Ta demande arrive chez le professionnel." },
    { n: 3, icon: CheckCircle2, titre: 'Travail fait', texte: 'Le travail est fait au prix convenu. Laisse un avis pour aider les autres Congolais.' },
  ]
  return (
    <section className="fond-clair py-3 sm:py-4">
      <div className="container-x"><div className="fond-nuit rounded-3xl p-6 text-white shadow-card sm:p-10">
        <h2 className="text-center text-2xl font-extrabold tracking-tight sm:text-3xl">Comment ça marche</h2>
        <p className="mt-2 text-center text-slate-400">Trois étapes, quelques minutes.</p>
        <ol className="mt-5 grid gap-3 sm:gap-4 md:grid-cols-3">
          {etapes.map(({ n, icon: Icon, titre, texte }) => (
            <li key={n} className="relative rounded-2xl bg-night-800 p-6 ring-1 ring-white/5">
              <span className="absolute right-5 top-4 text-5xl font-extrabold text-white/5">{n}</span>
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-brand/15 text-brand"><Icon className="h-6 w-6" /></span>
              <h3 className="mt-4 text-lg font-bold">{n}. {titre}</h3>
              <p className="mt-1.5 text-slate-400">{texte}</p>
            </li>
          ))}
        </ol>
      </div></div>
    </section>
  )
}

function Pourquoi() {
  const items = [
    { icon: BadgeCheck, titre: 'Artisans vérifiés', texte: "Nous vérifions la pièce d'identité, le numéro de téléphone et les références de chaque artisan avant d'afficher le badge vert." },
    { icon: Tags, titre: 'Devis clair', texte: 'Clique sur « Voir le devis » : le professionnel te donne un prix adapté à ton besoin, avant de commencer le travail.' },
    { icon: ShieldCheck, titre: 'Paiement sécurisé', texte: 'Les abonnements et publications se paient par M-Pesa, Orange Money ou Airtel Money, avec une référence et un reçu.' },
  ]
  return (
    <section className="fond-clair py-3 sm:py-4">
      <div className="container-x"><div className="rounded-3xl bg-white p-5 shadow-card ring-1 ring-slate-900/5 sm:p-8">
        <h2 className="text-center text-2xl font-extrabold tracking-tight sm:text-3xl">Pourquoi MokeeWork ?</h2>
        <div className="mt-5 grid gap-3 sm:gap-4 md:grid-cols-3">
          {items.map(({ icon: Icon, titre, texte }) => (
            <div key={titre} className="rounded-2xl bg-slate-50 p-6 ring-1 ring-slate-100">
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-brand text-white"><Icon className="h-6 w-6" /></span>
              <h3 className="mt-4 text-lg font-bold">{titre}</h3>
              <p className="mt-1.5 text-slate-600">{texte}</p>
            </div>
          ))}
        </div>
      </div></div>
    </section>
  )
}

function AppelPublier() {
  const { double } = useMonnaie()
  return (
    <section className="fond-clair py-3 sm:py-4">
      <div className="container-x"><div className="rounded-3xl bg-white p-5 shadow-card ring-1 ring-slate-900/5 sm:p-8">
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
      </div></div>
    </section>
  )
}

// ---------- Tous les métiers ----------
const ICONES_METIERS = { Plombier: Wrench, 'Électricien': Zap, 'Mécanicien': Car, Coiffeuse: Scissors, Menuisier: Ruler, 'Maçon': BrickWall, 'Réparateur téléphone': Smartphone, Peintre: PaintRoller, 'Femme de ménage': Sparkles, Photographe: Camera, DJ: Music, Chauffeur: Truck, Soudeur: Flame, Frigoriste: Snowflake, 'Couturière': Shirt, Carreleur: Grid3x3, Serrurier: KeyRound, Informaticien: Laptop, 'Cuisinier traiteur': ChefHat, Nounou: Baby, Maquilleuse: Brush, Vitrier: Square, 'Réparateur électroménager': Refrigerator, Jardinier: Trees, 'Déménageur': PackageOpen, 'Esthéticienne': Flower2 }
function GrilleMetiers({ artisans }) {
  const [tout, setTout] = useState(false)
  const n = (m) => artisans.filter((a) => a.metier === m).length
  const liste = [...METIERS].sort((a, b) => n(b) - n(a))
  return (
    <section className="fond-clair py-3 sm:py-4">
      <div className="container-x"><div className="rounded-3xl bg-white p-5 shadow-card ring-1 ring-slate-900/5 sm:p-8">
        <h2 className="text-2xl font-extrabold tracking-tight text-night sm:text-3xl">Tous les métiers</h2>
        <p className="mt-1 text-slate-600">Choisis un métier pour voir les artisans disponibles près de chez toi.</p>
        <ul className="mt-6 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8">
          {(tout ? liste : liste.slice(0, 16)).map((m) => {
            const Icon = ICONES_METIERS[m] || Hammer
            return (
              <li key={m}>
                <Link to={`/artisans?metier=${encodeURIComponent(m)}`} className="flex h-full flex-col items-center gap-1.5 rounded-2xl bg-slate-50 p-3 text-center ring-1 ring-slate-200 transition hover:bg-cta/5 hover:ring-cta/40">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-night text-white"><Icon className="h-5 w-5" /></span>
                  <span className="text-[13px] font-bold leading-tight text-night">{m}</span>
                  <span className="text-[11px] text-slate-500">{n(m)} artisan{n(m) > 1 ? 's' : ''}</span>
                </Link>
              </li>
            )
          })}
        </ul>
        {!tout && <button onClick={() => setTout(true)} className="btn-ghost mx-auto mt-5 flex">Voir les {METIERS.length} métiers</button>}
      </div></div>
    </section>
  )
}

// ---------- Entreprises qui recrutent ----------
function EntreprisesQuiRecrutent({ db, offres }) {
  const ids = [...new Set(offres.map((e) => e.entrepriseReelle || e.entrepriseUserId).filter(Boolean))]
  const ents = ids.map((id) => entreprisePublique(db, id)).filter((x) => x && !x.banni && x.offresEnLigne.length)
    .sort((a, b) => Number(Boolean(b.reel || b.vrai)) - Number(Boolean(a.reel || a.vrai)) || Number(b.verifiee) - Number(a.verifiee) || b.offresEnLigne.length - a.offresEnLigne.length).slice(0, 8)
  if (!ents.length) return null
  return (
    <section className="fond-clair py-3 sm:py-4">
      <div className="container-x"><div className="rounded-3xl bg-white p-5 shadow-card ring-1 ring-slate-900/5 sm:p-8">
        <h2 className="text-2xl font-extrabold tracking-tight text-night sm:text-3xl">Entreprises qui recrutent</h2>
        <p className="mt-1 text-slate-600">Découvre leurs locaux, leur équipe et leurs offres avant de postuler.</p>
        <div className="no-scrollbar -mx-4 mt-6 flex snap-x gap-4 overflow-x-auto px-4 pb-2">
          {ents.map((x) => (
            <Link key={x.id} to={`/entreprise/${x.id}`} className="card w-64 shrink-0 snap-start overflow-hidden">
              <div className="relative">
                {x.photos.facade ? <ImageStockee cle={x.photos.facade.cle} unsplash={x.photos.facade.unsplash} url={x.photos.facade.url} alt={`Façade de ${x.nom}`} w={500} className="aspect-[16/9] w-full" fallbackText={x.nom} /> : <div className="aspect-[16/9] w-full bg-night" />}
                <span className="absolute -bottom-5 left-3 rounded-xl bg-white p-1 shadow"><CompanyLogo e={{ entreprise: x.nom, couleur: x.couleur }} logo={x.logo} size="h-10 w-10 text-sm" /></span>
              </div>
              <div className="p-4 pt-7">
                <p className="flex items-center gap-1 font-extrabold text-night">{x.nom}{x.verifiee && <BadgeCheck className="h-4 w-4 text-brand" aria-label="Entreprise vérifiée" />}</p>
                <p className="text-sm text-slate-600">{[x.secteur, x.quartier].filter(Boolean).join(' · ')}</p>
                <p className="mt-2 text-sm font-bold text-cta">{x.offresEnLigne.length} offre{x.offresEnLigne.length > 1 ? 's' : ''} en ligne →</p>
              </div>
            </Link>
          ))}
        </div>
      </div></div>
    </section>
  )
}

// ---------- Conseils ----------
function Conseils({ voitArtisans, voitEmplois }) {
  const items = [
    voitArtisans && ['Avant d’engager un artisan', 'Regarde ses réalisations et ses avis, demande un devis écrit et ne paie jamais tout avant le travail.'],
    voitArtisans && ['Le badge « Vérifié »', 'Il veut dire que MokeeWork a contrôlé la pièce d’identité de l’artisan. Préfère ces profils.'],
    voitEmplois && ['Réussir sa candidature', 'Remplis ton parcours, ajoute ton CV et réponds vite sur WhatsApp quand une entreprise t’appelle.'],
    voitEmplois && ['Attention aux arnaques', 'Une vraie entreprise ne demande jamais d’argent pour un emploi. Signale toute offre suspecte.'],
    ['Payer en sécurité', 'Mobile Money (M-Pesa, Orange Money, Airtel Money) : garde toujours le reçu de ta transaction.'],
  ].filter(Boolean)
  return (
    <section className="fond-clair py-3 sm:py-4">
      <div className="container-x"><div className="rounded-3xl bg-white p-5 shadow-card ring-1 ring-slate-900/5 sm:p-8">
        <h2 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight text-night sm:text-3xl"><Lightbulb className="h-7 w-7 text-cta" /> Nos conseils</h2>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
          {items.map(([t, x]) => (
            <div key={t} className="card p-5"><p className="font-extrabold text-night">{t}</p><p className="mt-1 text-[15px] text-slate-700">{x}</p></div>
          ))}
        </div>
        <Link to="/aide" className="mt-5 inline-flex items-center gap-1 font-bold text-cta">Toutes les questions fréquentes <ArrowRight className="h-4 w-4" /></Link>
      </div></div>
    </section>
  )
}

// ---------- Formations gratuites ----------
function SectionFormations({ db }) {
  const liste = formationsVisibles(db).filter((f) => etatFormation(db, f).ouverte).sort((a, b) => Number(Boolean(b.reel || b.vrai)) - Number(Boolean(a.reel || a.vrai)) || a.dateDebut.localeCompare(b.dateDebut)).slice(0, 8)
  if (!liste.length) return null
  return (
    <section className="fond-clair py-3 sm:py-4">
      <div className="container-x"><div className="rounded-3xl bg-white p-5 shadow-card ring-1 ring-slate-900/5 sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="chip bg-violet-600 text-white"><GraduationCap className="h-3.5 w-3.5" /> Formation</span>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-night sm:text-3xl">Apprends un métier, gratuitement</h2>
            <p className="mt-1 text-slate-600">Des centres de formation de toute la RDC. Inscription gratuite en 1 minute.</p>
          </div>
          <Link to="/formations" className="hidden items-center gap-1 font-bold text-cta sm:inline-flex">Toutes les formations <ArrowRight className="h-4 w-4" /></Link>
        </div>
        <div className="no-scrollbar -mx-4 mt-5 flex gap-2 overflow-x-auto px-4">
          {DOMAINES_FORMATION.filter((d) => d.nom !== 'Autre').map((d) => (
            <Link key={d.nom} to={`/formations?domaine=${encodeURIComponent(d.nom)}`} className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-sm font-bold text-night shadow-sm ring-1 ring-slate-200"><d.icon className="h-4 w-4 text-violet-600" />{d.nom}</Link>
          ))}
        </div>
        <div className="no-scrollbar -mx-4 mt-5 flex snap-x gap-4 overflow-x-auto px-4 pb-3">
          {liste.map((f) => <div key={f.id} className="w-[82%] max-w-[330px] shrink-0 snap-start"><CarteFormation f={f} /></div>)}
        </div>
        <div className="mt-4 grid gap-2 sm:flex">
          <Link to="/formations" className="btn-cta">Voir toutes les formations</Link>
          <Link to="/espace/formation" className="btn-ghost">Je suis formateur : publier une formation</Link>
        </div>
      </div></div>
    </section>
  )
}
