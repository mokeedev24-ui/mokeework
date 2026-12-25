// Profils, offres et formations d'exemple (affichés au lancement, en attendant les vrais)
// Une vraie personne qui veut postuler, contacter ou s'inscrire voit « momentanément indisponible ».
import { toast } from '../components/ui'

export const estExemple = (x) => Boolean(x && !x.reel && !x.custom && !x.vrai && (x.demo || typeof x.id === 'number'))

export const MESSAGES_INDISPONIBLE = {
  offre: 'Cette offre est momentanément indisponible.',
  artisan: 'Cet artisan est momentanément indisponible.',
  formation: 'Cette formation est momentanément indisponible.',
}
export function indisponible(genre = 'offre') {
  toast(MESSAGES_INDISPONIBLE[genre])
}
