import { useState, useRef, useEffect } from 'react'
import { useNavigate, useSearchParams, Navigate, Link } from 'react-router-dom'
import { pixelEvenement } from '../lib/pixel'
import { Loader2, ArrowLeft, UserRound, Hammer, Building2, ShieldCheck, KeyRound } from 'lucide-react'
import { Field, ErrorBox } from '../components/FormBits'
import { WhatsAppIcon } from '../components/Icons'
import { Avatar } from '../components/ui'
import { envoyerOTP, verifierOTP, inscrire, afficherTel } from '../services/api'
import { useMoi, useDB } from '../services/db'
import { compresserImage } from '../lib/image'
import { METIERS, QUARTIERS } from '../data/referentiels'
import { DEMO_MODE } from '../config'

const ROLES = [
  { id: 'client', icon: UserRound, titre: 'Client', texte: 'Je cherche un artisan ou un emploi' },
  { id: 'artisan', icon: Hammer, titre: 'Artisan', texte: 'Je veux recevoir des clients' },
  { id: 'entreprise', icon: Building2, titre: 'Entreprise', texte: 'Je veux recruter' },
]

export default function Connexion() {
  const moi = useMoi()
  const [params] = useSearchParams()
  const suite = params.get('suite') || '/'
  const nav = useNavigate()
  const [etape, setEtape] = useState('tel') // tel | code | role | profil
  const [tel, setTel] = useState('')
  const [code, setCode] = useState('')
  const [codeDemo, setCodeDemo] = useState('')
  const [role, setRole] = useState('')
  const [chargement, setChargement] = useState(false)
  const [erreur, setErreur] = useState('')
  const [delai, setDelai] = useState(0)

  useEffect(() => { if (delai > 0) { const t = setTimeout(() => setDelai(delai - 1), 1000); return () => clearTimeout(t) } }, [delai])

  if (moi && etape !== 'profil') return <Navigate to={suite} replace />

  const action = (fn) => async (ev) => {
    ev?.preventDefault?.()
    setErreur(''); setChargement(true)
    try { await fn() } catch (e) { setErreur(e.message) }
    setChargement(false)
  }

  const demanderCode = action(async () => {
    const r = await envoyerOTP(tel)
    setCodeDemo(r.codeDemo); setCode(''); setEtape('code'); setDelai(45)
  })
  const valider = action(async () => {
    const r = await verifierOTP(tel, code)
    // Nouveau numéro : on passe au pré-site pour choisir son espace
    if (r.nouveau) nav('/espace', { replace: true })
    else nav(suite, { replace: true })
  })

  return (
    <section className="min-h-[70vh] bg-night py-10">
      <div className="container-x max-w-md">
        <div className="card p-6 sm:p-8">
          {etape === 'tel' && (
            <form onSubmit={demanderCode} className="space-y-4">
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-wa text-white"><WhatsAppIcon className="h-6 w-6" /></span>
              <h1 className="text-2xl font-extrabold">Connexion ou inscription</h1>
              <p className="text-slate-600">Entre ton numéro WhatsApp. On t'envoie un code à 6 chiffres. Pas de mot de passe à retenir.</p>
              <Field label="Numéro WhatsApp">
                <input value={tel} onChange={(e) => setTel(e.target.value)} required type="tel" inputMode="tel" autoComplete="tel" className="field text-lg" placeholder="081 234 5678" autoFocus />
              </Field>
              <ErrorBox message={erreur} />
              <button disabled={chargement} className="btn-cta w-full !py-4 text-base">{chargement ? <Loader2 className="h-5 w-5 animate-spin" /> : <KeyRound className="h-5 w-5" />} Recevoir mon code</button>
              <p className="text-center text-xs text-slate-600">En continuant, tu acceptes les <Link to="/cgv" className="underline">CGV</Link> et la <Link to="/confidentialite" className="underline">politique de confidentialité</Link>.</p>
              {DEMO_MODE && <ComptesDemo onChoix={setTel} />}
            </form>
          )}

          {etape === 'code' && (
            <form onSubmit={valider} className="space-y-4">
              <button type="button" onClick={() => setEtape('tel')} className="inline-flex items-center gap-1 text-sm font-semibold text-slate-600"><ArrowLeft className="h-4 w-4" /> Changer de numéro</button>
              <h1 className="text-2xl font-extrabold">Entre ton code</h1>
              <p className="text-slate-600">Code envoyé sur WhatsApp au <b className="text-night">{afficherTel(tel)}</b>. Il est valable 5 minutes.</p>
              {codeDemo && (
                <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Version de démonstration : l'envoi WhatsApp n'est pas encore branché. Ton code est <b className="font-mono text-base tracking-widest">{codeDemo}</b></p>
              )}
              <CodeOTP value={code} onChange={setCode} />
              <ErrorBox message={erreur} />
              <button disabled={chargement || code.length !== 6} className="btn-cta w-full !py-4 text-base">{chargement ? <Loader2 className="h-5 w-5 animate-spin" /> : <ShieldCheck className="h-5 w-5" />} Valider</button>
              <button type="button" disabled={delai > 0 || chargement} onClick={demanderCode} className="w-full py-2 text-sm font-semibold text-night-600 disabled:text-slate-400">
                {delai > 0 ? `Renvoyer le code dans ${delai} s` : 'Renvoyer le code'}
              </button>
            </form>
          )}

          {etape === 'role' && (
            <div className="space-y-4">
              <h1 className="text-2xl font-extrabold">Bienvenue ! Tu es…</h1>
              <div className="space-y-2">
                {ROLES.map(({ id, icon: Icon, titre, texte }) => (
                  <button key={id} onClick={() => { setRole(id); setEtape('profil') }} className="flex w-full items-center gap-4 rounded-2xl p-4 text-left ring-1 ring-slate-200 transition hover:bg-slate-50 hover:ring-night">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-night text-white"><Icon className="h-6 w-6" /></span>
                    <span><span className="block text-lg font-bold">{titre}</span><span className="text-sm text-slate-600">{texte}</span></span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {etape === 'profil' && <FormProfil role={role} retour={() => setEtape('role')} fin={() => nav(role === 'artisan' ? '/compte' : suite, { replace: true })} />}
        </div>
      </div>
    </section>
  )
}

// 6 cases pour le code, collage automatique depuis WhatsApp/SMS
function CodeOTP({ value, onChange }) {
  const ref = useRef(null)
  return (
    <div className="relative" onClick={() => ref.current?.focus()}>
      <input ref={ref} value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" autoFocus
        className="absolute inset-0 h-full w-full opacity-0" aria-label="Code à 6 chiffres" />
      <div className="grid grid-cols-6 gap-2" aria-hidden="true">
        {Array.from({ length: 6 }).map((_, i) => (
          <span key={i} className={`grid h-14 place-items-center rounded-xl text-2xl font-extrabold ring-2 ${i === value.length ? 'ring-night' : 'ring-slate-200'}`}>{value[i] || ''}</span>
        ))}
      </div>
    </div>
  )
}

export function FormProfil({ role, retour, fin }) {
  const [photo, setPhoto] = useState(null)
  const [piece, setPiece] = useState(null)
  const [erreur, setErreur] = useState('')
  const [envoi, setEnvoi] = useState(false)

  async function lirePhoto(e, set) {
    try { set(await compresserImage(e.target.files?.[0], 700)) } catch (x) { setErreur(x.message) }
  }
  async function soumettre(ev) {
    ev.preventDefault()
    const f = Object.fromEntries(new FormData(ev.currentTarget))
    setErreur(''); setEnvoi(true)
    try {
      await inscrire({ ...f, role, photo, pieceIdentite: piece })
      pixelEvenement('CompleteRegistration', { content_category: role })
      fin()
    } catch (e) { setErreur(e.message) }
    setEnvoi(false)
  }

  return (
    <form onSubmit={soumettre} className="space-y-4">
      <button type="button" onClick={retour} className="inline-flex items-center gap-1 text-sm font-semibold text-slate-600"><ArrowLeft className="h-4 w-4" /> Retour</button>
      <h1 className="text-2xl font-extrabold">{role === 'artisan' ? 'Ton profil artisan' : role === 'entreprise' ? 'Ton entreprise' : 'Ton profil'}</h1>
      <label className="flex cursor-pointer items-center gap-4">
        <Avatar photo={photo} nom="?" className="h-16 w-16 text-lg" />
        <span className="btn-ghost !py-2 text-sm">{photo ? 'Changer la photo' : role === 'entreprise' ? 'Ajouter un logo' : 'Ajouter ma photo'}</span>
        <input type="file" accept="image/*" className="sr-only" onChange={(e) => lirePhoto(e, setPhoto)} />
      </label>
      {role === 'entreprise' && <Field label="Nom de l'entreprise"><input name="entreprise" required className="field" placeholder="Ex : Kin Market Express" /></Field>}
      <Field label={role === 'entreprise' ? 'Nom du recruteur' : 'Nom complet'}><input name="nom" required minLength={3} autoComplete="name" className="field" placeholder="Ex : Merveille Kanku Tshala" /></Field>
      <Field label="Commune">
        <select name="quartier" required defaultValue="" className="field">
          <option value="" disabled>Choisis ta commune</option>
          {QUARTIERS.map((q) => <option key={q}>{q}</option>)}
        </select>
      </Field>
      {role === 'artisan' && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Métier">
              <select name="metier" required defaultValue="" className="field">
                <option value="" disabled>Choisis</option>
                {METIERS.map((m) => <option key={m}>{m}</option>)}
              </select>
            </Field>
            <Field label="Années d'expérience"><input name="experience" type="number" min={0} max={60} inputMode="numeric" className="field" placeholder="5" /></Field>
          </div>
          <Field label="Prix de départ (CDF)"><input name="prix" required type="number" min={1000} step={500} inputMode="numeric" className="field" placeholder="25000" /></Field>
          <div>
            <span className="label">Pièce d'identité (pour le badge Vérifié)</span>
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 p-3">
              {piece ? <img src={piece} alt="" className="h-12 w-16 rounded object-cover" /> : <ShieldCheck className="h-6 w-6 text-slate-400" />}
              <span className="text-sm"><b className="block">{piece ? 'Pièce ajoutée ✔' : 'Photo de ta carte d’électeur, passeport ou permis'}</b><span className="text-slate-600">Jamais publiée. Sans elle, pas de badge Vérifié.</span></span>
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => lirePhoto(e, setPiece)} />
            </label>
          </div>
        </>
      )}
      <Field label={role === 'entreprise' ? "Présentation de l'entreprise" : role === 'artisan' ? 'Description de tes services' : 'À propos de toi (facultatif)'}>
        <textarea name="description" required={role !== 'client'} minLength={role === 'client' ? 0 : 20} rows={3} className="field resize-none" placeholder={role === 'artisan' ? 'Ton expérience, tes services, les quartiers où tu te déplaces…' : ''} />
      </Field>
      <ErrorBox message={erreur} />
      <button disabled={envoi} className="btn-cta w-full !py-4 text-base">{envoi && <Loader2 className="h-5 w-5 animate-spin" />} Créer mon compte</button>
    </form>
  )
}

function ComptesDemo({ onChoix }) {
  const db = useDB()
  const comptes = [
    db.users.find((u) => u.id === 'u_cli_1'),
    db.users.find((u) => u.id === 'u_art_1'),
    db.users.find((u) => u.id === 'u_art_3'),
    db.users.find((u) => u.role === 'entreprise' && u.entreprise === 'Kin Market Express'),
  ].filter(Boolean)
  return (
    <div className="rounded-xl bg-slate-50 p-3">
      <p className="text-xs font-bold text-slate-600">Comptes d'exemple pour tester</p>
      <ul className="mt-2 space-y-1">
        {comptes.map((u) => (
          <li key={u.id}>
            <button type="button" onClick={() => onChoix(afficherTel(u.telephone))} className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-white">
              <span className="truncate"><b>{u.entreprise || u.nom}</b> · {u.role}</span>
              <span className="shrink-0 font-mono text-xs text-slate-600">{afficherTel(u.telephone)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
