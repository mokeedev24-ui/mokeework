// Paramètres du compte : sécurité, préférences, notifications
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Lock, Bell, Coins, Loader2, Eye, EyeOff, UserCog, Trash2 } from 'lucide-react'
import { Field, ErrorBox } from '../components/FormBits'
import { toast } from '../components/ui'
import { useDB, useMoi } from '../services/db'
import { changerMotDePasse, majPreferences, definirDevise, TYPES_NOTIFS, ESPACES } from '../services/api'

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
        <form onSubmit={changerMdp} className="card space-y-4 p-5">
          <h2 className="flex items-center gap-2 text-lg font-extrabold"><Lock className="h-5 w-5 text-night-600" /> {moi.mdpHash ? 'Changer mon mot de passe' : 'Créer un mot de passe'}</h2>
          {!moi.mdpHash && <p className="text-sm text-slate-600">Ton compte utilise Google. Tu peux aussi créer un mot de passe pour te connecter avec ton e-mail.</p>}
          {moi.mdpHash && <Field label="Mot de passe actuel"><input name="ancien" type={voir ? 'text' : 'password'} required autoComplete="current-password" className="field" /></Field>}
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
