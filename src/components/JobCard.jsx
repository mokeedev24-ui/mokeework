import { ReactionsCarte } from './Reactions'
import { useState } from 'react'
import { MapPin, Clock, ChevronDown, ChevronRight, CheckCircle2, GraduationCap, BadgeCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ImageStockee } from './Realisations'
import FavButton from './FavButton'
import { useDB, useMoi } from '../services/db'
import { dejaPostule, entrepriseDeLOffre } from '../services/selectors'
import { useMonnaie } from '../lib/monnaie'
import { formatCDF, ilYA, initiales } from '../lib/utils'

const TYPE_STYLE = {
  CDI: 'bg-brand-50 text-brand-600',
  CDD: 'bg-sky-50 text-sky-700',
  Stage: 'bg-violet-50 text-violet-700',
  Journalier: 'bg-amber-50 text-amber-700',
}

export function CompanyLogo({ e, size = 'h-12 w-12 text-base', logo }) {
  // vrai logo de l'entreprise s'il existe, sinon ses initiales en couleur
  if (logo) return <img src={logo} alt={`Logo ${e.entreprise}`} className={`shrink-0 rounded-xl bg-white object-cover ring-1 ring-slate-200 ${size}`} />
  return (
    <span className={`grid shrink-0 place-items-center rounded-xl font-extrabold text-white ${size}`} style={{ background: e.couleur }} aria-hidden="true">
      {initiales(e.entreprise)}
    </span>
  )
}

export default function JobCard({ e, onApply, detailed = false }) {
  const [open, setOpen] = useState(false)
  const db = useDB()
  const moi = useMoi()
  const postule = dejaPostule(db, e.id, moi?.id)
  const { fmt } = useMonnaie()
  const ent = entrepriseDeLOffre(db, e)
  const facade = ent?.photos?.facade
  return (
    <article className="card flex flex-col overflow-hidden">
      {/* D'abord l'entreprise : sa façade et son logo, pour rassurer le candidat */}
      <Link to={`/offre/${e.id}`} className="relative block" aria-label={`Voir l'offre ${e.titre}`}>
        {facade ? <ImageStockee cle={facade.cle} unsplash={facade.unsplash} url={facade.url} alt={`Façade de ${e.entreprise}`} w={700} className="aspect-[16/7] w-full" fallbackText={e.entreprise} />
          : <div className="aspect-[16/7] w-full" style={{ background: e.couleur }} />}
        <span className="absolute -bottom-6 left-4 rounded-2xl bg-white p-1 shadow-md"><CompanyLogo e={e} logo={ent?.logo} size="h-12 w-12 text-base" /></span>
      </Link>
      <div className="flex flex-1 flex-col p-4 pt-8 sm:p-5 sm:pt-8">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-bold leading-snug">{e.titre}</h3>
          <p className="flex items-center gap-1 text-sm font-medium text-slate-600">{e.entreprise}
            {db.users.find((u) => u.id === e.entrepriseUserId)?.entrepriseVerifiee && <BadgeCheck className="h-4 w-4 shrink-0 text-brand" aria-label="Entreprise vérifiée" />}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">
          <span className={`chip ${TYPE_STYLE[e.type]}`}>{e.type}</span>
          <FavButton emploiId={e.id} className="!h-9 !w-9 ring-1 ring-slate-200 !shadow-none" />
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600">
        <span className="inline-flex items-center gap-1"><MapPin className="h-4 w-4" />{detailed ? e.lieu : e.quartier}</span>
        <span className="inline-flex items-center gap-1"><Clock className="h-4 w-4" />{ilYA(e.joursDepuis)}</span>
        {detailed && <span className="chip bg-slate-100 text-slate-600">{e.domaine}</span>}
        {detailed && e.experience != null && (
          <span className="inline-flex items-center gap-1"><GraduationCap className="h-4 w-4" />{e.experience === 0 ? 'Sans expérience' : `${e.experience} an${e.experience > 1 ? 's' : ''} d'exp.`}</span>
        )}
      </div>
      <p className="mt-3 text-[15px]">
        <span className="whitespace-nowrap text-xl font-extrabold text-night">{fmt(e.salaire, e.devise)}</span>
        <span className="text-sm text-slate-600"> / {e.periode}</span>
      </p>

      {detailed && (
        <>
          <p className={`mt-3 text-[15px] leading-relaxed text-slate-600 ${open ? '' : 'line-clamp-2'}`}>{e.description}</p>
          {open && (
            <div className="mt-3">
              <p className="mb-2 text-sm font-bold">Compétences demandées</p>
              <ul className="flex flex-wrap gap-2">
                {e.competences.map((c) => <li key={c} className="chip bg-night/5 text-night">{c}</li>)}
              </ul>
            </div>
          )}
          <button onClick={() => setOpen(!open)} className="mt-2 inline-flex w-fit items-center gap-1 py-1 text-sm font-semibold text-slate-600" aria-expanded={open}>
            {open ? 'Voir moins' : "Voir l'offre complète"} <ChevronDown className={`h-4 w-4 transition ${open ? 'rotate-180' : ''}`} />
          </button>
        </>
      )}

      <Link to={`/offre/${e.id}`} className="mt-3 inline-flex w-fit items-center gap-1 py-1 text-sm font-bold text-cta">Voir l'offre et l'entreprise <ChevronRight className="h-4 w-4" /></Link>
      {postule ? (
        <button disabled className="btn mt-4 w-full cursor-default bg-brand-50 text-brand-600 ring-1 ring-brand/30 sm:mt-auto"><CheckCircle2 className="h-5 w-5" /> Déjà postulé</button>
      ) : (
        <button onClick={() => onApply?.(e)} className="btn-cta mt-4 w-full sm:mt-auto">
          {detailed ? 'Postuler en 1 clic' : 'Postuler'}
        </button>
      )}
      <ReactionsCarte type="offre" pubId={e.id} auteurId={e.entrepriseUserId} message={`Découvre cette offre d’emploi sur MokeeWork : ${e.titre} chez ${e.entreprise}`} />
      </div>
    </article>
  )
}
