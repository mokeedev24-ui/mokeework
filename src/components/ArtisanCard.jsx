import { ReactionsCarte } from './Reactions'
import { MESSAGES_PARTAGE } from '../services/selectors'
import { useAvecCompte } from '../lib/compte'
import { Link } from 'react-router-dom'
import { BadgeCheck, MapPin, Phone, Briefcase, Navigation } from 'lucide-react'
import FavButton from './FavButton'
import { PremiumBadge } from './ui'
import { ImageStockee } from './Realisations'
import { compter } from '../services/api'
import Stars from './Stars'
import { WhatsAppIcon } from './Icons'
import { useMonnaie } from '../lib/monnaie'
import { formatCDF, waArtisan, telLink } from '../lib/utils'
import { estExemple, indisponible } from '../lib/exemple'
import { useMoi } from '../services/db'

export default function ArtisanCard({ a, full = false, distance }) {
  const moiCarte = useMoi()
  // Son propre profil : pas de bouton pour se contacter soi-même
  const monProfil = Boolean(moiCarte && a.userId && a.userId === moiCarte.id)
  const avecCompteBase = useAvecCompte()
  // Artisan d'exemple : momentanément indisponible
  const avecCompte = (ev, action) => { if (estExemple(a)) { ev?.preventDefault?.(); return indisponible('artisan') } return avecCompteBase(ev, action) }
  const { fmt } = useMonnaie()
  // réalisations (la photo « au travail » en dernier : la carte montre d'abord les travaux finis)
  const reals = [...(a.realisations || [])].sort((x, y) => Number(x.auTravail) - Number(y.auTravail))
  return (
    <article className="card group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lg">
      {/* On montre d'abord le TRAVAIL de l'artisan (ses réalisations), pas son visage */}
      <div className="relative">
        <Link to={`/artisan/${a.id}`} className="block overflow-hidden bg-night" aria-label={`Voir le profil de ${a.nom}`}>
          <div className="grid aspect-[4/3] grid-cols-3 grid-rows-2 gap-0.5">
            {reals.slice(0, 3).map((r, i) => (
              <ImageStockee key={r.id} cle={r.cle} unsplash={r.unsplash} url={r.url} alt={r.legende || `Réalisation de ${a.prenom}`} w={i ? 300 : 640}
                className={`h-full w-full transition duration-500 group-hover:scale-[1.03] ${i === 0 ? 'col-span-2 row-span-2' : ''} ${reals.length === 1 ? 'col-span-3' : ''}`} fallbackText={a.metier} />
            ))}
            {reals.length === 2 && <div className="bg-night-800" />}
            {!reals.length && <div className="col-span-3 row-span-2 grid place-items-center bg-night-800 text-sm font-semibold text-white/70">Réalisations bientôt disponibles</div>}
          </div>
        </Link>
        <span className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-1.5">
          {a.verifie && (
            <span className="chip bg-brand text-white shadow"><BadgeCheck className="h-3.5 w-3.5" /> Vérifié</span>
          )}
          {a.premium && <PremiumBadge />}
          {a.promo?.texte && <span className="chip bg-rouge text-white shadow">{a.promo.texte}</span>}
        </span>
        <FavButton artisanId={a.id} className="absolute right-3 top-3" />
        {reals.length > 3 && <span className="chip pointer-events-none absolute bottom-3 right-3 bg-black/60 text-white">+{reals.length - 3} réalisations</span>}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs font-bold text-cta">Artisan · {a.metier} · {a.quartier}</p>
        <h3 className="mt-0.5 text-lg font-bold leading-tight">
          <Link to={`/artisan/${a.id}`} className="hover:text-night-600">{a.nom}</Link>
        </h3>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600">
          <span className="inline-flex items-center gap-1"><MapPin className="h-4 w-4" />{a.quartier}</span>
          {distance && <span className="inline-flex items-center gap-1 font-semibold text-night"><Navigation className="h-3.5 w-3.5 text-brand" />à {distance} de toi</span>}
          {full && <span className="inline-flex items-center gap-1"><Briefcase className="h-4 w-4" />{a.experience} ans d'exp.</span>}
        </div>
        <div className="mt-2"><Stars note={a.note} avis={a.avis} /></div>
        {full && (
          <p className={`mt-2 inline-flex items-center gap-1.5 text-sm font-semibold ${a.disponible ? 'text-brand-600' : 'text-slate-400'}`}>
            <span className={`h-2 w-2 rounded-full ${a.disponible ? 'bg-brand animate-pulse' : 'bg-slate-300'}`} />
            {a.disponible ? "Disponible aujourd'hui" : 'Disponible sur rendez-vous'}
          </p>
        )}
        {!monProfil && <Link to={estExemple(a) ? `/artisan/${a.id}` : `/demande?artisan=${a.id}`} className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-cta hover:underline">Voir le devis →</Link>}
        <ReactionsCarte type="artisan" pubId={a.id} auteurId={a.userId} lienId={a.id} message={monProfil ? MESSAGES_PARTAGE.artisan : `Découvre cet artisan et ses réalisations sur MokeeWork : ${a.nom}`} />
        {monProfil ? (
          <div className="mt-auto pt-4"><Link to={`/artisan/${a.id}`} className="btn-cta w-full">Voir mon profil</Link></div>
        ) : <div className={`mt-4 grid gap-2 ${full ? 'grid-cols-[auto_auto_1fr]' : 'grid-cols-[auto_1fr]'} mt-auto pt-4`}>
          <a href={waArtisan(a)} onClick={(ev) => avecCompte(ev, () => compter('clicsWa', a.id))} target="_blank" rel="noopener noreferrer" className="btn-wa !px-3.5" aria-label={`Contacter ${a.prenom} sur WhatsApp`}>
            <WhatsAppIcon />{!full && <span>WhatsApp</span>}
          </a>
          {full && (
            <a href={telLink(a.telephone)} onClick={(ev) => avecCompte(ev)} className="btn-ghost !px-3.5" aria-label={`Appeler ${a.prenom}`}><Phone className="h-5 w-5" /></a>
          )}
          <Link to={`/artisan/${a.id}`} className="btn-cta">Voir profil</Link>
        </div>}
      </div>
    </article>
  )
}
