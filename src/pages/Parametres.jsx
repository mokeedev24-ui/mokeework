// Paramètres du compte : sécurité, préférences, notifications
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Lock, Bell, Coins, Loader2, Eye, EyeOff, UserCog, Trash2, LayoutGrid, Plus, Check } from 'lucide-react'
import { Field, ErrorBox } from '../components/FormBits'
import { toast } from '../components/ui'
import { useDB, useMoi } from '../services/db'
import { changerMotDePasse, majPreferences, definirDevise, TYPES_NOTIFS, ESPACES, rubriquesDe, MAX_RUBRIQUES, espaceComplet, changerEspace } from '../services/api'
import { BLOCS } from './Bienvenue'

export default function Parametres() {
  const moi = useMoi()
  const db = useDB()
  const [voir, setVoir] = useState(false)
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState('')
  const notifs = moi.preferences?.notifs || {}

  async function changerMdp(e) {
    e.preventDefault()
    const form = e.currentTarget
    const f = Object.fromEntries(new FormData(form))
    setErreur(''); setEnvoi(true)
    try { await changerMotDePasse(f); form.reset(); toast('Mot de passe modifié') } catch (x) { setErreur(x.message) }
    setEnvoi(false)
  }

  return (
    <section className="min-h-[70vh] bg-slate-50 pb-16">
      <div className="bg-night py-8 text-white"><div className="container-x max-w-2xl"><h1 className="text-3xl font-extrabold tracking-tight">Paramètres du compte</h1><p className="text-slate-200">{moi.email || moi.nom} · {ESPACES[moi.role]}</p></div></div>
      <div className="container-x mt-6 max-w-2xl space-y-4">
        {moi.role !== 'admin' && <MesRubriques moi={moi} />}
        <form onSubmit={changerMdp} className="card space-y-4 p-5">
          <h2 className="flex items-center gap-2 text-lg font-extrabold"><Lock className="h-5 w-5 text-night-600" /> {(moi.mdpHash || moi.motDePasse) ? 'Changer mon mot de passe' : 'Créer un mot de passe'}</h2>
          {!(moi.mdpHash || moi.motDePasse) && <p className="text-sm text-slate-600">Ton compte utilise Google. Tu peux aussi créer un mot de passe pour te connecter avec ton e-mail.</p>}
          {(moi.mdpHash || moi.motDePasse) && <Field label="Mot de passe actuel"><input name="ancien" type={voir ? 'text' : 'password'} required autoComplete="current-password" className="field" /></Field>}
          <Field label="Nouveau mot de passe" hint="8 caractères minimum"><input name="nouveau" type={voir ? 'text' : 'password'} required minLength={8} autoComplete="new-password" className="field" /></Field>
          <Field label="Confirme le nouveau mot de passe"><input name="confirmation" type={voir ? 'text' : 'password'} required minLength={8} autoComplete="new-password" className="field" /></Field>
          <button type="button" onClick={() => setVoir(!voir)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-night-600">{voir ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />} {voir ? 'Cacher' : 'Afficher'} les mots de passe</button>
          <ErrorBox message={erreur} />
          <button disabled={envoi} className="btn-cta w-full">{envoi && <Loader2 className="h-5 w-5 animate-spin" />} Enregistrer</button>
        </form>

        <div className="card space-y-3 p-5">
          <h2 className="flex items-center gap-2 text-lg font-extrabold"><Bell className="h-5 w-5 text-night-600" /> Notifications</h2>
          <p className="text-sm text-slate-600">Choisis ce que MokeeWork te signale avec la cloche.</p>
          {Object.entries(TYPES_NOTIFS).map(([k, l]) => (
            <label key={k} className="flex cursor-pointer items-center justify-between gap-3 rounded-xl p-2 hover:bg-slate-50">
              <span className="font-semibold">{l}</span>
              <input type="checkbox" checked={notifs[k] !== false} onChange={(e) => majPreferences({ notifs: { ...notifs, [k]: e.target.checked } })} className="peer sr-only" />
              <span className="relative h-7 w-12 shrink-0 rounded-full bg-slate-200 transition after:absolute after:left-1 after:top-1 after:h-5 after:w-5 after:rounded-full after:bg-white after:transition peer-checked:bg-cta peer-checked:after:translate-x-5" />
            </label>
          ))}
        </div>

        <div className="card space-y-3 p-5">
          <h2 className="flex items-center gap-2 text-lg font-extrabold"><Coins className="h-5 w-5 text-night-600" /> Devise préférée</h2>
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
            {['CDF', 'USD'].map((d) => (
              <button key={d} onClick={() => definirDevise(d)} aria-pressed={db.devise === d} className={`rounded-lg py-2.5 text-sm font-extrabold ${db.devise === d ? 'bg-night text-white shadow' : 'text-slate-600'}`}>{d === 'USD' ? 'Dollar ($)' : 'Franc (CDF)'}</button>
            ))}
          </div>
        </div>

        <div className="card grid gap-2 p-5 sm:grid-cols-2">
          <Link to="/compte?onglet=profil" className="btn-ghost"><UserCog className="h-5 w-5" /> Modifier mon profil</Link>
          <Link to="/compte?onglet=profil" className="btn bg-rouge-50 text-rouge-700"><Trash2 className="h-5 w-5" /> Supprimer mon compte</Link>
        </div>
      </div>
    </section>
  )
}

// Rubriques du compte : 1 à l'inscription + 1 facultative (2 au maximum)
function MesRubriques({ moi }) {
  const nav = useNavigate()
  const mes = rubriquesDe(moi)
  useEffect(() => { if (window.location.hash === '#rubriques') setTimeout(() => document.getElementById('rubriques')?.scrollIntoView({ behavior: 'smooth' }), 200) }, [])
  const autres = BLOCS.filter((b) => !mes.includes(b.id))
  async function aller(b) {
    if (espaceComplet(moi, b.id)) {
      try { await changerEspace(b.id); toast(`Tu es dans la rubrique « ${b.titre} »`); nav('/compte') } catch (e) { toast(e.message, 'err') }
    } else nav(`/espace/${b.type}`)
  }
  return (
    <div id="rubriques" className="card scroll-mt-24 p-5">
      <p className="flex items-center gap-2 text-lg font-extrabold"><LayoutGrid className="h-5 w-5" /> Mes rubriques</p>
      <p className="mt-1 text-sm text-slate-600">Un compte peut avoir 2 rubriques au maximum : celle choisie à l’inscription et une autre, facultative.</p>
      <div className="mt-3 space-y-2">
        {BLOCS.filter((b) => mes.includes(b.id)).map((b) => {
          const Icon = b.icon
          const actif = moi.role === b.id
          return (
            <button key={b.id} onClick={() => !actif && aller(b)} className={`flex w-full items-center gap-3 rounded-xl p-3 text-left ring-1 ${actif ? 'bg-night/5 ring-night' : 'ring-slate-200 hover:bg-slate-50'}`}>
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white ${b.couleur}`}><Icon className="h-5 w-5" /></span>
              <span className="flex-1 font-bold">{b.titre}</span>
              {actif ? <span className="chip bg-night text-white"><Check className="h-3.5 w-3.5" /> Actuelle</span> : <span className="text-sm font-semibold text-cta">Y aller</span>}
            </button>
          )
        })}
      </div>
      {mes.length < MAX_RUBRIQUES ? (
        <>
          <p className="mt-4 flex items-center gap-2 font-bold"><Plus className="h-4 w-4" /> Ajouter une 2e rubrique (facultatif)</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {autres.map((b) => {
              const Icon = b.icon
              return (
                <button key={b.id} onClick={() => aller(b)} className="flex items-center gap-3 rounded-xl p-3 text-left ring-1 ring-slate-200 hover:bg-slate-50">
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg text-white ${b.couleur}`}><Icon className="h-4 w-4" /></span>
                  <span className="text-sm font-bold">{b.titre}</span>
                </button>
              )
            })}
          </div>
        </>
      ) : <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">Tu as atteint la limite de 2 rubriques.</p>}
    </div>
  )
}
