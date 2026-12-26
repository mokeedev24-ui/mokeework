import { useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { ClipboardList, Heart, Briefcase, Wallet, Users, Star, Crown, BadgeCheck, LogOut, Trash2, Loader2, Plus, Check, X, BellRing, Eye, ShieldAlert, Camera, Phone, ScanSearch, PartyPopper, FileText, Building2, Hammer, ShieldCheck, Package } from 'lucide-react'
import { dispense, maVerification, STATUTS_VERIF } from '../lib/verification'
import { mesRefus, oublierRefus } from '../services/sync'
import { Contrat } from './Candidature'
import { BandeauMetierAPayer } from './MesActivites'
import { entreprisesDe, metiersDe } from '../services/selectors'
import { BordFormateur, BordApprenant, InfosFormateur } from './EspaceFormation'
import { Agenda, Devis, StatsArtisan, OutilsArtisan } from './EspaceArtisan'
import { TableauEntreprise, SuiviCandidats, OutilsOffre, Talents, OutilsEntreprise } from './EspaceEntreprise'
import { useOnglet, ProgressionProfil, CarteCoordonnees, ProfilPublicArtisan, OngletRealisations, ParcoursCandidat, InfosEntreprise } from './CompteExtras'
import { Field, ErrorBox } from '../components/FormBits'
import { WhatsAppIcon } from '../components/Icons'
import { Badge, Onglets, Vide, Modal, Avatar, PremiumBadge, toast, dateCourte, dateHeure } from '../components/ui'
import Stars from '../components/Stars'
import { useDB, useMoi } from '../services/db'
import { trouverArtisan, tousLesEmplois, STATUTS_DEMANDE, STATUTS_CANDIDATURE } from '../services/selectors'
import { deconnexion, majProfil, demanderSuppressionCompte, annulerSuppressionCompte, changerStatutCandidature, supprimerAlerte, afficherTel } from '../services/api'
import { compresserImage } from '../lib/image'
import { waLink, telLink } from '../lib/utils'
import { useMonnaie, formatMontant } from '../lib/monnaie'
import { TARIFS } from '../config'
import { QUARTIERS, METIERS } from '../data/referentiels'

export default function Compte() {
  const moi = useMoi()
  if (moi?.role === 'admin') return <Navigate to="/admin" replace />
  const titres = { client: 'Espace « Trouver un artisan »', candidat: 'Espace « Trouver un emploi »', artisan: 'Espace artisan', entreprise: 'Espace entreprise', apprenant: 'Espace « Me former »', formateur: 'Espace formateur' }
  return (
    <section className="min-h-[70vh] bg-slate-50 pb-16">
      <div className="bg-night pb-16 pt-8 text-white">
        <div className="container-x flex items-center gap-4">
          <Avatar user={moi} className="h-16 w-16 text-xl ring-4 ring-white/10" />
          <div className="min-w-0">
            <p className="text-sm text-slate-400">{titres[moi.role]}{moi.compteTest && <span className="chip ml-2 bg-violet-600 text-white">Compte TEST</span>}</p>
            <h1 className="truncate text-2xl font-extrabold sm:text-3xl">{moi.entreprise || (moi.role === 'formateur' && moi.formateur?.organisme) || moi.nom}</h1>
            <p className="text-sm text-slate-300">{afficherTel(moi.telephone)} · {moi.quartier}</p>
          </div>
        </div>
      </div>
      <div className="container-x -mt-10">
        <BandeauVerification moi={moi} />
        <BandeauRefus />
        {moi.role === 'artisan' ? <BordArtisan /> : moi.role === 'entreprise' ? <BordEntreprise /> : moi.role === 'candidat' ? <BordCandidat /> : moi.role === 'formateur' ? <BordFormation type="formateur" /> : moi.role === 'apprenant' ? <BordFormation type="apprenant" /> : <BordClient />}
      </div>
    </section>
  )
}

// Publication refusée par la base de données : l'auteur est prévenu (MokeeWork voit la même raison dans son journal)
function BandeauRefus() {
  const liste = mesRefus().filter((r) => r.col !== 'paiements' || /MokeePay|montant|TEST|vérifié/i.test(r.raison))
  if (!liste.length) return null
  return (
    <div className="card mb-4 space-y-2 p-4 ring-2 ring-rouge/40">
      <p className="font-extrabold text-rouge-700">Une publication n’a pas pu être mise en ligne</p>
      {liste.slice(0, 3).map((r) => <p key={r.col + r.id} className="text-sm text-slate-700">• {r.raison}</p>)}
      <p className="text-xs text-slate-500">MokeeWork a été prévenu et peut la débloquer. Tu peux aussi écrire à contact@mokeework.com.</p>
      <button onClick={() => liste.forEach((r) => oublierRefus(r.col, r.id))} className="text-sm font-bold text-cta">J’ai compris</button>
    </div>
  )
}

// Statut de la vérification du compte pro (obligatoire avant de publier)
function BandeauVerification({ moi }) {
  if (!['artisan', 'entreprise', 'formateur'].includes(moi.role) || dispense(moi)) return null
  const cle = moi.role === 'artisan' ? 'artisan' : moi.role === 'formateur' ? 'formation' : 'entreprise:principale'
  const v = maVerification(moi, cle)
  if (v?.statut === 'approuvee') return <p className="card mb-4 flex items-center gap-2 p-3 text-sm font-bold text-brand-700"><BadgeCheck className="h-5 w-5 text-brand" /> Compte vérifié par MokeeWork</p>
  const st = STATUTS_VERIF[v?.statut]
  return (
    <Link to={`/verification?cle=${encodeURIComponent(cle)}${v ? '' : '&form=1'}`} className="card mb-4 flex items-center gap-3 p-4 ring-2 ring-amber-300">
      <ShieldCheck className="h-7 w-7 shrink-0 text-amber-600" />
      <span className="min-w-0 flex-1"><b className="block">{v ? st?.label : 'Vérifie ton compte pour pouvoir publier'}</b><span className="text-sm text-slate-600">{v ? 'Touche pour voir ta demande' : 'Identité, adresse, documents et photos – approuvé par MokeeWork'}</span></span>
      <span className="btn-cta !px-3 !py-2 text-sm">{v ? 'Voir' : 'Commencer'}</span>
    </Link>
  )
}

function Stat({ icon: Icon, label, valeur, accent }) {
  return (
    <div className="card p-4">
      <Icon className={`h-5 w-5 ${accent || 'text-brand'}`} />
      <p className="mt-2 text-2xl font-extrabold leading-none">{valeur}</p>
      <p className="mt-1 text-xs font-semibold text-slate-600">{label}</p>
    </div>
  )
}

function ListeDemandes({ demandes, vue }) {
  const [filtre, setFiltre] = useState('')
  const { fmt } = useMonnaie()
  const liste = demandes.filter((d) => !filtre || d.statut === filtre)
  if (!demandes.length) return <Vide titre="Aucune demande pour le moment" texte={vue === 'client' ? 'Trouve un artisan et envoie ta première demande.' : 'Les demandes de tes clients apparaîtront ici.'} action={vue === 'client' ? { to: '/artisans', label: 'Trouver un artisan' } : null} />
  return (
    <div className="space-y-3">
      <select value={filtre} onChange={(e) => setFiltre(e.target.value)} className="field !py-2 text-sm sm:max-w-xs">
        <option value="">Toutes ({demandes.length})</option>
        {Object.entries(STATUTS_DEMANDE).map(([k, v]) => <option key={k} value={k}>{v.label} ({demandes.filter((d) => d.statut === k).length})</option>)}
      </select>
      <ul className="space-y-2">
        {liste.map((d) => (
          <li key={d.id}>
            <Link to={`/demandes/${d.id}`} className="card flex items-center gap-3 p-4 hover:ring-night/20">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-night/5"><ClipboardList className="h-5 w-5 text-night" /></span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold">{d.service}</span>
                <span className="block truncate text-sm text-slate-600">{vue === 'client' ? d.artisanNom : d.clientNom} · {d.quartier} · {new Date(d.date).toLocaleDateString('fr-FR')}</span>
                <span className="mt-1 flex flex-wrap items-center gap-2"><Badge s={d.statut} map={STATUTS_DEMANDE} />{(d.prixConvenu ?? d.budget) ? <span className="text-sm font-bold">{fmt(d.prixConvenu ?? d.budget, d.devise)}</span> : null}
                  {vue === 'client' && d.statut === 'terminee' && !d.avisLaisse && <span className="chip bg-amber-50 text-amber-700"><Star className="h-3 w-3" /> À noter</span>}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

function MesCandidatures() {
  const db = useDB()
  const moi = useMoi()
  const liste = db.candidatures.filter((c) => c.userId === moi.id)
  if (!liste.length) return <Vide titre="Aucune candidature" texte="Postule en 1 clic aux offres d'emploi." action={{ to: '/emplois', label: 'Voir les offres' }} />
  return (
    <ul className="space-y-2">
      {liste.map((c) => (
        <li key={c.id} className={`card p-4 ${c.statut === 'engage' ? 'ring-2 ring-brand' : ''}`}>
          <p className="font-bold">{c.titre}</p>
          <p className="text-sm text-slate-600">{c.entreprise} · envoyée le {dateCourte(c.at)}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Badge s={c.statut} map={STATUTS_CANDIDATURE} />
            {c.statut === 'en_attente' && c.vueLe && <span className="text-xs text-slate-600">Dossier consulté par l'entreprise</span>}
          </div>
          {c.statut === 'acceptee' && (
            <p className="mt-3 rounded-xl bg-sky-50 p-3 text-sm text-sky-900">Bonne nouvelle : ta candidature est retenue ! Garde ton téléphone allumé, {c.entreprise} va t'appeler. Attends ensuite leur confirmation ici.</p>
          )}
          {c.statut === 'entretien' && c.entretien && (
            <p className="mt-3 rounded-xl bg-violet-50 p-3 text-sm text-violet-900"><b>Entretien :</b> {new Date(c.entretien.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} à {c.entretien.heure}, {c.entretien.lieu}.{c.entretien.message && ` ${c.entretien.message}`}</p>
          )}
          {c.statut === 'engage' && c.contrat && (
            <div className="mt-3 rounded-xl bg-brand-50 p-4 ring-1 ring-brand/20">
              <p className="flex items-center gap-2 font-extrabold text-brand-600"><PartyPopper className="h-5 w-5" /> Félicitations, tu es engagé(e) !</p>
              <Contrat contrat={c.contrat} />
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}

function MesAlertes() {
  const db = useDB()
  const moi = useMoi()
  const liste = db.alertes.filter((a) => a.userId === moi.id)
  if (!liste.length) return <Vide titre="Aucune alerte emploi" texte="Sur la page Emplois, choisis tes filtres puis « M'alerter pour ce type d'emploi »." action={{ to: '/emplois', label: 'Créer une alerte' }} />
  return (
    <ul className="space-y-2">
      {liste.map((a) => (
        <li key={a.id} className="card flex items-center gap-3 p-4">
          <BellRing className="h-5 w-5 shrink-0 text-brand" />
          <p className="min-w-0 flex-1 text-sm font-semibold">{[a.criteres.q && `« ${a.criteres.q} »`, a.criteres.domaine, a.criteres.type, a.criteres.quartier].filter(Boolean).join(' · ')}</p>
          <button onClick={() => supprimerAlerte(a.id)} className="grid h-9 w-9 place-items-center rounded-lg hover:bg-slate-100" aria-label="Supprimer l'alerte"><Trash2 className="h-4 w-4 text-slate-600" /></button>
        </li>
      ))}
    </ul>
  )
}

// ================= CLIENT =================
function BordClient() {
  const db = useDB()
  const moi = useMoi()
  const [onglet, setOnglet] = useOnglet('demandes', ['demandes', 'candidatures', 'alertes', 'profil'])
  const demandes = db.demandes.filter((d) => d.clientId === moi.id)
  const enCours = demandes.filter((d) => ['en_attente', 'acceptee', 'en_cours'].includes(d.statut)).length
  const aNoter = demandes.filter((d) => d.statut === 'terminee' && !d.avisLaisse).length
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat icon={ClipboardList} label="Demandes en cours" valeur={enCours} />
        <Stat icon={Check} label="Travaux terminés" valeur={demandes.filter((d) => d.statut === 'terminee').length} />
        <Stat icon={Star} label="Avis à laisser" valeur={aNoter} accent="text-amber-500" />
        <Stat icon={Heart} label="Favoris" valeur={(db.favoris[moi.id] || []).length} accent="text-rouge" />
      </div>
      <Onglets actif={onglet} onChange={setOnglet} items={[
        { id: 'demandes', label: 'Mes demandes', n: aNoter },
        // les onglets emploi restent visibles seulement si ce compte a déjà postulé ou créé une alerte
        ...(db.candidatures.some((c) => c.userId === moi.id) ? [{ id: 'candidatures', label: 'Mes candidatures' }] : []),
        ...(db.alertes.some((a) => a.userId === moi.id) ? [{ id: 'alertes', label: 'Alertes emploi' }] : []),
        { id: 'profil', label: 'Mon profil' },
      ]} />
      {onglet === 'demandes' && <ListeDemandes demandes={demandes} vue="client" />}
      {onglet === 'candidatures' && <MesCandidatures />}
      {onglet === 'alertes' && <MesAlertes />}
      {onglet === 'profil' && <><EditionProfil /><CarteCoordonnees /></>}
      <ProgressionProfil moi={moi} ouvrir={setOnglet} />
      <LiensRapides />
    </div>
  )
}

// Gros bouton vers « Mes entreprises » / « Mes métiers »
function BoutonActivites({ to, icon: Icon, titre, texte }) {
  return (
    <Link to={to} className="card flex items-center gap-3 p-4 ring-2 ring-cta/20 transition hover:ring-cta/50">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-night text-white"><Icon className="h-6 w-6" /></span>
      <span className="min-w-0 flex-1"><b className="block text-lg text-night">{titre}</b><span className="text-sm text-slate-600">{texte}</span></span>
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-cta text-white"><Plus className="h-5 w-5" /></span>
    </Link>
  )
}

// ================= FORMATION (formateur / apprenant) =================
function BordFormation({ type }) {
  const moi = useMoi()
  const [onglet, setOnglet] = useOnglet(type === 'formateur' ? 'formations' : 'mesformations', type === 'formateur' ? ['formations', 'inscrits', 'profil'] : ['mesformations', 'pourmoi', 'interets', 'profil'])
  const Profil = type === 'formateur' ? <><EditionProfil /><InfosFormateur /><CarteCoordonnees /></> : <><EditionProfil /><CarteCoordonnees /></>
  return (
    <div className="space-y-5">
      {type === 'formateur' ? <BordFormateur onglet={onglet} setOnglet={setOnglet} Profil={Profil} /> : <BordApprenant onglet={onglet} setOnglet={setOnglet} Profil={Profil} />}
      <ProgressionProfil moi={moi} ouvrir={setOnglet} />
      <LiensRapides />
    </div>
  )
}

// ================= CANDIDAT (Trouver un emploi) =================
function BordCandidat() {
  const db = useDB()
  const moi = useMoi()
  const [onglet, setOnglet] = useOnglet('candidatures', ['candidatures', 'parcours', 'alertes', 'profil'])
  const mes = db.candidatures.filter((c) => c.userId === moi.id)
  const id = moi.identite || {}
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat icon={Briefcase} label="Candidatures" valeur={mes.length} />
        <Stat icon={Check} label="Retenues" valeur={mes.filter((c) => c.statut === 'acceptee').length} />
        <Stat icon={PartyPopper} label="Engagé(e)" valeur={mes.filter((c) => c.statut === 'engage').length} />
        <Stat icon={Heart} label="Offres gardées" valeur={(db.favorisEmplois[moi.id] || []).length} accent="text-rouge" />
      </div>
      <Link to="/emplois" className="btn-cta w-full sm:w-auto"><Briefcase className="h-5 w-5" /> Voir les offres d'emploi</Link>
      <Onglets actif={onglet} onChange={setOnglet} items={[
        { id: 'candidatures', label: 'Mes candidatures' },
        { id: 'parcours', label: 'Mon parcours' },
        { id: 'alertes', label: 'Alertes emploi' },
        { id: 'profil', label: 'Mon profil' },
      ]} />
      {onglet === 'candidatures' && <MesCandidatures />}
      {onglet === 'parcours' && <ParcoursCandidat />}
      {onglet === 'alertes' && <MesAlertes />}
      {onglet === 'profil' && (
        <div className="space-y-4">
          <div className="card p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-extrabold">Mon identité</h2>
              <Link to="/espace/emploi" className="btn-ghost !py-2 text-sm">Modifier</Link>
            </div>
            <dl className="mt-3 grid grid-cols-[minmax(0,140px)_minmax(0,1fr)] gap-y-1.5 text-[15px]">
              <dt className="text-slate-600">Nom</dt><dd className="font-semibold">{[id.nom, id.postnom].filter(Boolean).join(' ') || '—'}</dd>
              <dt className="text-slate-600">Prénom</dt><dd className="font-semibold">{id.prenom || '—'}</dd>
              <dt className="text-slate-600">Sexe</dt><dd className="font-semibold">{id.sexe || '—'}</dd>
              <dt className="text-slate-600">Naissance</dt><dd className="font-semibold">{id.dateNaissance ? `${dateCourte(id.dateNaissance)}, ${id.lieuNaissance}` : '—'}</dd>
              <dt className="text-slate-600">Nationalité</dt><dd className="font-semibold">{id.nationalite || '—'}</dd>
              {id.etatCivil && <><dt className="text-slate-600">État civil</dt><dd className="font-semibold">{id.etatCivil}</dd></>}
              <dt className="text-slate-600">Adresse</dt><dd className="font-semibold">{[moi.adresse?.avenue, moi.adresse?.numero && `n° ${moi.adresse.numero}`, moi.adresse?.quartier, moi.quartier].filter(Boolean).join(', ')}</dd>
            </dl>
          </div>
          <EditionProfil />
          <CarteCoordonnees />
        </div>
      )}
      <ProgressionProfil moi={moi} ouvrir={setOnglet} />
      <LiensRapides />
    </div>
  )
}

// ================= ARTISAN =================
function BordArtisan() {
  const db = useDB()
  const moi = useMoi()
  const [onglet, setOnglet] = useOnglet('demandes', ['demandes', 'agenda', 'realisations', 'devis', 'clients', 'gains', 'stats', 'outils', 'avis', 'profil'])
  const a = trouverArtisan(db, moi.artisanId)
  const { fmt, enCDF } = useMonnaie()
  const val = (d) => enCDF(d.prixConvenu || 0, d.devise) // gains comptés en CDF puis affichés dans la devise choisie
  const demandes = db.demandes.filter((d) => d.artisanUserId === moi.id)
  const nouvelles = demandes.filter((d) => d.statut === 'en_attente').length
  const terminees = demandes.filter((d) => d.statut === 'terminee')
  const gains = terminees.reduce((s, d) => s + val(d), 0)
  const debutMois = new Date(); debutMois.setDate(1); debutMois.setHours(0, 0, 0, 0)
  const gainsMois = terminees.filter((d) => d.historique.at(-1).at >= debutMois.getTime()).reduce((s, d) => s + val(d), 0)
  const clients = Object.values(demandes.reduce((acc, d) => {
    const c = acc[d.clientId] || { id: d.clientId, nom: d.clientNom, tel: d.clientTel, nb: 0, total: 0, dernier: 0 }
    c.nb += 1; c.total += d.statut === 'terminee' ? val(d) : 0; c.dernier = Math.max(c.dernier, d.createdAt)
    acc[d.clientId] = c; return acc
  }, {})).sort((x, y) => y.dernier - x.dernier)

  return (
    <div className="space-y-5">
      <BandeauMetierAPayer />
      <BoutonActivites to="/mes-metiers" icon={Hammer} titre="Mes métiers" texte={`${metiersDe(db, moi.id).filter((x) => !x.enAttente).length} métier(s) validé(s) · + pour en ajouter un`} />
      {a && (
        <div className={`card flex flex-wrap items-center gap-4 p-5 ${a.premium ? 'ring-2 ring-amber-300' : ''}`}>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              {a.premium ? <PremiumBadge /> : <span className="chip bg-slate-100 text-slate-600">Profil Gratuit</span>}
              {a.verifie ? <span className="chip bg-brand text-white"><BadgeCheck className="h-3.5 w-3.5" /> Vérifié</span>
                : <span className="chip bg-amber-50 text-amber-700"><ShieldAlert className="h-3.5 w-3.5" /> {a.documentsOk ? 'Vérification en cours' : 'Non vérifié'}</span>}
            </div>
            <p className="mt-2 text-sm text-slate-600">{a.premium ? `Premium jusqu'au ${dateCourte(a.premiumJusquau)}. Ton profil est en haut de la liste.` : 'Ton profil apparaît après les profils Premium. Passe Premium pour monter en haut.'}</p>
            {!a.documentsOk && <p className="mt-1 text-sm text-amber-700">Ajoute ta photo et ta pièce d'identité dans « Mon profil » pour obtenir le badge Vérifié.</p>}
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto">
            <Link to="/paiement?objet=abonnement" className="btn-cta"><Crown className="h-5 w-5" /> {a.premium ? `Prolonger – ${formatMontant(TARIFS.artisanMensuel, 'USD')}` : `Passer Premium – ${formatMontant(TARIFS.artisanMensuel, 'USD')} / mois`}</Link>
            <Link to={`/artisan/${a.id}`} className="btn-ghost"><Eye className="h-5 w-5" /> Voir mon profil public</Link>
          </div>
        </div>
      )}
      {a && (
        <label className="card flex cursor-pointer items-center justify-between gap-3 p-4">
          <span><b className="block">Disponible aujourd'hui</b><span className="text-sm text-slate-600">Affiché en vert sur ton profil</span></span>
          <input type="checkbox" checked={a.disponible} onChange={(e) => majProfil({ disponible: e.target.checked })} className="peer sr-only" />
          <span className="relative h-7 w-12 shrink-0 rounded-full bg-slate-200 transition after:absolute after:left-1 after:top-1 after:h-5 after:w-5 after:rounded-full after:bg-white after:transition peer-checked:bg-brand peer-checked:after:translate-x-5" />
        </label>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat icon={ClipboardList} label="Nouvelles demandes" valeur={nouvelles} accent="text-rouge" />
        <Stat icon={Users} label="Clients" valeur={clients.length} />
        <Stat icon={Wallet} label="Gains ce mois" valeur={fmt(gainsMois, 'CDF')} />
        <Stat icon={Star} label={`Note · ${a?.avis || 0} avis`} valeur={a?.avis ? a.note.toFixed(1) : '–'} accent="text-amber-500" />
      </div>
      <Onglets actif={onglet} onChange={setOnglet} items={[
        { id: 'demandes', label: 'Demandes reçues', n: nouvelles },
        { id: 'agenda', label: 'Agenda' },
        { id: 'realisations', label: 'Mes réalisations' },
        { id: 'devis', label: 'Devis et factures' },
        { id: 'clients', label: 'Mes clients' },
        { id: 'gains', label: 'Mes gains' },
        { id: 'stats', label: 'Statistiques' },
        { id: 'outils', label: 'Outils' },
        { id: 'avis', label: 'Avis reçus' },
        { id: 'profil', label: 'Mon profil' },
      ]} />
      {onglet === 'demandes' && <ListeDemandes demandes={demandes} vue="artisan" />}
      {onglet === 'agenda' && <Agenda demandes={demandes} />}
      {onglet === 'devis' && <Devis artisan={a} />}
      {onglet === 'stats' && a && <StatsArtisan artisan={a} demandes={demandes} />}
      {onglet === 'outils' && a && <OutilsArtisan artisan={a} demandes={demandes} />}
      {onglet === 'clients' && (!clients.length ? <Vide titre="Pas encore de clients" texte="Tes clients apparaîtront ici après leur première demande." /> : (
        <ul className="space-y-2">
          {clients.map((c) => (
            <li key={c.id} className="card flex items-center gap-3 p-4">
              <Avatar nom={c.nom} />
              <div className="min-w-0 flex-1"><p className="truncate font-bold">{c.nom}</p><p className="text-xs text-slate-600">{c.nb} demande{c.nb > 1 ? 's' : ''} · {fmt(c.total, 'CDF')} payés</p></div>
              <a href={waLink(c.tel, `Bonjour ${c.nom.split(' ')[0]}, c'est ${moi.nom.split(' ')[0]} de MokeeWork.`)} target="_blank" rel="noopener noreferrer" className="btn-wa !p-2.5" aria-label="WhatsApp"><WhatsAppIcon className="h-5 w-5" /></a>
              <a href={telLink(c.tel)} className="btn-ghost !p-2.5" aria-label="Appeler"><Phone className="h-5 w-5" /></a>
            </li>
          ))}
        </ul>
      ))}
      {onglet === 'gains' && (
        <div className="space-y-3">
          <div className="card grid grid-cols-2 gap-4 p-5">
            <div><p className="text-sm text-slate-600">Ce mois</p><p className="text-2xl font-extrabold">{fmt(gainsMois, 'CDF')}</p></div>
            <div><p className="text-sm text-slate-600">Total sur MokeeWork</p><p className="text-2xl font-extrabold">{fmt(gains, 'CDF')}</p></div>
          </div>
          {!terminees.length ? <Vide titre="Pas encore de gains" texte="Les travaux marqués « Terminé » s'ajoutent ici automatiquement." /> : (
            <ul className="card divide-y divide-slate-100">
              {terminees.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3 p-4">
                  <span className="min-w-0"><b className="block truncate">{d.service}</b><span className="text-xs text-slate-600">{d.clientNom} · {dateCourte(d.historique.at(-1).at)}</span></span>
                  <b className="shrink-0 text-brand-600">+{fmt(d.prixConvenu || 0, d.devise)}</b>
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-slate-600">MokeeWork ne prend aucune commission sur tes travaux.</p>
        </div>
      )}
      {onglet === 'avis' && (!a?.avisUtilisateurs.length ? <Vide titre="Aucun avis via MokeeWork pour l'instant" texte="Après chaque travail terminé, ton client peut te noter." /> : (
        <ul className="space-y-2">
          {a.avisUtilisateurs.map((r) => (
            <li key={r.id} className="card p-4">
              <div className="flex items-center justify-between"><b>{r.nom}</b><span className="text-xs text-slate-400">{dateCourte(r.at)}</span></div>
              <Stars note={r.note} />
              <p className="mt-1 text-slate-700">{r.texte}</p>
              {r.photo && <img src={r.photo} alt="" className="mt-2 h-24 w-24 rounded-lg object-cover" />}
            </li>
          ))}
        </ul>
      ))}
      {onglet === 'realisations' && a && <OngletRealisations artisan={a} />}
      {onglet === 'profil' && <><EditionProfil artisan={a} />{a && <ProfilPublicArtisan artisan={a} />}<CarteCoordonnees /></>}
      <ProgressionProfil moi={moi} artisan={a} ouvrir={setOnglet} />
      <LiensRapides />
    </div>
  )
}

// ================= ENTREPRISE =================
function BordEntreprise() {
  const db = useDB()
  const moi = useMoi()
  const [onglet, setOnglet] = useOnglet('tableau', ['tableau', 'offres', 'suivi', 'candidatures', 'talents', 'outils', 'profil'])
  const [offreOuverte, setOffreOuverte] = useState(null)
  const { fmt } = useMonnaie()
  const offres = tousLesEmplois(db).filter((e) => e.entrepriseUserId === moi.id)
  const ids = offres.map((e) => String(e.id))
  const candidatures = db.candidatures.filter((c) => ids.includes(String(c.emploiId)))
  const nouvelles = candidatures.filter((c) => c.statut === 'en_attente').length
  const nonVues = candidatures.filter((c) => !c.vueLe).length
  const STATUT_OFFRE = { cassee: { label: 'Cassée – visible seulement par toi', cls: 'bg-slate-200 text-slate-700' }, pause: { label: 'En pause', cls: 'bg-slate-100 text-slate-600' }, cloturee: { label: 'Clôturée', cls: 'bg-slate-100 text-slate-500' }, retiree: { label: 'Retirée', cls: 'bg-rouge-50 text-rouge-700' }, publiee: { label: 'En ligne', cls: 'bg-brand-50 text-brand-600' }, attente_paiement: { label: 'En attente de paiement', cls: 'bg-amber-50 text-amber-700' }, expiree: { label: 'Expirée', cls: 'bg-slate-100 text-slate-600' } }

  async function decider(c, statut) {
    try { await changerStatutCandidature(c.id, statut); toast(statut === 'acceptee' ? 'Candidat retenu : il a reçu une notification. Appelle-le, puis engage-le.' : 'Candidat prévenu.') }
    catch (e) { toast(e.message, 'err') }
  }

  const ListeCandidats = ({ liste }) => (!liste.length ? <Vide titre="Aucune candidature pour le moment" texte="Les candidatures arrivent ici et par e-mail." /> : (
    <ul className="space-y-2">
      {liste.map((c) => (
        <li key={c.id} className={`card p-4 ${!c.vueLe ? 'ring-2 ring-rouge/40' : ''}`}>
          <Link to={`/candidature/${c.id}`} className="flex items-start gap-3">
            <Avatar nom={c.nom} />
            <div className="min-w-0 flex-1">
              <p className="font-bold">{c.nom} {!c.vueLe && <span className="chip ml-1 bg-rouge text-white">Nouveau</span>}</p>
              <p className="text-xs text-slate-600">{c.titre} · {dateHeure(c.at)}</p>
              {c.message && <p className="mt-1 line-clamp-2 text-sm text-slate-700">« {c.message} »</p>}
              {c.cvNom && <p className="mt-1 flex items-center gap-1 text-xs text-slate-600"><FileText className="h-3.5 w-3.5" /> {c.cvNom}</p>}
              <div className="mt-2"><Badge s={c.statut} map={STATUTS_CANDIDATURE} /></div>
            </div>
          </Link>
          <Link to={`/candidature/${c.id}`} className="btn mt-3 w-full bg-night !py-2.5 text-sm text-white hover:bg-night-800"><ScanSearch className="h-4 w-4" /> Vérifier le candidat et son CV</Link>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {['en_attente', 'refusee'].includes(c.statut) && <button onClick={() => decider(c, 'acceptee')} className="btn-cta !py-2 text-sm"><Check className="h-4 w-4" /> Retenir</button>}
            {c.statut === 'acceptee' && <Link to={`/candidature/${c.id}`} className="btn-cta !py-2 text-sm"><PartyPopper className="h-4 w-4" /> Engager</Link>}
            {['en_attente', 'acceptee'].includes(c.statut) && <button onClick={() => decider(c, 'refusee')} className="btn-ghost !py-2 text-sm"><X className="h-4 w-4" /> Refuser</button>}
            <a href={waLink(c.telephone, `Bonjour ${c.nom.split(' ')[0]}, ici ${moi.entreprise}. Nous avons reçu votre candidature MokeeWork pour « ${c.titre} ».`)} target="_blank" rel="noopener noreferrer" className="btn-wa !py-2 text-sm"><WhatsAppIcon className="h-4 w-4" /> WhatsApp</a>
            <a href={telLink(c.telephone)} className="btn-ghost !py-2 text-sm"><Phone className="h-4 w-4" /> Appeler</a>
          </div>
        </li>
      ))}
    </ul>
  ))

  return (
    <div className="space-y-5">
      <BoutonActivites to="/mes-entreprises" icon={Building2} titre="Mes entreprises" texte={`${entreprisesDe(db, moi.id).filter((x) => x.statut === 'validee').length} entreprise(s) validée(s) · + pour en ajouter une`} />
      <BoutonActivites to="/mes-produits" icon={Package} titre="Mes produits et services" texte="Vends ce que ton entreprise produit : produits, services, maisons à louer…" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat icon={Briefcase} label="Offres en ligne" valeur={offres.filter((e) => e.statut === 'publiee').length} />
        <Stat icon={Users} label="Candidatures" valeur={candidatures.length} />
        <Stat icon={BellRing} label="À traiter" valeur={nouvelles} accent="text-rouge" />
        <Stat icon={Check} label="Retenus · engagés" valeur={`${candidatures.filter((c) => c.statut === 'acceptee').length} · ${candidatures.filter((c) => c.statut === 'engage').length}`} />
      </div>
      <Link to="/publier?onglet=entreprise" className="btn-cta w-full sm:w-auto"><Plus className="h-5 w-5" /> Publier une nouvelle offre – {formatMontant(TARIFS.offreEmploi, 'USD')}</Link>
      <Onglets actif={onglet} onChange={setOnglet} items={[
        { id: 'tableau', label: 'Tableau de bord' },
        { id: 'offres', label: 'Mes offres' },
        { id: 'suivi', label: 'Suivi des candidats', n: nonVues },
        { id: 'candidatures', label: 'Toutes les candidatures' },
        { id: 'talents', label: 'Talents' },
        { id: 'outils', label: 'Outils' },
        { id: 'profil', label: 'Mon profil' },
      ]} />
      {onglet === 'tableau' && <TableauEntreprise offres={offres} candidatures={candidatures} ouvrir={setOnglet} />}
      {onglet === 'suivi' && <SuiviCandidats offres={offres} candidatures={candidatures} />}
      {onglet === 'talents' && <Talents offres={offres} />}
      {onglet === 'outils' && <OutilsEntreprise candidatures={candidatures} />}
      {onglet === 'offres' && (!offres.length ? <Vide titre="Aucune offre" texte="Publie ta première offre d'emploi." action={{ to: '/publier?onglet=entreprise', label: 'Publier une offre' }} /> : (
        <ul className="space-y-2">
          {offres.map((e) => {
            const n = candidatures.filter((c) => String(c.emploiId) === String(e.id)).length
            return (
              <li key={e.id} className="card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0"><p className="font-bold">{e.titre}</p><p className="text-sm text-slate-600">{e.type} · {e.quartier} · {fmt(e.salaire, e.devise)} / {e.periode}</p></div>
                  <Badge s={e.statut} map={STATUT_OFFRE} />
                </div>
                {e.expireLe && e.statut === 'publiee' && <p className="mt-1 text-xs text-slate-600">En ligne jusqu'au {dateCourte(e.expireLe)}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  {e.statut === 'attente_paiement' && <Link to={`/paiement?objet=offre&ref=${e.id}`} className="btn-cta !py-2 text-sm">Payer {formatMontant(TARIFS.offreEmploi, 'USD')} pour publier</Link>}
                  <button onClick={() => setOffreOuverte(e)} className="btn-ghost !py-2 text-sm"><Users className="h-4 w-4" /> {n} candidat{n > 1 ? 's' : ''}</button>
                </div>
                {e.statut !== 'attente_paiement' && e.statut !== 'retiree' && <OutilsOffre e={e} nCandidats={n} />}
                {e.statut === 'retiree' && <p className="mt-2 rounded-lg bg-rouge-50 p-2 text-xs font-semibold text-rouge-700">Offre retirée par MokeeWork (non conforme à la politique d'utilisation).</p>}
              </li>
            )
          })}
        </ul>
      ))}
      {onglet === 'candidatures' && <ListeCandidats liste={candidatures} />}
      {onglet === 'profil' && <><EditionProfil /><InfosEntreprise /><CarteCoordonnees /></>}
      <ProgressionProfil moi={moi} ouvrir={setOnglet} />
      {offreOuverte && (
        <Modal titre={`Candidats – ${offreOuverte.titre}`} onClose={() => setOffreOuverte(null)} large>
          <ListeCandidats liste={candidatures.filter((c) => String(c.emploiId) === String(offreOuverte.id))} />
        </Modal>
      )}
      <LiensRapides />
    </div>
  )
}

function LiensRapides() {
  const moi = useMoi()
  const liens = [
    ...(['client', 'artisan'].includes(moi.role) ? [{ to: '/messages', label: 'Messages' }] : []), { to: '/favoris', label: 'Mes favoris' },
    ...(['artisan', 'entreprise'].includes(moi.role) ? [{ to: '/paiements', label: 'Mes paiements' }] : []),
    { to: '/notifications', label: 'Notifications' }, { to: '/parametres#rubriques', label: 'Mes rubriques' }, { to: '/securite', label: 'Éviter les arnaques' },
  ]
  return (
    <div className="flex flex-wrap gap-2 pt-2">
      {liens.map((l) => <Link key={l.to} to={l.to} className="rounded-full bg-white px-4 py-2 text-sm font-semibold ring-1 ring-slate-200 hover:ring-night">{l.label}</Link>)}
    </div>
  )
}

// ================= Modifier mon profil / Déconnexion / Suppression =================
function EditionProfil({ artisan }) {
  const moi = useMoi()
  const nav = useNavigate()
  const [photo, setPhoto] = useState(moi.photo)
  const [piece, setPiece] = useState(artisan?.pieceIdentite || null)
  const [galerie, setGalerie] = useState(artisan?.galerieData || [])
  const [erreur, setErreur] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const [confirmer, setConfirmer] = useState(false)
  const custom = artisan?.custom

  async function sauver(ev) {
    ev.preventDefault()
    const f = Object.fromEntries(new FormData(ev.currentTarget))
    const patch = { nom: f.nom, quartier: f.quartier, description: f.description, photo }
    if (moi.role === 'entreprise') patch.entreprise = f.entreprise
    if (custom) Object.assign(patch, { metier: f.metier, prix: Number(f.prix), devise: f.devise === 'USD' ? 'USD' : 'CDF', experience: Number(f.experience) || 0, pieceIdentite: piece, galerieData: galerie })
    setErreur(''); setEnvoi(true)
    try { await majProfil(patch); toast('Profil enregistré') } catch (e) { setErreur(e.message) }
    setEnvoi(false)
  }
  const lire = async (e, max = 700) => { try { return await compresserImage(e.target.files?.[0], max) } catch (x) { setErreur(x.message); return null } }

  return (
    <div className="space-y-4">
      <form onSubmit={sauver} className="card space-y-4 p-5">
        <h2 className="text-lg font-extrabold">Modifier mon profil</h2>
        <label className="flex cursor-pointer items-center gap-4">
          <Avatar photo={photo} nom={moi.nom} className="h-16 w-16 text-lg" />
          <span className="btn-ghost !py-2 text-sm"><Camera className="h-4 w-4" /> Changer la photo</span>
          <input type="file" accept="image/*" className="sr-only" onChange={async (e) => { const p = await lire(e); if (p) setPhoto(p) }} />
        </label>
        {moi.role === 'entreprise' && <Field label="Nom de l'entreprise"><input name="entreprise" defaultValue={moi.entreprise} required className="field" /></Field>}
        <Field label="Nom complet"><input name="nom" defaultValue={moi.nom} required minLength={3} className="field" /></Field>
        <Field label="Commune">
          <select name="quartier" defaultValue={moi.quartier} className="field">{QUARTIERS.map((q) => <option key={q}>{q}</option>)}</select>
        </Field>
        {custom && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Métier"><select name="metier" defaultValue={artisan.metier} className="field">{METIERS.map((m) => <option key={m}>{m}</option>)}</select></Field>
              <Field label="Expérience (ans)"><input name="experience" type="number" min={0} defaultValue={artisan.experience} className="field" /></Field>
            </div>
            <Field label="Prix de départ">
              <span className="grid grid-cols-[1fr_96px] gap-2">
                <input name="prix" type="number" min={1} step="any" defaultValue={artisan.prix} className="field" />
                <select name="devise" defaultValue={artisan.devise || 'CDF'} className="field" aria-label="Devise"><option value="CDF">CDF</option><option value="USD">$</option></select>
              </span>
            </Field>
            <div>
              <span className="label">Pièce d'identité (jamais publiée)</span>
              <label className="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 p-3">
                {piece ? <img src={piece} alt="" className="h-12 w-16 rounded object-cover" /> : <ShieldAlert className="h-6 w-6 text-slate-400" />}
                <span className="text-sm font-semibold">{piece ? 'Pièce fournie ✔ (changer)' : 'Ajouter ma pièce d’identité'}</span>
                <input type="file" accept="image/*" className="sr-only" onChange={async (e) => { const p = await lire(e, 1000); if (p) setPiece(p) }} />
              </label>
            </div>
            <div>
              <span className="label">Photos de mes travaux (6 max)</span>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {galerie.map((g, i) => (
                  <div key={i} className="relative">
                    <img src={g} alt="" className="aspect-square w-full rounded-lg object-cover" />
                    <button type="button" onClick={() => setGalerie(galerie.filter((_, j) => j !== i))} className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full bg-white/90" aria-label="Retirer"><X className="h-4 w-4" /></button>
                  </div>
                ))}
                {galerie.length < 6 && (
                  <label className="grid aspect-square cursor-pointer place-items-center rounded-lg border-2 border-dashed border-slate-200 text-slate-400"><Plus className="h-6 w-6" />
                    <input type="file" accept="image/*" className="sr-only" onChange={async (e) => { const p = await lire(e, 900); if (p) setGalerie([...galerie, p]) }} />
                  </label>
                )}
              </div>
            </div>
          </>
        )}
        <Field label="Description"><textarea name="description" defaultValue={moi.description} rows={3} className="field resize-none" /></Field>
        <ErrorBox message={erreur} />
        <button disabled={envoi} className="btn-cta w-full">{envoi && <Loader2 className="h-5 w-5 animate-spin" />} Enregistrer</button>
      </form>
      <div className="card grid gap-2 p-5 sm:grid-cols-2">
        <button onClick={async () => { await deconnexion(); toast('Tu es déconnecté'); nav('/') }} className="btn-ghost"><LogOut className="h-5 w-5" /> Déconnexion</button>
        {moi.suppressionDemandee
          ? <button onClick={async () => { await annulerSuppressionCompte(); toast('Demande de suppression annulée') }} className="btn bg-amber-50 text-amber-800">Suppression demandée · annuler</button>
          : <button onClick={() => setConfirmer(true)} className="btn bg-rouge-50 text-rouge-700 hover:bg-rouge/10"><Trash2 className="h-5 w-5" /> Supprimer mon compte</button>}
      </div>
      {confirmer && (
        <Modal titre="Demander la suppression de ton compte ?" onClose={() => setConfirmer(false)}>
          <p className="text-slate-600">Pour ta sécurité, la suppression d’un compte doit être approuvée par MokeeWork. Ton compte reste actif jusqu’à la décision. Si elle est acceptée, ton profil et tes publications seront supprimés définitivement.</p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button onClick={() => setConfirmer(false)} className="btn-ghost">Garder mon compte</button>
            <button onClick={async () => { await demanderSuppressionCompte(); setConfirmer(false); toast('Demande envoyée à MokeeWork') }} className="btn-cta">Envoyer la demande</button>
          </div>
        </Modal>
      )}
    </div>
  )
}
