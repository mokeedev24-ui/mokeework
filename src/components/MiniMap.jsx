import { MapPin, ExternalLink } from 'lucide-react'
import { carteEmbed, carteLien } from '../services/geo'

// Mini-carte OpenStreetMap du quartier (position approximative, jamais l'adresse exacte)
export default function MiniMap({ coords, quartier, distance }) {
  return (
    <div>
      <div className="relative overflow-hidden rounded-xl bg-slate-100 ring-1 ring-slate-200">
        <iframe title={`Carte de ${quartier}`} src={carteEmbed(coords)} loading="lazy" className="h-48 w-full border-0" referrerPolicy="no-referrer" />
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="inline-flex items-center gap-1 text-slate-600"><MapPin className="h-4 w-4 text-brand" />{quartier}, Kinshasa{distance && <b className="ml-1 text-night">· à {distance} de toi</b>}</span>
        <a href={carteLien(coords)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-night-600">Agrandir <ExternalLink className="h-3.5 w-3.5" /></a>
      </div>
      <p className="mt-1 text-xs text-slate-400">Zone approximative du quartier. L'adresse exacte se donne sur WhatsApp ou dans le chat.</p>
    </div>
  )
}
