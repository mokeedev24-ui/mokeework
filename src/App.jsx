import { useEffect } from 'react'
import { Routes, Route, useLocation, Navigate, matchPath } from 'react-router-dom'
import { pixelPage } from './lib/pixel'
import { EnteteAccueil, BarreRetour, SuiviNavigation } from './components/Navigation'
import { Bienvenue, ChoixEspace, EspacePro, FormulaireEspace, HorsEspace } from './pages/Bienvenue'
import { useDB, useMoi } from './services/db'
import Footer from './components/Footer'
import Home from './pages/Home'
import Artisans from './pages/Artisans'
import ArtisanProfile from './pages/ArtisanProfile'
import Emplois from './pages/Emplois'
import Publier from './pages/Publier'
import Contact from './pages/Contact'
import { APropos, MentionsLegales, CGV, Confidentialite, PolitiqueUtilisation } from './pages/Legal'
import Aide from './pages/Aide'
import Parametres from './pages/Parametres'
import NotFound from './pages/NotFound'
import Compte from './pages/Compte'
import { NouvelleDemande, DemandeDetail } from './pages/Demande'
import { MessagesListe, Conversation } from './pages/Messages'
import { Paiement, MesPaiements } from './pages/Paiement'
import Favoris from './pages/Favoris'
import Notifications from './pages/Notifications'
import Securite from './pages/Securite'
import Admin from './pages/Admin'
import Candidature from './pages/Candidature'
import { Offre, PageEntreprise } from './pages/Offre'
import { Formations, FormationDetail, PublierFormation } from './pages/Formations'
import { ChoixFormation } from './pages/EspaceFormation'
import { BarreApercu } from './lib/apercu'
import { MesEntreprises, SuiviEntreprise, NouvelleEntreprise, MesMetiers, NouveauMetier } from './pages/MesActivites'
import { Protege, ToastHost, toast } from './components/ui'
import Verification from './pages/Verification'
import ContactPro from './pages/ContactPro'
import LienPartage from './pages/LienPartage'
import { Produits, ProduitDetail, PublierProduit, MesProduits } from './pages/Produits'
import { SYNC_ACTIF, demarrerSync, jetonServeur, quandRefus } from './services/sync'
import { renvoyerFichiersEnAttente } from './services/fichiers'
import { getDB, modifier } from './services/db'

import { chargerReels, actualiserMesVerifications, synchroniserPublications, enAttenteApprobation, clePro } from './lib/verification'

const TITRES = {
  '/': 'MokeeWork – Trouve un artisan. Trouve un emploi. En RDC.',
  '/artisans': 'Artisans vérifiés à Kinshasa – MokeeWork',
  '/emplois': "Offres d'emploi à Kinshasa – MokeeWork",
  '/publier': 'Publier sur MokeeWork',
  '/contact': 'Contact – MokeeWork',
  '/connexion': 'Connexion – MokeeWork',
  '/compte': 'Mon tableau de bord – MokeeWork',
  '/favoris': 'Mes favoris – MokeeWork',
  '/messages': 'Messages – MokeeWork',
  '/paiements': 'Mes paiements – MokeeWork',
  '/securite': 'Comment éviter les arnaques – MokeeWork',
  '/bienvenue': 'Bienvenue sur MokeeWork',
  '/espace': 'Choisis ton espace – MokeeWork',
  '/formations': 'Formations gratuites en RDC – MokeeWork',
  '/formation': 'Formations gratuites en RDC – MokeeWork',
  '/verification': 'Vérification de mon compte – MokeeWork',
  '/produits': 'Produits et services des entreprises – MokeeWork',
}

// Pages visibles sans être connecté (le reste passe d'abord par le pré-site)
// Visibles aussi sans compte (arrivée par un lien partagé) : le compte n'est demandé qu'au moment d'agir
const VITRINE = ['/artisans', '/artisan/:id', '/emplois', '/offre/:id', '/entreprise/:id', '/formations', '/formation', '/formation/:id', '/f/:id']
const PUBLIQUES = [...VITRINE, '/bienvenue', '/connexion', '/espace', '/espace/:type', '/mentions-legales', '/cgv', '/confidentialite', '/politique-utilisation', '/aide', '/contact', '/a-propos', '/securite', '/admin']
const PRE_SITE = ['/bienvenue', '/espace', '/espace/:type']
// Pages ouvertes pendant l'attente de l'approbation
const PAGES_ATTENTE = ['/verification', '/espace', '/espace/:type', '/parametres', '/notifications', '/aide', '/contact', '/securite', '/politique-utilisation', '/cgv', '/confidentialite', '/mentions-legales', '/admin']
const correspond = (liste, p) => liste.some((m) => matchPath(m, p))

// Une page réservée à certains espaces
function PourEspace({ interdit, children }) {
  const moi = useMoi()
  if (moi && moi.role === interdit) return <HorsEspace pour={interdit === 'candidat' ? 'client' : 'candidat'} />
  return children
}

export default function App() {
  const location = useLocation()
  const { pathname } = location
  useEffect(() => {
    if (location.hash) { setTimeout(() => document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'smooth' }), 150); return }
    window.scrollTo(0, 0)
    document.title = TITRES[pathname] || 'MokeeWork'
    pixelPage()
  }, [pathname])

  const moi = useMoi()
  const db = useDB()
  // Base de données du serveur : envoi et réception automatiques
  useEffect(() => {
    if (!SYNC_ACTIF) return undefined
    const d = getDB()
    const u = d.users.find((x) => x.id === d.session)
    // Compte connecté avant la base de données : une reconnexion l'enregistre sur le serveur
    if (u && (!u.demo || u.compteTest) && !jetonServeur()) {
      modifier((x) => { x.session = null })
      toast('Reconnecte-toi une fois : ton compte va être enregistré sur le serveur MokeeWork.')
    }
    quandRefus(({ refus, session }) => {
      if (session) { modifier((x) => { x.session = null }); toast('Ta session a expiré. Reconnecte-toi.', 'err'); return }
      const r = (refus || []).find((x) => x.raison && !/Exemple/.test(x.raison))
      if (r) toast(r.raison, 'err')
    })
    demarrerSync()
    renvoyerFichiersEnAttente()
    const t = setInterval(renvoyerFichiersEnAttente, 60000)
    return () => clearInterval(t)
  }, [])
  // Profils réels vérifiés (serveur) + suivi des demandes de vérification
  useEffect(() => {
    chargerReels()
    const t = setInterval(() => chargerReels(), 5 * 60 * 1000)
    return () => clearInterval(t)
  }, [])
  useEffect(() => { if (moi?.id) actualiserMesVerifications() }, [moi?.id])
  // Offres et formations des comptes approuvés : envoyées au serveur pour être vues par tous
  useEffect(() => {
    if (!moi?.verifications) return
    const t = setTimeout(() => synchroniserPublications(), 2000)
    return () => clearTimeout(t)
  }, [db, moi?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  // Lien partagé : la publication seule, sans menu ni accès au reste du site
  if (matchPath('/v/:type/:id', pathname)) return <><Routes><Route path="/v/:type/:id" element={<LienPartage />} /></Routes><ToastHost /></>
  if (matchPath('/contact/:type/:id', pathname)) return <><Routes><Route path="/contact/:type/:id" element={<ContactPro />} /></Routes><ToastHost /></>
  // Pré-site : il faut d'abord se connecter (Google ou WhatsApp) puis choisir son espace
  if (!moi && !correspond(PUBLIQUES, pathname)) {
    if (db.connexionEnCours) return <Navigate to="/espace" replace />
    return <Navigate to={`/bienvenue?suite=${encodeURIComponent(pathname + location.search)}`} replace />
  }
  // Compte pro (artisan, entreprise, centre) pas encore approuvé : page d'attente obligatoire
  if (moi && enAttenteApprobation(moi) && !correspond(PAGES_ATTENTE, pathname)) {
    const cle = clePro(moi)
    return <Navigate to={`/verification?cle=${encodeURIComponent(cle)}${moi.verifications?.[cle] ? '' : '&form=1'}`} replace />
  }
  const accueil = pathname === '/'
  const preSite = correspond(PRE_SITE, pathname) && !moi
  const bienvenue = pathname === '/bienvenue'

  return (
    <div className="flex min-h-screen flex-col">
      <SuiviNavigation />
      {accueil ? <EnteteAccueil /> : !bienvenue && <BarreRetour />}
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/bienvenue" element={<Bienvenue />} />
          <Route path="/espace" element={<ChoixEspace />} />
          <Route path="/espace/pro" element={<EspacePro />} />
          <Route path="/espace/formation" element={<ChoixFormation />} />
          <Route path="/formations" element={<Formations />} />
          <Route path="/formations/publier" element={<PublierFormation />} />
          <Route path="/formation/:id" element={<FormationDetail />} />
          <Route path="/formation" element={<Formations />} />
          <Route path="/mes-entreprises" element={<Protege roles={['entreprise']}><MesEntreprises /></Protege>} />
          <Route path="/mes-entreprises/nouvelle" element={<Protege roles={['entreprise']}><NouvelleEntreprise /></Protege>} />
          <Route path="/mes-entreprises/:id" element={<Protege roles={['entreprise']}><SuiviEntreprise /></Protege>} />
          <Route path="/mes-metiers" element={<Protege roles={['artisan']}><MesMetiers /></Protege>} />
          <Route path="/mes-metiers/nouveau" element={<Protege roles={['artisan']}><NouveauMetier /></Protege>} />
          <Route path="/f/:id" element={<FormationDetail />} />
          <Route path="/espace/:type" element={<FormulaireEspace />} />
          <Route path="/artisans" element={<PourEspace interdit="candidat"><Artisans /></PourEspace>} />
          <Route path="/artisan/:id" element={<PourEspace interdit="candidat"><ArtisanProfile /></PourEspace>} />
          <Route path="/emplois" element={<PourEspace interdit="client"><Emplois /></PourEspace>} />
          <Route path="/offre/:id" element={<PourEspace interdit="client"><Offre /></PourEspace>} />
          <Route path="/entreprise/:id" element={<PageEntreprise />} />
          <Route path="/publier" element={<Publier />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/a-propos" element={<APropos />} />
          <Route path="/mentions-legales" element={<MentionsLegales />} />
          <Route path="/cgv" element={<CGV />} />
          <Route path="/confidentialite" element={<Confidentialite />} />
          <Route path="/politique-utilisation" element={<PolitiqueUtilisation />} />
          <Route path="/aide" element={<Aide />} />
          <Route path="/parametres" element={<Protege><Parametres /></Protege>} />
          {/* La connexion WhatsApp est remplacée par e-mail + Google sur /bienvenue */}
          <Route path="/connexion" element={<Navigate to="/bienvenue" replace />} />
          <Route path="/compte" element={<Protege><Compte /></Protege>} />
          <Route path="/demande" element={<Protege><PourEspace interdit="candidat"><NouvelleDemande /></PourEspace></Protege>} />
          <Route path="/demandes/:id" element={<Protege><DemandeDetail /></Protege>} />
          <Route path="/messages" element={<Protege><MessagesListe /></Protege>} />
          <Route path="/messages/:id" element={<Protege><Conversation /></Protege>} />
          <Route path="/paiement" element={<Protege roles={['artisan', 'entreprise', 'formateur']}><Paiement /></Protege>} />
          <Route path="/paiements" element={<Protege><MesPaiements /></Protege>} />
          <Route path="/favoris" element={<Favoris />} />
          <Route path="/notifications" element={<Protege><Notifications /></Protege>} />
          <Route path="/securite" element={<Securite />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/verification" element={<Protege><Verification /></Protege>} />
          <Route path="/produits" element={<Produits />} />
          <Route path="/produit/:id" element={<ProduitDetail />} />
          <Route path="/produits/publier" element={<Protege roles={['entreprise']}><PublierProduit /></Protege>} />
          <Route path="/mes-produits" element={<Protege roles={['entreprise']}><MesProduits /></Protege>} />
          <Route path="/candidature/:id" element={<Protege roles={['entreprise']}><Candidature /></Protege>} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      {/* Le pied de page est masqué seulement dans une conversation (plein écran) */}
      {/* Le bas de page (MokeeWork, Informations, Nous joindre) n'apparaît que sur l'accueil */}
      {accueil && <Footer />}
      <ToastHost />
      <BarreApercu />
    </div>
  )
}
