import { useState } from 'react'
import { Link2 } from 'lucide-react'
import { Modal } from './ui'
import { BlocPartage } from './Partage'
import { lienPartage } from '../pages/LienPartage'

// Bouton « Partager le lien » : le lien n'ouvre que cette publication (sans le reste du site)
export default function PartagerPublication({ type, id, message, petit = true, libelle = 'Partager le lien' }) {
  const [ouvert, setOuvert] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOuvert(true)} className={petit ? 'btn-ghost !px-3 !py-1.5 text-xs' : 'btn-ghost !px-3 !py-2 text-sm'}><Link2 className="h-3.5 w-3.5" /> {libelle}</button>
      {ouvert && (
        <Modal titre="Partager cette publication" onClose={() => setOuvert(false)}>
          <BlocPartage compact lien={lienPartage(type, id)} message={message} aide="La personne qui ouvre ce lien voit uniquement cette publication et ses photos." />
        </Modal>
      )}
    </>
  )
}
