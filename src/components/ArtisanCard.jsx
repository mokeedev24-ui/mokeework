import { Link } from 'react-router-dom'
import { BadgeCheck, MapPin, Phone, Briefcase, Navigation } from 'lucide-react'
import FavButton from './FavButton'
import { PremiumBadge } from './ui'
import Img from './Img'
import Stars from './Stars'
import { WhatsAppIcon } from './Icons'
import { useMonnaie } from '../lib/monnaie'
import { formatCDF, waArtisan, telLink } from '../lib/utils'

export default function ArtisanCard({ a, full = false, distance }) {
  const { fmt } = useMonnaie()
  return (
    <article className="card group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lg">
      <Link to={`/artisan/${a.id}`} className="relative block aspect-[4/3] overflow-hidden bg-night" aria-label={`Voir le profil de ${a.nom}`}>
        <Img id={a.photo} src={a.photoData} alt={`${a.nom}, ${a.metier}`} w={640} fallbackText={a.nom} className="h-full w-full transition duration-500 group-hover:scale-105" />
        <span className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {a.verifie && (
            <span className="chip bg-brand text-white shadow"><BadgeCheck className="h-3.5 w-3.5" /> Vérifié</span>
          )}
          {a.premium && <PremiumBadge />}
        </span>
        <FavButton artisanId={a.id} className="absolute right-3 top-3" />
        <span className="chip absolute bottom-3 left-3 bg-white/95 text-night shadow">{a.metier}</span>
      </Link>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="text-lg font-bold leading-tight">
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
        <p className="mt-3 text-sm text-slate-600">À partir de <span className="whitespace-nowrap text-lg font-extrabold text-night">{fmt(a.prix, a.devise)}</span></p>
        <div className={`mt-4 grid gap-2 ${full ? 'grid-cols-[auto_auto_1fr]' : 'grid-cols-[auto_1fr]'} mt-auto pt-4`}>
          <a href={waArtisan(a)} target="_blank" rel="noopener noreferrer" className="btn-wa !px-3.5" aria-label={`Contacter ${a.prenom} sur WhatsApp`}>
            <WhatsAppIcon />{!full && <span>WhatsApp</span>}
          </a>
          {full && (
            <a href={telLink(a.telephone)} className="btn-ghost !px-3.5" aria-label={`Appeler ${a.prenom}`}><Phone className="h-5 w-5" /></a>
          )}
          <Link to={`/artisan/${a.id}`} className="btn-cta">Voir profil</Link>
        </div>
      </div>
    </article>
  )
}
