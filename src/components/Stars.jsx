import { Star } from 'lucide-react'

export default function Stars({ note, avis, size = 'sm' }) {
  const s = size === 'lg' ? 'h-5 w-5' : 'h-4 w-4'
  if (avis === 0) return <span className="chip bg-sky-50 text-sky-700">Nouveau · pas encore d'avis</span>
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="flex" aria-label={`${note} sur 5`}>
        {[1, 2, 3, 4, 5].map((i) => (
          <Star key={i} className={`${s} ${i <= Math.round(note) ? 'fill-amber-400 text-amber-400' : 'fill-slate-200 text-slate-200'}`} />
        ))}
      </span>
      <span className="text-sm font-bold text-night">{note.toFixed(1)}</span>
      {avis != null && <span className="text-sm text-slate-600">({avis} avis)</span>}
    </span>
  )
}
