import { Heart } from 'lucide-react'
import { useDB, useMoi } from '../services/db'
import { estFavori, estFavoriEmploi } from '../services/selectors'
import { basculerFavori, basculerFavoriEmploi } from '../services/api'
import { toast } from './ui'

// Bouton cœur : fonctionne connecté ou non (les favoris d'invité restent sur ce téléphone)
export default function FavButton({ artisanId, emploiId, className = '' }) {
  const db = useDB()
  const moi = useMoi()
  const actif = emploiId != null ? estFavoriEmploi(db, moi, emploiId) : estFavori(db, moi, artisanId)
  async function clic(e) {
    e.preventDefault(); e.stopPropagation()
    const ok = emploiId != null ? await basculerFavoriEmploi(emploiId) : await basculerFavori(artisanId)
    toast(ok ? 'Ajouté à tes favoris ♥' : 'Retiré des favoris')
  }
  return (
    <button onClick={clic} aria-pressed={actif} aria-label={actif ? 'Retirer des favoris' : 'Ajouter aux favoris'}
      className={`grid h-10 w-10 place-items-center rounded-full bg-white/95 shadow transition active:scale-90 ${className}`}>
      <Heart className={`h-5 w-5 ${actif ? 'fill-rouge text-rouge' : 'text-night'}`} />
    </button>
  )
}
