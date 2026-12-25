// Pré-site : la porte d'entrée de MokeeWork
//  1) /bienvenue  : se connecter avec Google (ou WhatsApp)
//  2) /espace     : choisir son espace (Trouver un emploi / Trouver un artisan / Proposer mes services - Recruter)
//  3) /espace/:type : formulaire du profil
import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { GraduationCap } from 'lucide-react'
import { ChampsApprenant, ChampsFormateur } from './EspaceFormation'
import { Briefcase, Hammer, Building2, Plus, BookOpen, Loader2, ShieldCheck, Eye, EyeOff, TrendingUp, Users, Check, Camera, UserRound, ChevronRight, ArrowLeft } from 'lucide-react'
import Logo from '../components/Logo'
import { WhatsAppIcon } from '../components/Icons'
import { Field, ErrorBox } from '../components/FormBits'
import { Avatar, Modal, toast } from '../components/ui'
import { useDB, useMoi, getDB } from '../services/db'
import { dispense } from '../lib/verification'
import { connexionGoogle, connexionEmail, creerCompteEmail, rejoindreEspace, changerEspace, espaceComplet, annulerConnexion, afficherTel, ESPACES, rubriquesDe, MAX_RUBRIQUES } from '../services/api'
import { compresserImage } from '../lib/image'
import { EditeurRealisations, problemeRealisations, EditeurPhotosEntreprise } from '../components/Realisations'
import { TYPES_PHOTOS_ENTREPRISE } from '../data/entreprises'
import { useMonnaie } from '../lib/monnaie'
import { QUARTIERS, METIERS } from '../data/referentiels'
import { TARIFS, SITE } from '../config'
import { lireConfig } from '../lib/configDistante'
import { memoriserSuite, reprendreSuite, lireSuite, espacePourSuite } from '../lib/compte'
import { waLink } from '../lib/utils'

// ======================= 1. Connexion =======================
export function Bienvenue() {
  const moi = useMoi()
  const db = useDB()
  const [params] = useSearchParams()
  const nav = useNavigate()
  const suite = params.get('suite') || '/'
  const [mode, setMode] = useState('connexion') // connexion | inscription
  const [voir, setVoir] = useState(false)
  const [charge, setCharge] = useState(false)
  const [erreur, setErreur] = useState('')
  const [oubli, setOubli] = useState(false)

  if (suite !== '/') memoriserSuite(suite)
  if (moi) { if (suite !== '/') reprendreSuite(); return <Navigate to={moi.role === 'admin' && suite === '/' ? '/admin' : suite} replace /> }
  if (db.connexionEnCours) return <Navigate to="/espace" replace />

  async function soumettre(ev) {
    ev.preventDefault()
    const f = Object.fromEntries(new FormData(ev.currentTarget))
    setErreur(''); setCharge(true)
    try {
      const r = mode === 'connexion' ? await connexionEmail(f) : await creerCompteEmail(f)
      nav(r.admin ? '/admin' : r.nouveau ? '/espace' : (reprendreSuite() || suite), { replace: true })
    } catch (x) { setErreur(x.message) }
    setCharge(false)
  }
  async function apresGoogle(profil) {
    setErreur('')
    try {
      const r = await connexionGoogle(profil)
      nav(r.admin ? '/admin' : r.nouveau ? '/espace' : (reprendreSuite() || suite), { replace: true })
    } catch (x) { setErreur(x.message) }
  }

  return (
    <section className="relative min-h-[100dvh] overflow-hidden bg-night text-white">
      <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-cta/25 blur-3xl" />
      <div className="container-x relative flex min-h-[100dvh] max-w-md flex-col justify-center py-10">
        <Logo />
        <h1 className="mt-7 text-[2rem] font-extrabold leading-[1.1] tracking-tight" style={{ textWrap: 'balance' }}>
          Trouve un artisan.<br />Trouve un emploi.<br /><span className="text-ciel">En RDC.</span>
        </h1>
        <p className="mt-3 text-slate-200">Connecte-toi pour entrer dans MokeeWork. C'est gratuit et ça prend 1 minute.</p>

        <form onSubmit={soumettre} className="mt-7 space-y-3 rounded-2xl bg-white p-5 text-night shadow-2xl">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1" role="tablist">
            {[['connexion', 'Se connecter'], ['inscription', 'Créer un compte']].map(([id, l]) => (
              <button key={id} type="button" role="tab" aria-selected={mode === id} onClick={() => { setMode(id); setErreur('') }}
                className={`rounded-lg py-2.5 text-sm font-bold ${mode === id ? 'bg-night text-white shadow' : 'text-slate-600'}`}>{l}</button>
            ))}
          </div>
          <Field label="Adresse e-mail">
            <input name="email" type="email" required autoComplete="email" inputMode="email" className="field" placeholder="toi@gmail.com" />
          </Field>
          <Field label={mode === 'connexion' ? 'Mot de passe' : 'Choisis un mot de passe MokeeWork'} hint={mode === 'inscription' ? '8 caractères minimum. Pas le mot de passe de ta boîte e-mail.' : undefined}>
            <span className="relative block">
              <input name="motDePasse" type={voir ? 'text' : 'password'} required minLength={mode === 'inscription' ? 8 : 1} autoComplete={mode === 'connexion' ? 'current-password' : 'new-password'} className="field pr-12" />
              <button type="button" onClick={() => setVoir(!voir)} className="absolute right-1 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-lg text-slate-600 hover:bg-slate-100" aria-label={voir ? 'Cacher le mot de passe' : 'Voir le mot de passe'}>
                {voir ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </span>
          </Field>
          {mode === 'inscription' && (
            <Field label="Confirme le mot de passe">
              <input name="confirmation" type={voir ? 'text' : 'password'} required minLength={8} autoComplete="new-password" className="field" />
            </Field>
          )}
          <ErrorBox message={erreur} />
          <button disabled={charge} className="btn-cta w-full !py-4 text-base">{charge && <Loader2 className="h-5 w-5 animate-spin" />} {mode === 'connexion' ? 'Se connecter' : 'Créer mon compte'}</button>
          {mode === 'connexion' && <button type="button" onClick={() => setOubli(true)} className="w-full py-1 text-sm font-semibold text-night-600">Mot de passe oublié ?</button>}

          <div className="flex items-center gap-3 text-xs text-slate-600"><span className="h-px flex-1 bg-slate-200" /> ou <span className="h-px flex-1 bg-slate-200" /></div>
          <BoutonGoogle onProfil={apresGoogle} />
        </form>

        <p className="mt-5 flex items-start gap-2 text-xs text-slate-300"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand" /><span>En continuant, tu acceptes les <Link to="/cgv" className="underline">CGV</Link> et la <Link to="/confidentialite" className="underline">politique de confidentialité</Link>. Nous ne publions jamais ton e-mail.</span></p>
      </div>
      {oubli && (
        <Modal titre="Mot de passe oublié" onClose={() => setOubli(false)}>
          <p className="text-slate-600">Écris-nous depuis l'adresse e-mail de ton compte à <b>{SITE.email}</b> ou sur WhatsApp : nous t'aidons à récupérer ton accès.</p>
          <p className="mt-2 text-sm text-slate-600">Astuce : si ton compte utilise la même adresse Gmail, « Continuer avec Google » te connecte sans mot de passe.</p>
          <a href={waLink(SITE.whatsapp, "Bonjour MokeeWork, j'ai oublié le mot de passe de mon compte. Mon e-mail : ")} target="_blank" rel="noopener noreferrer" className="btn-wa mt-4 w-full"><WhatsAppIcon className="h-5 w-5" /> Écrire sur WhatsApp</a>
        </Modal>
      )}
    </section>
  )
}

function LogoGoogle() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  )
}

// Bouton officiel « Continuer avec Google » : ouvre la vraie fenêtre Google
// où l'utilisateur choisit son adresse. Nécessite l'identifiant client (config.json).
// Navigateurs intégrés (Facebook, Instagram, TikTok, WhatsApp…) : Google y bloque la connexion
const UA = typeof navigator !== 'undefined' ? navigator.userAgent || '' : ''
const DANS_APPLI = /FBAN|FBAV|FB_IAB|FBIOS|Instagram|musical_ly|Bytedance|TikTok|Snapchat|Line\/|WhatsApp|MicroMessenger|; wv\)/i.test(UA)
const ANDROID = /Android/i.test(UA)
let scriptGoogle = null
function chargerGoogle() {
  if (window.google?.accounts?.id) return Promise.resolve()
  if (!scriptGoogle) {
    scriptGoogle = new Promise((ok, ko) => {
      const sc = document.createElement('script')
      sc.src = 'https://accounts.google.com/gsi/client'; sc.async = true
      sc.onload = () => (window.google?.accounts?.id ? ok() : ko(new Error('gsi')))
      sc.onerror = () => { scriptGoogle = null; sc.remove(); ko(new Error('gsi')) }
      setTimeout(() => { if (!window.google?.accounts?.id) { scriptGoogle = null; ko(new Error('lent')) } }, 12000)
      document.head.appendChild(sc)
    })
  }
  return scriptGoogle
}

function BoutonGoogle({ onProfil }) {
  const ref = useRef(null)
  const [etat, setEtat] = useState(DANS_APPLI ? 'appli' : 'chargement') // chargement | pret | absent | erreur | appli
  const [essai, setEssai] = useState(0)
  const rappel = useRef(onProfil)
  rappel.current = onProfil
  useEffect(() => {
    if (etat === 'appli') return
    let fini = false
    setEtat('chargement')
    lireConfig().then(({ googleClientId }) => {
      if (fini) return
      if (!googleClientId) return setEtat('absent')
      chargerGoogle().then(() => {
        if (fini || !ref.current) return
        try {
          window.google.accounts.id.initialize({
            client_id: googleClientId,
            ux_mode: 'popup',
            callback: (rep) => {
              try {
                const b64 = rep.credential.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
                const p = JSON.parse(decodeURIComponent(escape(atob(b64))))
                rappel.current({ sub: p.sub, email: p.email, nom: p.name, photo: p.picture, credential: rep.credential })
              } catch { setEtat('erreur') }
            },
          })
          setEtat('pret')
          // Le bouton officiel est dessiné une fois la zone visible (sinon sa largeur vaut 0)
          requestAnimationFrame(() => {
            if (!ref.current) return
            ref.current.innerHTML = ''
            const largeur = Math.max(240, Math.min(400, ref.current.offsetWidth || 320))
            window.google.accounts.id.renderButton(ref.current, { theme: 'outline', size: 'large', shape: 'rectangular', text: 'continue_with', locale: 'fr', logo_alignment: 'center', width: largeur })
          })
        } catch { setEtat('erreur') }
      }).catch(() => !fini && setEtat('erreur'))
    })
    return () => { fini = true }
  }, [essai]) // eslint-disable-line react-hooks/exhaustive-deps

  const lienIci = typeof location !== 'undefined' ? location.href : 'https://mokeework.com'
  const ouvrirChrome = `intent://${lienIci.replace(/^https?:\/\//, '')}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(lienIci)};end`

  if (etat === 'appli') {
    return (
      <div className="space-y-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200">
        <p><b>Connexion Google impossible ici.</b> Tu as ouvert MokeeWork dans l'application (Facebook, TikTok, Instagram, WhatsApp…). Google y bloque la connexion.</p>
        {ANDROID
          ? <a href={ouvrirChrome} className="btn w-full bg-white !py-3 text-night ring-1 ring-slate-300"><LogoGoogle /> Ouvrir dans Chrome</a>
          : <p>Appuie sur <b>⋯</b> ou <b>⇧</b> en haut ou en bas de l'écran, puis <b>« Ouvrir dans Safari »</b> (ou dans le navigateur).</p>}
        <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(lienIci); toast('Lien copié : colle-le dans Chrome ou Safari') } catch { toast('Copie impossible', 'err') } }} className="btn-ghost w-full !py-2 text-sm">Copier le lien de la page</button>
        <p className="text-xs">Ou connecte-toi avec ton e-mail et un mot de passe juste au-dessus : ça marche partout.</p>
        <button type="button" onClick={() => setEtat('chargement') || setEssai((n) => n + 1)} className="w-full text-xs font-semibold underline">Essayer Google quand même</button>
      </div>
    )
  }
  return (
    <div>
      <div ref={ref} className={`flex w-full justify-center ${etat === 'pret' ? 'min-h-[44px]' : 'hidden'}`} />
      {etat !== 'pret' && (
        <button type="button" disabled={etat === 'chargement'} onClick={() => setEssai((n) => n + 1)} className="btn w-full bg-white !py-3.5 text-night ring-1 ring-slate-300" aria-describedby="google-info">
          {etat === 'chargement' ? <Loader2 className="h-5 w-5 animate-spin" /> : <LogoGoogle />} {etat === 'erreur' ? 'Réessayer avec Google' : 'Continuer avec Google'}
        </button>
      )}
      {etat === 'absent' && <p id="google-info" className="mt-2 text-center text-xs text-slate-600">Connexion Google en cours d'activation. Utilise ton e-mail pour l'instant.</p>}
      {etat === 'erreur' && <p id="google-info" className="mt-2 text-center text-xs text-rouge">Google ne répond pas (réseau lent ou bloqué). Appuie pour réessayer, ou utilise ton e-mail.</p>}
    </div>
  )
}

// ======================= 2. Choix de l'espace =======================
// Les 6 rubriques, toutes visibles dès l'arrivée
export const BLOCS = [
  { id: 'candidat', type: 'emploi', titre: 'Trouver un emploi', texte: 'Je cherche du travail. Je veux voir les offres et postuler.', icon: Briefcase, couleur: 'bg-brand' },
  { id: 'client', type: 'client', titre: 'Trouver un artisan', texte: "J'ai besoin d'un service : plombier, électricien, coiffeuse…", icon: Hammer, couleur: 'bg-cta' },
  { id: 'artisan', type: 'artisan', titre: 'Je propose mes services', texte: 'Je suis artisan : plombier, électricien, coiffeuse… Je publie mon profil et je reçois des clients.', icon: TrendingUp, couleur: 'bg-amber-500' },
  { id: 'entreprise', type: 'entreprise', titre: 'Je recrute', texte: 'Je suis une entreprise. Je publie mes offres d’emploi et je reçois des candidatures.', icon: Building2, couleur: 'bg-night' },
  { id: 'apprenant', type: 'apprenant', titre: 'Me former', texte: 'Je veux apprendre un métier ou suivre une formation près de chez moi.', icon: GraduationCap, couleur: 'bg-violet-600' },
  { id: 'formateur', type: 'formateur', titre: 'Proposer une formation', texte: 'Je suis un centre de formation ou un formateur. Je publie mes formations.', icon: BookOpen, couleur: 'bg-fuchsia-600' },
]

export function ChoixEspace() {
  const moi = useMoi()
  const db = useDB()
  const nav = useNavigate()
  const c = db.connexionEnCours
  const suite = espacePourSuite(lireSuite())
  const conseil = suite === 'formation' ? 'apprenant' : suite
  if (!moi && !c) return <Navigate to="/bienvenue" replace />
  // Connecté : seulement ses rubriques (2 au maximum)
  const mes = rubriquesDe(moi)
  const blocs = moi ? BLOCS.filter((b) => mes.includes(b.id)) : BLOCS

  async function choisir(b) {
    if (moi && espaceComplet(moi, b.id)) {
      try { await changerEspace(b.id) } catch (e) { return toast(e.message, 'err') }
      toast(`Tu es dans la rubrique « ${b.titre} »`)
      return nav(reprendreSuite() || SUITE[b.id] || '/compte', { replace: true })
    }
    nav(`/espace/${b.type}`)
  }

  return (
    <section className="min-h-[80vh] bg-slate-50 pb-12">
      <div className="bg-night pb-16 pt-8 text-white">
        <div className="container-x max-w-xl">
          <p className="text-sm text-slate-300">{moi ? `Connecté : ${moi.nom}` : c?.email ? `Connecté avec ${c.email}` : `Numéro vérifié : ${afficherTel(c.telephone)}`}</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight">{moi ? 'Mes rubriques' : 'Tu viens pour…'}</h1>
          {moi ? <p className="mt-1 text-slate-300">Rubrique actuelle : <b className="text-white">{BLOCS.find((b) => b.id === moi.role)?.titre || ESPACES[moi.role]}</b></p>
            : <p className="mt-1 text-slate-300">Choisis une rubrique. Tu pourras en ajouter une deuxième plus tard dans les paramètres de ton profil.</p>}
        </div>
      </div>
      <div className="container-x -mt-10 max-w-xl space-y-3">
        {conseil && !moi && <p className="card flex items-start gap-2 p-4 text-sm font-semibold text-night ring-2 ring-brand"><Check className="mt-0.5 h-4 w-4 shrink-0 text-brand" /> Pour continuer là où tu étais, choisis « {BLOCS.find((b) => b.id === conseil)?.titre} ».</p>}
        {blocs.map((b) => {
          const { id, titre, texte, icon: Icon, couleur } = b
          const actif = moi && id === moi.role
          return (
            <button key={id} onClick={() => choisir(b)} className={`card flex w-full items-center gap-4 p-5 text-left transition hover:-translate-y-0.5 ${actif ? 'ring-2 ring-night' : ''}`}>
              <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-white ${couleur}`}><Icon className="h-7 w-7" /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-extrabold">{titre}</span>
                <span className="text-sm text-slate-600">{texte}</span>
                {actif && <span className="chip mt-1 bg-night text-white">Rubrique actuelle</span>}
                {!actif && !moi && conseil === id && <span className="chip mt-1 bg-brand text-white">Conseillé pour continuer</span>}
              </span>
              <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" />
            </button>
          )
        })}
        {moi && mes.length < MAX_RUBRIQUES && (
          <Link to="/parametres#rubriques" className="card flex w-full items-center gap-4 border-2 border-dashed border-slate-300 p-5 text-left">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-slate-100 text-night"><Plus className="h-7 w-7" /></span>
            <span className="min-w-0 flex-1"><span className="block text-lg font-extrabold">Ajouter une 2e rubrique</span><span className="text-sm text-slate-600">Facultatif, dans les paramètres de ton profil.</span></span>
          </Link>
        )}
        {moi && mes.length >= MAX_RUBRIQUES && <p className="text-center text-sm text-slate-500">2 rubriques par compte au maximum.</p>}
        {!moi && <button onClick={async () => { await annulerConnexion(); nav('/bienvenue', { replace: true }) }} className="w-full py-3 text-sm font-semibold text-slate-600">Utiliser un autre compte</button>}
      </div>
    </section>
  )
}

// ======================= Espace pro : tarifs + 2 choix =======================
export function EspacePro() {
  const moi = useMoi()
  const db = useDB()
  const nav = useNavigate()
  const { double } = useMonnaie()
  if (!moi && !db.connexionEnCours) return <Navigate to="/bienvenue" replace />

  async function aller(type) {
    if (moi && espaceComplet(moi, type)) {
      await changerEspace(type)
      return nav(reprendreSuite() || (type === 'artisan' ? '/publier' : '/publier?onglet=entreprise'))
    }
    nav(`/espace/${type}`)
  }

  return (
    <section className="min-h-[80vh] bg-slate-50 pb-12">
      <div className="bg-night pb-16 pt-8 text-white">
        <div className="container-x max-w-2xl">
          <h1 className="text-3xl font-extrabold tracking-tight">Tu es artisan ou tu recrutes ?</h1>
          <p className="mt-2 text-slate-300">Artisans : sois en haut des résultats dans ta commune pour {double(TARIFS.artisanMensuel, 'USD')} par mois. Entreprises : publie ton offre pour {double(TARIFS.offreEmploi, 'USD')}.</p>
        </div>
      </div>
      <div className="container-x -mt-10 grid max-w-2xl gap-4 sm:grid-cols-2">
        <CartePro icon={TrendingUp} titre="Je suis artisan" prix={double(TARIFS.artisanMensuel, 'USD')} periode="par mois"
          points={['Ton profil avec photos, services et prix', 'En haut des résultats de ta commune', 'Badge vert « Vérifié » après contrôle', 'Contacts illimités, sans commission']}
          bouton="Publier mon profil" onClick={() => aller('artisan')} />
        <CartePro icon={Users} titre="Je suis une entreprise" prix={double(TARIFS.offreEmploi, 'USD')} periode="par offre"
          points={['Ton offre en ligne pendant 30 jours', 'Candidatures avec CV dans MokeeWork', 'Retenir, appeler, engager en ligne', 'Mise en avant sur la page d’accueil']}
          bouton="Publier une offre" onClick={() => aller('entreprise')} />
      </div>
    </section>
  )
}

function CartePro({ icon: Icon, titre, prix, periode, points, bouton, onClick }) {
  return (
    <div className="card flex flex-col p-6">
      <div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-night text-white"><Icon className="h-5 w-5" /></span><h2 className="text-lg font-extrabold">{titre}</h2></div>
      <p className="mt-4 text-2xl font-extrabold leading-tight">{prix} <span className="text-sm font-semibold text-slate-600">{periode}</span></p>
      <ul className="mt-4 flex-1 space-y-2">{points.map((p) => <li key={p} className="flex gap-2 text-[15px]"><Check className="mt-0.5 h-5 w-5 shrink-0 text-brand" />{p}</li>)}</ul>
      <button onClick={onClick} className="btn-cta mt-5 w-full !py-4 text-base">{bouton}</button>
    </div>
  )
}

// ======================= 3. Formulaires de profil =======================
const TYPES = { emploi: 'candidat', client: 'client', artisan: 'artisan', entreprise: 'entreprise', apprenant: 'apprenant', formateur: 'formateur' }
const SUITE = { candidat: '/emplois', client: '/artisans', artisan: '/compte', entreprise: '/publier?onglet=entreprise', apprenant: '/formations', formateur: '/formations/publier' }

export function FormulaireEspace() {
  const { type } = useParams()
  const espace = TYPES[type]
  const moi = useMoi()
  const db = useDB()
  const nav = useNavigate()
  const c = db.connexionEnCours
  const [photo, setPhoto] = useState(moi?.photo || c?.photo || null)
  const [piece, setPiece] = useState(null)
  const [erreur, setErreur] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const [metier, setMetier] = useState('')
  const [realisations, setRealisations] = useState([])
  const [photosEnt, setPhotosEnt] = useState({})
  if (!espace) return <Navigate to="/espace" replace />
  if (!moi && !c) return <Navigate to="/bienvenue" replace />
  // 2 rubriques par compte au maximum
  if (moi && !rubriquesDe(moi).includes(espace) && rubriquesDe(moi).length >= MAX_RUBRIQUES) {
    return (
      <section className="min-h-[60vh] bg-slate-50 py-12"><div className="container-x max-w-md">
        <div className="card space-y-3 p-6 text-center">
          <p className="text-lg font-extrabold">Tu as déjà 2 rubriques</p>
          <p className="text-slate-600">Un compte MokeeWork peut avoir 2 rubriques au maximum : une choisie à l’inscription et une autre ajoutée dans les paramètres.</p>
          <Link to="/espace" className="btn-cta w-full">Voir mes rubriques</Link>
        </div>
      </div></section>
    )
  }

  const telConnu = moi?.telephone || c?.telephone
  const id = moi?.identite || {}
  const adr = moi?.adresse || {}
  const titres = { candidat: 'Ton profil de candidat', client: 'Ton profil', artisan: 'Ton profil artisan', entreprise: 'Ton entreprise', apprenant: 'Ton profil d’apprenant', formateur: 'Ton centre de formation' }
  const intro = {
    candidat: "Remplis tes informations comme sur ta carte d'électeur ou ton passeport. Ton CV, tu l'enverras en postulant à une offre.",
    client: 'Ton adresse aide les artisans à savoir où intervenir.',
    artisan: 'Les clients de ta commune te trouveront et te contacteront sur WhatsApp.',
    entreprise: 'Ces informations apparaissent sur tes offres d’emploi.',
    apprenant: 'Gratuit. Inscris-toi ensuite aux formations en 1 minute.',
    formateur: 'Ces informations apparaissent sur tes formations. Les apprenants s’inscrivent gratuitement.',
  }

  async function lire(e, set, max) {
    try { set(await compresserImage(e.target.files?.[0], max)) } catch (x) { setErreur(x.message) }
  }
  async function soumettre(ev) {
    ev.preventDefault()
    const fd = new FormData(ev.currentTarget)
    const f = Object.fromEntries(fd)
    f.interets = fd.getAll('interets'); f.domainesFormation = fd.getAll('domainesFormation')
    if (f.metier === 'Autre') f.metier = (f.autreMetier || '').trim()
    if (espace === 'artisan' && !moi?.artisanId) {
      const pb = problemeRealisations(realisations)
      if (pb) { setErreur(pb); window.scrollTo({ top: 0, behavior: 'smooth' }); return }
    }
    if (espace === 'entreprise' && !moi?.entreprise) {
      const manque = !photo ? 'Ajoute le logo de ton entreprise (obligatoire).' : TYPES_PHOTOS_ENTREPRISE.some((t) => !photosEnt[t.cle]) ? 'Ajoute les 4 photos de ton entreprise : façade, avenue, intérieur et équipe au travail.' : null
      if (manque) { setErreur(manque); window.scrollTo({ top: 0, behavior: 'smooth' }); return }
    }
    setErreur(''); setEnvoi(true)
    try {
      await rejoindreEspace(espace, { ...f, photo, pieceIdentite: piece, realisations, photosEntreprise: photosEnt })
      // Rubriques pro : formulaire de vérification complet, puis page d'attente jusqu'à l'approbation
      const cle = { artisan: 'artisan', entreprise: 'entreprise:principale', formateur: 'formation' }[espace]
      if (cle && !dispense(getDB().users.find((u) => u.id === getDB().session))) {
        toast('Étape suivante : vérification de ton compte')
        return nav(`/verification?cle=${encodeURIComponent(cle)}&form=1`, { replace: true })
      }
      toast('Profil enregistré. Bienvenue !')
      nav(reprendreSuite() || SUITE[espace], { replace: true })
    } catch (x) { setErreur(x.message); window.scrollTo({ top: 0, behavior: 'smooth' }) }
    setEnvoi(false)
  }

  return (
    <section className="bg-slate-50 pb-16">
      <div className="bg-night pb-16 pt-6 text-white">
        <div className="container-x max-w-2xl">
          <p className="text-sm text-slate-300">{ESPACES[espace]}</p>
          <h1 className="text-3xl font-extrabold tracking-tight">{titres[espace]}</h1>
          <p className="mt-1 text-slate-300">{intro[espace]}</p>
        </div>
      </div>
      <form onSubmit={soumettre} className="container-x -mt-10 max-w-2xl space-y-4" noValidate={false}>
        <ErrorBox message={erreur} />

        <Section titre={espace === 'entreprise' ? 'Logo' : espace === 'formateur' ? 'Logo du centre (ou ta photo)' : 'Photo'}>
          <label className="flex cursor-pointer items-center gap-4">
            <Avatar photo={photo} nom={moi?.nom || c?.nom || '?'} className="h-16 w-16 text-lg" />
            <span className="btn-ghost !py-2 text-sm"><Camera className="h-4 w-4" /> {photo ? 'Changer' : 'Ajouter'} {espace === 'entreprise' ? 'le logo' : 'ma photo'}</span>
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => lire(e, setPhoto, 700)} />
          </label>
          {espace === 'entreprise' ? <p className="text-xs font-semibold text-slate-600">Le logo est obligatoire.</p> : espace !== 'artisan' && <p className="text-xs text-slate-600">Facultatif.</p>}
        </Section>

        {espace === 'candidat' && (
          <Section titre="Identité">
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Nom"><input name="nomFamille" required defaultValue={id.nom || ''} className="field" placeholder="Kanku" autoComplete="family-name" /></Field>
              <Field label="Postnom"><input name="postnom" defaultValue={id.postnom || ''} className="field" placeholder="Tshala" /></Field>
              <Field label="Prénom"><input name="prenom" required defaultValue={id.prenom || ''} className="field" placeholder="Merveille" autoComplete="given-name" /></Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Sexe">
                <select name="sexe" required defaultValue={id.sexe || ''} className="field"><option value="" disabled>Choisis</option><option>Féminin</option><option>Masculin</option></select>
              </Field>
              <Field label="Date de naissance"><input name="dateNaissance" type="date" required defaultValue={id.dateNaissance || ''} max={new Date().toISOString().slice(0, 10)} className="field" /></Field>
              <Field label="Lieu de naissance"><input name="lieuNaissance" required defaultValue={id.lieuNaissance || ''} className="field" placeholder="Kinshasa" /></Field>
              <Field label="Nationalité"><input name="nationalite" required defaultValue={id.nationalite || 'Congolaise'} className="field" /></Field>
            </div>
            <Field label="État civil (facultatif)">
              <select name="etatCivil" defaultValue={id.etatCivil || ''} className="field"><option value="">—</option><option>Célibataire</option><option>Marié(e)</option><option>Divorcé(e)</option><option>Veuf / veuve</option></select>
            </Field>
            <p className="flex items-start gap-2 rounded-xl bg-sky-50 p-3 text-xs text-sky-800"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" /> Nous ne demandons pas le numéro de ta carte d'électeur ou de ton passeport. Tes informations ne sont montrées qu'aux entreprises où tu postules.</p>
          </Section>
        )}

        {espace === 'entreprise' && (
          <Section titre="Entreprise">
            <Field label="Nom de l'entreprise"><input name="entreprise" required defaultValue={moi?.entreprise || ''} className="field" placeholder="Ex : Kin Market Express" autoComplete="organization" /></Field>
            <Field label="Nom du recruteur"><input name="nom" required minLength={3} defaultValue={moi?.nom || c?.nom || ''} className="field" /></Field>
            <Field label="Présentation"><textarea name="description" required minLength={20} rows={3} defaultValue={moi?.description || ''} className="field resize-none" placeholder="Activité, nombre d'employés, adresse du siège…" /></Field>
          </Section>
        )}

        {espace === 'formateur' && (
          <Section titre="Ton centre">
            <ChampsFormateur moi={moi} />
          </Section>
        )}

        {espace === 'apprenant' && (
          <Section titre="Toi">
            <Field label="Nom complet"><input name="nom" required minLength={3} defaultValue={moi?.nom || c?.nom || ''} className="field" autoComplete="name" /></Field>
            <ChampsApprenant moi={moi} />
          </Section>
        )}

        {(espace === 'client' || espace === 'artisan') && (
          <Section titre="Toi">
            <Field label="Nom complet"><input name="nom" required minLength={3} defaultValue={moi?.nom || c?.nom || ''} className="field" autoComplete="name" /></Field>
          </Section>
        )}

        {espace === 'artisan' && (
          <Section titre="Ton métier">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Métier">
                <select name="metier" required value={metier} onChange={(e) => setMetier(e.target.value)} className="field">
                  <option value="" disabled>Choisis</option>
                  {METIERS.map((m) => <option key={m}>{m}</option>)}
                  <option value="Autre">Autre métier…</option>
                </select>
              </Field>
              <Field label="Années d'expérience"><input name="experience" type="number" min={0} max={60} inputMode="numeric" className="field" placeholder="5" /></Field>
            </div>
            {metier === 'Autre' && <Field label="Ton métier"><input name="autreMetier" required className="field" placeholder="Ex : Tapissier" /></Field>}
            <div className="grid grid-cols-[1fr_110px] gap-3">
              <Field label="Prix de départ"><input name="prix" required type="number" min={1} step="any" inputMode="decimal" className="field" placeholder="25000" /></Field>
              <Field label="Devise"><select name="devise" defaultValue="CDF" className="field"><option value="CDF">CDF</option><option value="USD">USD ($)</option></select></Field>
            </div>
            <Field label="Description de tes services"><textarea name="description" required minLength={20} rows={3} className="field resize-none" placeholder="Ton expérience, tes services, les communes où tu te déplaces…" /></Field>
            <Field label="Jours et heures de travail"><input name="horaires" className="field" placeholder="Ex : Lundi – samedi, 8 h – 18 h" /></Field>
            <div>
              <span className="label">Pièce d'identité (pour le badge Vérifié)</span>
              <label className="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 p-3">
                {piece ? <img src={piece} alt="" className="h-12 w-16 rounded object-cover" /> : <ShieldCheck className="h-6 w-6 text-slate-400" />}
                <span className="text-sm"><b className="block">{piece ? 'Pièce ajoutée ✔' : "Photo de ta carte d'électeur, passeport ou permis"}</b><span className="text-slate-600">Jamais publiée. Avec ta photo, elle donne droit au badge Vérifié.</span></span>
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => lire(e, setPiece, 1000)} />
              </label>
            </div>
          </Section>
        )}

        {espace === 'entreprise' && !moi?.entreprise && (
          <Section titre="Photos de l'entreprise">
            <EditeurPhotosEntreprise valeur={photosEnt} onChange={setPhotosEnt} types={TYPES_PHOTOS_ENTREPRISE} />
          </Section>
        )}

        {espace === 'artisan' && !moi?.artisanId && (
          <Section titre="Mes réalisations">
            <EditeurRealisations valeur={realisations} onChange={setRealisations} metier={metier !== 'Autre' ? metier : ''} />
          </Section>
        )}

        <Section titre="Adresse">
          <Field label="Commune">
            <select name="commune" required defaultValue={moi?.quartier || ''} className="field">
              <option value="" disabled>Choisis ta commune</option>
              {QUARTIERS.map((q) => <option key={q}>{q}</option>)}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Quartier"><input name="quartierAdresse" required={['candidat', 'client'].includes(espace)} defaultValue={adr.quartier || ''} className="field" placeholder="Ex : Matonge" /></Field>
            <Field label="Avenue"><input name="avenue" required={['candidat', 'client'].includes(espace)} defaultValue={adr.avenue || ''} className="field" placeholder="Ex : Av. Kabambare" /></Field>
          </div>
          <Field label="Numéro (parcelle)"><input name="numero" defaultValue={adr.numero || ''} className="field" placeholder="Ex : 12" /></Field>
        </Section>

        <Section titre="Contact">
          {telConnu ? (
            <p className="flex items-center gap-2 rounded-xl bg-brand-50 p-3 text-sm text-brand-600"><Check className="h-4 w-4" /> WhatsApp vérifié : <b>{afficherTel(telConnu)}</b></p>
          ) : (
            <Field label="Numéro WhatsApp" hint="Les recruteurs ou artisans te contacteront sur ce numéro."><input name="telephone" required type="tel" inputMode="tel" className="field" placeholder="081 234 5678" autoComplete="tel" /></Field>
          )}
          <Field label="E-mail"><input name="email" type="email" defaultValue={moi?.email || c?.email || ''} className="field" placeholder="toi@gmail.com" autoComplete="email" /></Field>
        </Section>

        <button disabled={envoi} className="btn-cta w-full !py-4 text-base">{envoi && <Loader2 className="h-5 w-5 animate-spin" />} {moi ? 'Enregistrer et continuer' : 'Créer mon profil'}</button>
        <button type="button" onClick={() => nav(moi ? '/parametres#rubriques' : '/espace')} className="flex w-full items-center justify-center gap-1 py-2 text-sm font-semibold text-slate-600"><ArrowLeft className="h-4 w-4" /> Choisir un autre espace</button>
      </form>
    </section>
  )
}

// Bloc de formulaire (défini hors du composant pour ne pas effacer les saisies)
function Section({ titre, children }) {
  return (
    <fieldset className="card space-y-4 p-5">
      <legend className="sr-only">{titre}</legend>
      <p className="text-lg font-extrabold">{titre}</p>
      {children}
    </fieldset>
  )
}

// Message affiché quand une page n'appartient pas à l'espace de l'utilisateur
export function HorsEspace({ pour }) {
  const moi = useMoi()
  const nav = useNavigate()
  const cible = pour === 'candidat' ? 'Trouver un emploi' : 'Trouver un artisan'
  return (
    <section className="bg-slate-50 py-16">
      <div className="container-x max-w-md text-center">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-night text-white">{pour === 'candidat' ? <Briefcase className="h-8 w-8" /> : <Hammer className="h-8 w-8" />}</span>
        <h1 className="mt-4 text-2xl font-extrabold">Cette page est dans l'espace « {cible} »</h1>
        <p className="mt-2 text-slate-600">Tu es dans la rubrique « {ESPACES[moi?.role]} ». {rubriquesDe(moi).includes(pour) ? 'Change de rubrique pour y accéder, avec le même compte.' : rubriquesDe(moi).length < MAX_RUBRIQUES ? 'Ajoute cette rubrique dans les paramètres de ton profil (2 rubriques au maximum).' : 'Ton compte a déjà 2 rubriques, le maximum.'}</p>
        {rubriquesDe(moi).includes(pour) ? <button onClick={() => nav('/espace')} className="btn-cta mt-5 w-full">Changer de rubrique</button>
          : rubriquesDe(moi).length < MAX_RUBRIQUES ? <button onClick={() => nav('/parametres#rubriques')} className="btn-cta mt-5 w-full">Ajouter cette rubrique</button>
          : <button onClick={() => nav('/compte')} className="btn-ghost mt-5 w-full">Retour à mon espace</button>}
      </div>
    </section>
  )
}

