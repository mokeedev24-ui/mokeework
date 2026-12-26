import { Link } from 'react-router-dom'
import { Send } from 'lucide-react'

export const LIBELLE_CONTACT = { artisan: 'Contacter l’artisan', produit: 'Contacter l’entreprise', offre: 'Contacter l’entreprise', formation: 'Contacter le centre' }
export const lienContact = (type, id) => `/contact/${type}/${encodeURIComponent(id)}`

// Les numéros des professionnels ne sont jamais montrés aux clients : on passe par la Direction MokeeWork
export default function BoutonContacter({ type, id, className = 'btn-cta w-full', court = false }) {
  return <Link to={lienContact(type, id)} className={className}><Send className="h-5 w-5" /> {court ? 'Contacter' : LIBELLE_CONTACT[type] || 'Contacter'}</Link>
}
