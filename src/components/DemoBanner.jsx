import { DEMO_MODE } from '../config'
export default function DemoBanner() {
  if (!DEMO_MODE) return null
  return (
    <div className="bg-amber-50 px-4 py-1.5 text-center text-xs font-medium text-amber-900">
      Version de lancement : les profils et offres affichés sont des exemples.
    </div>
  )
}
