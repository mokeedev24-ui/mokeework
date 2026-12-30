import { usePeutContacterMokeeWork } from '../lib/compte'
import { Link } from 'react-router-dom'
import { Mail, MapPin } from 'lucide-react'
import Logo from './Logo'
import { WhatsAppIcon } from './Icons'
import { SITE } from '../config'
import { waLink } from '../lib/utils'

export default function Footer() {
  const peutMW = usePeutContacterMokeeWork()
  return (
    <footer className="fond-nuit border-t border-white/10 text-slate-300">
      <div className="container-x grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:col-span-1">
          <Logo />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-slate-300">{SITE.slogan} La plateforme qui connecte les Congolais aux artisans et aux employeurs de confiance.</p>
        </div>
        <div>
          <h3 className="mb-3 text-sm font-bold text-white">MokeeWork</h3>
          <ul className="space-y-2 text-sm">
            <li><Link className="hover:text-white" to="/a-propos">À propos</Link></li>
            <li><Link className="hover:text-white" to="/artisans">Trouver un artisan</Link></li>
            <li><Link className="hover:text-white" to="/emplois">Trouver un emploi</Link></li>
            <li><Link className="hover:text-white" to="/formations">Formations gratuites</Link></li>
            <li><Link className="hover:text-white" to="/publier">Publier une annonce</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="mb-3 text-sm font-bold text-white">Informations</h3>
          <ul className="space-y-2 text-sm">
            <li><Link className="hover:text-white" to="/contact">Contact</Link></li>
            <li><Link className="hover:text-white" to="/mentions-legales">Mentions légales</Link></li>
            <li><Link className="hover:text-white" to="/cgv">CGV</Link></li>
            <li><Link className="hover:text-white" to="/confidentialite">Confidentialité</Link></li>
            <li><Link className="hover:text-white" to="/politique-utilisation">Politique d'utilisation</Link></li>
            <li><Link className="hover:text-white" to="/aide">Aide et questions fréquentes</Link></li>
            <li><Link className="hover:text-white" to="/securite">Comment éviter les arnaques</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="mb-3 text-sm font-bold text-white">Nous joindre</h3>
          <ul className="space-y-3 text-sm">
            <li><a href={`mailto:${SITE.email}`} className="flex items-center gap-2 hover:text-white"><Mail className="h-4 w-4 text-brand" />{SITE.email}</a></li>
            {peutMW && <li><a href={waLink(SITE.whatsapp, 'Bonjour MokeeWork, ')} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 hover:text-white"><WhatsAppIcon className="h-4 w-4 text-brand" />WhatsApp MokeeWork</a></li>}
            <li className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand" />{SITE.adresse}</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-x flex flex-col items-center justify-between gap-2 py-5 text-xs text-slate-500 sm:flex-row">
          <span>© {new Date().getFullYear()} MokeeWork – Kinshasa, RDC. Tous droits réservés.</span>
          <span>Siège social : Kinshasa, République Démocratique du Congo</span>
        </div>
      </div>
    </footer>
  )
}
