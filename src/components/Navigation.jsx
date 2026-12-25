// En-têtes et menu ☰
//  - Accueil : logo + « Publier » + ☰
//  - Toutes les autres pages : barre plein écran « ← Retour » + titre + ☰
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, NavLink, useLocation, useNavigate, useNavigationType, matchPath } from 'react-router-dom'
import { Package, Menu, X, ArrowLeft, Plus, LayoutDashboard, Briefcase, Hammer, Bell, MessageCircle, Heart, Wallet, ShieldCheck, Repeat, LogOut, Home, LogIn, Coins, ClipboardList, FileText, BellRing, Images, Crown, Eye, Users, Settings, LifeBuoy, Info, Headset, Share2, ScrollText, Search, Wrench, CalendarDays, BarChart3, GraduationCap, Ticket, Building2 } from 'lucide-react'
import { waLink } from '../lib/utils'
import { SITE } from '../config'
import Logo from './Logo'
import { Avatar } from './ui'
import { useDB, useMoi } from '../services/db'
import { notifsNonLues, messagesNonLus } from '../services/selectors'
import { enAttenteApprobation } from '../lib/verification'
import { deconnexion, definirDevise, ESPACES, estAdmin, rubriquesDe, MAX_RUBRIQUES } from '../services/api'
import { toast } from './ui'

// ---------------- Pile de navigation interne (pour un « Retour » qui ne tourne pas en rond) ----------------
const pile = []
export function SuiviNavigation() {
  const loc = useLocation()
  const type = useNavigationType()
  useEffect(() => {
    const cle = loc.pathname + loc.search
    if (type === 'POP') {
      const i = pile.lastIndexOf(cle)
      if (i >= 0) pile.splice(i + 1)
      else pile.push(cle)
    } else if (type === 'REPLACE') {
      if (pile.length) pile[pile.length - 1] = cle
      else pile.push(cle)
    } else if (pile[pile.length - 1] !== cle) pile.push(cle)
  }, [loc, type])
  return null
}

// Pages « de passage » vers lesquelles le bouton Retour ne revient jamais
const PASSAGE = ['/connexion', '/bienvenue', '/espace', '/demande', '/paiement']

// Page « parent » logique de chaque page
function parent(pathname, search) {
  const q = new URLSearchParams(search)
  const regles = [
    ['/artisan/:id', '/artisans'],
    ['/offre/:id', '/emplois'],
    ['/formation/:id', '/formations'],
    ['/f/:id', '/formations'],
    ['/mes-entreprises/nouvelle', '/mes-entreprises'],
    ['/mes-entreprises/:id', '/mes-entreprises'],
    ['/mes-entreprises', '/compte'],
    ['/mes-metiers/nouveau', '/mes-metiers'],
    ['/mes-metiers', '/compte'],
    ['/formations/publier', '/compte?onglet=formations'],
    ['/entreprise/:id', '/emplois'],
    ['/demande', q.get('artisan') ? `/artisan/${q.get('artisan')}` : '/artisans'],
    ['/demandes/:id', '/compte'],
    ['/candidature/:id', '/compte?onglet=candidatures'],
    ['/messages/:id', '/messages'],
    ['/messages', '/compte'],
    ['/paiement', '/compte'],
    ['/paiements', '/compte'],
    ['/espace/:type', '/espace'],
    ['/connexion', '/bienvenue'],
  ]
  for (const [motif, cible] of regles) if (matchPath(motif, pathname)) return cible
  return '/'
}

export function useRetour() {
  const nav = useNavigate()
  const loc = useLocation()
  return () => {
    // On remonte à la dernière page DIFFÉRENTE (pas la même page avec d'autres filtres)
    let k = pile.length - 2
    while (k >= 0 && pile[k].split('?')[0] === loc.pathname) k -= 1
    const precedent = k >= 0 ? pile[k] : null
    const ok = precedent && !PASSAGE.some((p) => precedent.split('?')[0] === p)
    if (ok) nav(k - (pile.length - 1))
    else {
      const cible = parent(loc.pathname, loc.search)
      if (pile.length) pile.pop()
      nav(cible, { replace: true })
    }
  }
}

// ---------------- Titre de chaque page ----------------
const TITRES = [
  ['/artisans', 'Artisans'], ['/artisan/:id', 'Profil artisan'], ['/emplois', "Offres d'emploi"], ['/publier', 'Publier'], ['/produits', 'Produits et services'], ['/produit/:id', 'Annonce'], ['/produits/publier', 'Nouvelle annonce'], ['/mes-produits', 'Mes produits et services'],
  ['/contact', 'Contact'], ['/a-propos', 'À propos'], ['/mentions-legales', 'Mentions légales'], ['/cgv', 'CGV'],
  ['/confidentialite', 'Confidentialité'], ['/connexion', 'Connexion WhatsApp'], ['/compte', 'Mon profil'],
  ['/demande', 'Nouvelle demande'], ['/demandes/:id', 'Ma demande'], ['/messages', 'Messages'], ['/messages/:id', 'Discussion'],
  ['/paiement', 'Paiement'], ['/paiements', 'Mes paiements'], ['/favoris', 'Mes favoris'], ['/notifications', 'Notifications'],
  ['/securite', 'Éviter les arnaques'], ['/admin', 'Administration'], ['/candidature/:id', 'Vérifier le candidat'],
  ['/espace', 'Choisir ma rubrique'], ['/espace/:type', 'Mon profil'],
  ['/aide', 'Aide'], ['/parametres', 'Paramètres'], ['/politique-utilisation', "Politique d'utilisation"],
  ['/offre/:id', "Offre d'emploi"], ['/entreprise/:id', 'Entreprise'],
  ['/formations', 'Formations'], ['/formations/publier', 'Publier une formation'], ['/formation/:id', 'Formation'], ['/f/:id', 'Formation'], ['/mes-entreprises', 'Mes entreprises'], ['/mes-entreprises/nouvelle', 'Nouvelle entreprise'], ['/mes-entreprises/:id', 'Mon entreprise'], ['/mes-metiers', 'Mes métiers'], ['/mes-metiers/nouveau', 'Nouveau métier'], ['/formation', 'Formations'], ['/espace/formation', 'Formation'],
]
const titrePour = (p) => TITRES.find(([m]) => matchPath(m, p))?.[1] || 'MokeeWork'

// ---------------- Bouton ☰ (point rouge s'il y a du nouveau) ----------------
function BoutonMenu({ onClick }) {
  const db = useDB()
  const moi = useMoi()
  const nouveau = moi ? notifsNonLues(db, moi.id) + messagesNonLus(db, moi.id) : 0
  return (
    <button onClick={onClick} className="relative grid h-11 w-11 place-items-center rounded-xl text-white hover:bg-white/10" aria-label={`Ouvrir le menu${nouveau ? ` (${nouveau} nouveautés)` : ''}`}>
      <Menu className="h-6 w-6" />
      {nouveau > 0 && <span className="absolute right-1 top-1 grid h-5 min-w-5 place-items-center rounded-full bg-rouge px-1 text-[11px] font-bold ring-2 ring-night">{nouveau > 9 ? '9+' : nouveau}</span>}
    </button>
  )
}

// ---------------- En-tête de l'accueil ----------------
export function EnteteAccueil() {
  const [ouvert, setOuvert] = useState(false)
  const moiEntete = useMoi()
  return (
    <header className="sticky top-0 z-40 bg-night/95 backdrop-blur supports-[backdrop-filter]:bg-night/85">
      <div className="container-x flex h-16 items-center justify-between gap-2">
        <Link to="/" aria-label="MokeeWork, accueil"><Logo /></Link>
        <div className="flex items-center gap-1.5">
          <Link to={moiEntete?.role === 'formateur' ? '/formations/publier' : '/publier'} className="btn-cta !px-4 !py-2.5 text-sm"><Plus className="h-4 w-4" /> Publier</Link>
          <BoutonMenu onClick={() => setOuvert(true)} />
        </div>
      </div>
      {ouvert && <MenuTiroir mode="general" onClose={() => setOuvert(false)} />}
    </header>
  )
}

// ---------------- Barre des pages internes ----------------
export function BarreRetour() {
  const [ouvert, setOuvert] = useState(false)
  const loc = useLocation()
  const retour = useRetour()
  return (
    <header className="sticky top-0 z-40 bg-night text-white" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      <div className="container-x flex h-14 items-center gap-2 !px-2 sm:!px-4">
        <button onClick={retour} className="flex h-11 items-center gap-1.5 rounded-xl pl-2 pr-3 font-semibold hover:bg-white/10" aria-label="Retour">
          <ArrowLeft className="h-5 w-5" /> <span className="text-sm">Retour</span>
        </button>
        <p className="min-w-0 flex-1 truncate text-center text-base font-extrabold">{titrePour(loc.pathname)}</p>
        <BoutonMenu onClick={() => setOuvert(true)} />
      </div>
      {ouvert && <MenuTiroir mode="perso" onClose={() => setOuvert(false)} />}
    </header>
  )
}

// ---------------- Menu ☰ (tiroir à droite) ----------------
function MenuTiroir(props) {
  // Rendu dans <body> : l'en-tête (position collante + flou) ne peut plus le cacher ni le couper
  return createPortal(<MenuContenu {...props} />, document.body)
}

// mode « general » (accueil) : tout le site ; mode « perso » (dans les espaces) : seulement mes outils
function MenuContenu({ onClose, mode = 'general' }) {
  const db = useDB()
  const moi = useMoi()
  const nav = useNavigate()
  const loc = useLocation()
  const [premier] = useState(loc.key)
  // se ferme dès qu'on change de page (y compris un autre onglet du profil)
  useEffect(() => { if (loc.key !== premier) onClose() }, [loc.key]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', k)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = '' }
  }, [onClose])

  const nNotifs = moi ? notifsNonLues(db, moi.id) : 0
  const nMsg = moi ? messagesNonLus(db, moi.id) : 0
  const role = moi?.role
  const nDemandes = moi ? db.demandes.filter((d) => d.artisanUserId === moi.id && d.statut === 'en_attente').length : 0
  const offresIds = moi ? db.emploisCustom.filter((e) => e.entrepriseUserId === moi.id).map((e) => String(e.id)) : []
  const nCand = moi && role === 'entreprise' ? db.candidatures.filter((c) => !c.vueLe && (offresIds.includes(String(c.emploiId)) || db.users.find((u) => u.id === moi.id)?.entreprise === c.entreprise)).length : 0
  const lienInvitation = waLink('', `Je t'invite sur MokeeWork : trouve un artisan, un emploi ou de nouveaux clients partout en RDC. https://${SITE.domaine}`)

  // Liens propres à chaque espace
  const parEspace = {
    client: [
      { to: '/artisans', label: 'Trouver un artisan', icon: Hammer },
      { to: '/produits', label: 'Produits et services', icon: Package },
      { to: '/compte?onglet=demandes', label: 'Mes demandes', icon: ClipboardList },
      { to: '/messages', label: 'Messages', icon: MessageCircle, n: nMsg },
      { to: '/favoris', label: 'Mes artisans favoris', icon: Heart },
    ],
    candidat: [
      { to: '/emplois', label: "Offres d'emploi", icon: Briefcase },
      { to: '/compte?onglet=candidatures', label: 'Mes candidatures', icon: ClipboardList },
      { to: '/compte?onglet=parcours', label: 'Mon parcours et CV', icon: FileText },
      { to: '/compte?onglet=alertes', label: 'Mes alertes emploi', icon: BellRing },
      { to: '/favoris?onglet=emplois', label: 'Offres sauvegardées', icon: Heart },
    ],
    artisan: [
      { to: '/mes-metiers', label: 'Mes métiers', icon: Hammer },
      { to: '/compte?onglet=demandes', label: 'Demandes reçues', icon: ClipboardList, n: nDemandes },
      { to: '/compte?onglet=realisations', label: 'Mes réalisations', icon: Images },
      { to: '/compte?onglet=agenda', label: 'Mon agenda', icon: CalendarDays },
      { to: '/compte?onglet=devis', label: 'Devis et factures', icon: FileText },
      { to: '/compte?onglet=stats', label: 'Mes statistiques', icon: BarChart3 },
      { to: '/compte?onglet=outils', label: 'Mes outils', icon: Wrench },
      { to: '/paiement?objet=abonnement', label: 'Mon abonnement Premium', icon: Crown },
      { to: '/compte?onglet=gains', label: 'Mes gains', icon: Wallet },
      { to: moi?.artisanId ? `/artisan/${moi.artisanId}` : '/compte', label: 'Mon profil public', icon: Eye },
      { to: '/messages', label: 'Messages', icon: MessageCircle, n: nMsg },
      { to: '/emplois', label: "Offres d'emploi", icon: Briefcase },
    ],
    admin: [
      { to: '/admin', label: 'Espace administrateur', icon: ShieldCheck },
    ],
    apprenant: [
      { to: '/formations', label: 'Toutes les formations', icon: GraduationCap },
      { to: '/compte?onglet=mesformations', label: 'Mes inscriptions', icon: Ticket },
      { to: '/compte?onglet=pourmoi', label: 'Formations pour moi', icon: Search },
      { to: '/compte?onglet=interets', label: 'Mes centres d’intérêt', icon: Heart },
      { to: '/emplois', label: "Offres d'emploi", icon: Briefcase },
    ],
    formateur: [
      { to: '/compte?onglet=formations', label: 'Mes formations', icon: GraduationCap },
      { to: '/compte?onglet=inscrits', label: 'Inscrits', icon: Users },
      { to: '/formations/publier', label: 'Publier une formation', icon: Plus },
      { to: '/formations', label: 'Toutes les formations', icon: Search },
      { to: '/paiements', label: 'Mes paiements et reçus', icon: Wallet },
    ],
    entreprise: [
      { to: '/mes-entreprises', label: 'Mes entreprises', icon: Building2 },
      { to: '/compte?onglet=tableau', label: 'Tableau de bord', icon: LayoutDashboard },
      { to: '/compte?onglet=offres', label: 'Mes offres', icon: Briefcase },
      { to: '/mes-produits', label: 'Mes produits et services', icon: Package },
      { to: '/compte?onglet=suivi', label: 'Suivi des candidats', icon: Users },
      { to: '/compte?onglet=talents', label: 'Recherche de talents', icon: Search },
      { to: '/compte?onglet=outils', label: 'Mes outils', icon: Wrench },
      { to: moi ? `/entreprise/${moi.id}` : '/compte', label: 'Ma page entreprise', icon: Eye },
      { to: '/compte?onglet=candidatures', label: 'Candidatures reçues', icon: Users, n: nCand },
      { to: '/publier?onglet=entreprise', label: 'Publier une offre', icon: Plus },
      { to: '/paiements', label: 'Mes paiements et reçus', icon: Wallet },
      { to: '/artisans', label: 'Trouver un artisan', icon: Hammer },
    ],
  }
  const groupesTous = [
    { titre: null, liens: [{ to: '/', label: 'Accueil', icon: Home }, moi ? { to: '/compte', label: 'Mon profil', icon: LayoutDashboard } : { to: '/bienvenue', label: 'Se connecter', icon: LogIn }, (!moi || role === 'admin' || rubriquesDe(moi).some((r) => ['apprenant', 'formateur'].includes(r))) && { to: '/formations', label: 'Formations gratuites', icon: GraduationCap }].filter(Boolean) },
    moi && { titre: ESPACES[role] || 'Administration', liens: parEspace[role] || [] },
    moi && { titre: 'Mon compte', liens: [
      { to: '/notifications', label: 'Notifications', icon: Bell, n: nNotifs },
      !['client', 'candidat'].includes(role) && { to: '/favoris', label: 'Mes favoris', icon: Heart },
      { to: '/parametres', label: 'Paramètres du compte', icon: Settings },
      role !== 'admin' && rubriquesDe(moi).length > 1 && { to: '/espace', label: 'Changer de rubrique', icon: Repeat },
      role !== 'admin' && rubriquesDe(moi).length < MAX_RUBRIQUES && { to: '/parametres#rubriques', label: 'Ajouter une rubrique', icon: Plus },
      estAdmin(moi) && role !== 'admin' && { to: '/admin', label: 'Espace administrateur', icon: ShieldCheck },
    ].filter(Boolean) },
    { titre: 'Aide', liens: [
      { to: '/aide', label: 'Aide et questions fréquentes', icon: LifeBuoy },
      { to: '/aide#comment-ca-marche', label: 'Comment ça marche', icon: Info },
      { to: '/securite', label: 'Éviter les arnaques', icon: ShieldCheck },
      { to: '/contact', label: 'Contacter le support', icon: Headset },
      { href: lienInvitation, label: 'Inviter un ami', icon: Share2 },
      { to: '/politique-utilisation', label: "Politique d'utilisation", icon: ScrollText },
    ] },
  ].filter(Boolean)
  // Dans un espace : seulement le menu personnel (+ accueil et déconnexion)
  // Pages d'arrivée (choix de la rubrique, inscription) : seulement l'aide, rien d'autre avant l'inscription
  const arrivee = (enAttenteApprobation(moi) || !moi) && ['/verification', '/bienvenue', '/connexion', '/espace', '/espace/:type', '/espace/pro', '/espace/formation'].some((m) => matchPath(m, loc.pathname))
  const groupes = arrivee ? groupesTous.filter((g) => g.titre === 'Aide')
    : mode === 'perso' && moi
    ? [{ titre: null, liens: [{ to: '/', label: 'Accueil', icon: Home }, { to: '/compte', label: 'Mon espace', icon: LayoutDashboard }] }, ...groupesTous.slice(1, 3)]
    : groupesTous

  return (
    <div className="fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-label="Menu">
      <button className="absolute inset-0 bg-night-950/60 backdrop-blur-sm" onClick={onClose} aria-label="Fermer le menu" />
      <nav className="absolute inset-y-0 right-0 flex w-[86%] max-w-sm flex-col overflow-y-auto bg-white text-night shadow-2xl" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="flex items-center justify-between bg-night p-4 text-white">
          {moi ? (
            <Link to="/compte" className="flex min-w-0 items-center gap-3">
              <Avatar user={moi} className="h-12 w-12 ring-2 ring-white/20" />
              <span className="min-w-0"><b className="block truncate">{moi.entreprise || moi.nom}</b><span className="text-xs text-slate-300">{ESPACES[role] || 'Administrateur'}</span></span>
            </Link>
          ) : <Logo />}
          <button onClick={onClose} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl hover:bg-white/10" aria-label="Fermer"><X className="h-6 w-6" /></button>
        </div>
        <ul className="flex-1 p-2">
          {groupes.map((g, gi) => (
            <li key={gi} className={gi ? 'mt-2 border-t border-slate-100 pt-2' : ''}>
              {g.titre && <p className="px-3 pb-1 pt-2 text-xs font-bold text-slate-500">{g.titre}</p>}
              <ul>
                {g.liens.map(({ to, href, label, icon: Icon, n }) => (
                  <li key={to || href}>
                    {href ? (
                      <a href={href} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-xl px-3 py-3 text-[16px] font-semibold text-slate-700 hover:bg-slate-50">
                        <Icon className="h-5 w-5 text-night-600" /><span className="flex-1">{label}</span>
                      </a>
                    ) : (
                      <NavLink to={to} end={to === '/'} className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-3 text-[16px] font-semibold ${isActive && !to.includes('?') ? 'bg-night/5 text-night' : 'text-slate-700 hover:bg-slate-50'}`}>
                        <Icon className="h-5 w-5 text-night-600" />
                        <span className="flex-1">{label}</span>
                        {n > 0 && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-rouge px-1.5 text-xs font-bold text-white">{n}</span>}
                      </NavLink>
                    )}
                  </li>
                ))}
              </ul>
            </li>
          ))}
          {!arrivee && <li className="mt-2 border-t border-slate-100 px-3 pt-4">
            <p className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-600"><Coins className="h-4 w-4" /> Devise d'affichage</p>
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
              {['CDF', 'USD'].map((d) => (
                <button key={d} onClick={() => { definirDevise(d); toast(d === 'USD' ? 'Prix affichés en dollars ($)' : 'Prix affichés en francs congolais (CDF)') }}
                  className={`rounded-lg py-2.5 text-sm font-extrabold transition ${db.devise === d ? 'bg-night text-white shadow' : 'text-slate-600'}`} aria-pressed={db.devise === d}>
                  {d === 'USD' ? 'Dollar ($)' : 'Franc (CDF)'}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-xs text-slate-400">1 $ = {new Intl.NumberFormat('fr-FR').format(db.parametres?.tauxUSD || 0).replace(/\s/g, '.')} CDF</p>
          </li>}
        </ul>
        {(!arrivee || moi) && <div className="border-t border-slate-100 p-3">
          {!arrivee && <Link to={moi?.role === 'formateur' ? '/formations/publier' : '/publier'} className="btn-cta w-full"><Plus className="h-5 w-5" /> Publier</Link>}
          {moi && (
            <button onClick={async () => { await deconnexion(); onClose(); toast('Tu es déconnecté'); nav('/bienvenue', { replace: true }) }} className="btn-ghost mt-2 w-full"><LogOut className="h-5 w-5" /> Déconnexion</button>
          )}
        </div>}
      </nav>
    </div>
  )
}
