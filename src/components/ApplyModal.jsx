import { useNavigate } from 'react-router-dom'
import { exigerCompte } from '../lib/compte'
import { estExemple, MESSAGES_INDISPONIBLE } from '../lib/exemple'
import { useEffect, useState } from 'react'
import { X, Send, Loader2 } from 'lucide-react'
import { CompanyLogo } from './JobCard'
import { Field, FileField, SuccessBox, ErrorBox } from './FormBits'
import { envoyerFormulaire } from '../lib/submit'
import { formatCDF } from '../lib/utils'
import { postuler, afficherTel } from '../services/api'
import { useMoi } from '../services/db'
import { saveFichier, cvAccepte, FORMATS_CV } from '../services/fichiers'
import { cvEnregistre } from '../pages/CompteExtras'
import { useMonnaie } from '../lib/monnaie'
import { QUARTIERS } from '../data/referentiels'

// Sans compte : on passe d'abord par la connexion (une seule fois), puis retour à l'offre
export default function ApplyModal({ job, onClose }) {
  const moi = useMoi()
  if (estExemple(job)) return <Indisponible onClose={onClose} />
  if (!moi) return <DemanderCompte job={job} onClose={onClose} />
  return <FormulaireCandidature job={job} onClose={onClose} />
}
function Indisponible({ onClose }) {
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-black/50 p-4" onClick={onClose}>
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-xl" onClick={(e) => e.stopPropagation()}>
        <p className="text-lg font-extrabold text-night">{MESSAGES_INDISPONIBLE.offre}</p>
        <p className="mt-2 text-sm text-slate-600">Découvre les autres offres disponibles sur MokeeWork.</p>
        <button onClick={onClose} className="btn-cta mt-5 w-full">D’accord</button>
      </div>
    </div>
  )
}
function DemanderCompte({ job, onClose }) {
  const nav = useNavigate()
  useEffect(() => { onClose(); exigerCompte(nav, `/offre/${job.id}?postuler=1`) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

function FormulaireCandidature({ job, onClose }) {
  const [etat, setEtat] = useState('form') // form | envoi | ok
  const [erreur, setErreur] = useState('')
  const moi = useMoi()
  const { fmt } = useMonnaie()
  // CV déjà enregistré dans le profil : proposé automatiquement
  const [cvProfil, setCvProfil] = useState(null)
  const [utiliserCvProfil, setUtiliserCvProfil] = useState(true)
  useEffect(() => { if (moi) cvEnregistre(moi.id).then(setCvProfil) }, [moi?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
  }, [onClose])

  async function submit(ev) {
    ev.preventDefault()
    setErreur(''); setEtat('envoi')
    try {
      const form = ev.currentTarget
      const f = new FormData(form)
      const avecProfil = cvProfil && utiliserCvProfil
      const cv = avecProfil ? cvProfil : f.get('cv')
      const pbCv = cvAccepte(cv?.size ? cv : null)
      if (pbCv) throw new Error(pbCv)
      // 1) envoi du dossier (e-mail avec CV via PHP) 2) enregistrement pour le suivi dans le tableau de bord
      // Copie par e-mail : facultative, la candidature arrive par la base de données
      await envoyerFormulaire('candidature', form, { cv }).catch(() => {})
      const c = await postuler(job.id, {
        nom: f.get('nom'), telephone: f.get('telephone'), quartier: f.get('quartier'), experience: f.get('experience'),
        disponibilite: f.get('disponibilite'), message: f.get('message'), cvNom: cv.name,
      })
      // 3) le CV est gardé pour que l'entreprise l'ouvre dans MokeeWork
      await saveFichier(c.id, cv).catch(() => {})
      setEtat('ok')
    } catch (e) {
      setErreur(e.message); setEtat('form')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-night-950/60 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="apply-title">
      <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 sm:max-w-lg sm:rounded-3xl sm:p-7" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start gap-3">
          <CompanyLogo e={job} size="h-11 w-11 text-sm" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-slate-600">Candidature</p>
            <h2 id="apply-title" className="text-lg font-extrabold leading-snug">{job.titre}</h2>
            <p className="text-sm text-slate-600">{job.entreprise} · {fmt(job.salaire, job.devise)} / {job.periode}</p>
          </div>
          <button onClick={onClose} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl hover:bg-slate-100" aria-label="Fermer"><X className="h-5 w-5" /></button>
        </div>

        {etat === 'ok' ? (
          <div className="mt-6">
            <SuccessBox title="Candidature envoyée !">
              <p><b>{job.entreprise}</b> a reçu ton dossier. Garde ton téléphone allumé : le recruteur te contactera sur WhatsApp.</p>
              {moi && <p className="mt-2 text-sm">Suis la réponse dans <b>Mon tableau de bord</b>.</p>}
            </SuccessBox>
            <button onClick={onClose} className="btn-ghost mt-4 w-full">Voir d'autres offres</button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            <input type="hidden" name="offre" value={`${job.titre} – ${job.entreprise} (#${job.id})`} />
            <Field label="Nom complet">
              <input name="nom" required minLength={3} autoComplete="name" defaultValue={moi?.nom || ''} className="field" placeholder="Ex : Merveille Kanku Tshala" />
            </Field>
            <Field label="Téléphone WhatsApp">
              <input name="telephone" required type="tel" inputMode="tel" autoComplete="tel" pattern="^\+?[0-9 ]{9,16}$" defaultValue={moi ? afficherTel(moi.telephone) : ''} className="field" placeholder="+243 81 234 5678" />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Commune">
                <select name="quartier" defaultValue={moi?.quartier || ''} className="field">
                  <option value="">Choisis</option>
                  {QUARTIERS.map((q) => <option key={q}>{q}</option>)}
                </select>
              </Field>
              <Field label="Expérience">
                <select name="experience" defaultValue="" className="field">
                  <option value="">Choisis</option>
                  <option>Sans expérience</option><option>Moins d'1 an</option><option>1 an</option><option>2 ans</option><option>3 ans</option><option>4 à 5 ans</option><option>Plus de 5 ans</option>
                </select>
              </Field>
            </div>
            <Field label="Disponible">
              <select name="disponibilite" defaultValue="Immédiatement" className="field">
                <option>Immédiatement</option><option>Dans 1 semaine</option><option>Dans 2 semaines</option><option>Dans 1 mois</option>
              </select>
            </Field>
            {cvProfil && (
              <label className="flex cursor-pointer items-center gap-3 rounded-xl bg-brand-50 p-3 text-sm ring-1 ring-brand/30">
                <input type="checkbox" checked={utiliserCvProfil} onChange={(e) => setUtiliserCvProfil(e.target.checked)} className="h-5 w-5 accent-[#10B981]" />
                <span className="min-w-0"><b className="block">Joindre mon CV enregistré</b><span className="block truncate text-slate-600">{cvProfil.name}</span></span>
              </label>
            )}
            {!(cvProfil && utiliserCvProfil) && <FileField label="CV" name="cv" required accept={FORMATS_CV} hint="PDF, Word (.docx) ou photo · 5 Mo max" />}
            <Field label="Message (facultatif)">
              <textarea name="message" rows={3} className="field resize-none" placeholder="Présente-toi en 2 ou 3 phrases : ton expérience, ta disponibilité…" />
            </Field>
            <ErrorBox message={erreur} />
            <button type="submit" disabled={etat === 'envoi'} className="btn-cta w-full !py-3.5 text-base">
              {etat === 'envoi' ? <><Loader2 className="h-5 w-5 animate-spin" /> Envoi en cours…</> : <><Send className="h-5 w-5" /> Envoyer ma candidature</>}
            </button>
            <p className="text-center text-xs text-slate-600">Gratuit pour les candidats. Tes données sont transmises uniquement à cet employeur.</p>
          </form>
        )}
      </div>
    </div>
  )
}
