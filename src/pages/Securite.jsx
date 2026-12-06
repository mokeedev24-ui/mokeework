import { Link } from 'react-router-dom'
import { ShieldCheck, BadgeCheck, Banknote, MessageCircle, Flag, Eye, UserX, Briefcase } from 'lucide-react'
import { SITE } from '../config'

const CONSEILS = [
  { icon: BadgeCheck, titre: 'Choisis un artisan « Vérifié »', texte: "Le badge vert veut dire que MokeeWork a contrôlé sa pièce d'identité et sa photo. Lis aussi les avis : ils viennent seulement de clients qui ont fait une commande." },
  { icon: Banknote, titre: "Ne paie jamais tout d'avance", texte: "Pour le matériel, donne au maximum une avance raisonnable, contre un reçu. Le solde se paie quand le travail est fini et que tu es satisfait." },
  { icon: Eye, titre: 'Mettez-vous d’accord sur le prix avant', texte: "Le prix doit être confirmé dans la demande MokeeWork (« Prix convenu ») ou par écrit sur WhatsApp. Méfie-toi d'un prix beaucoup trop bas." },
  { icon: MessageCircle, titre: 'Garde les échanges écrits', texte: "Utilise le chat MokeeWork ou WhatsApp. En cas de problème, ces messages nous aident à trancher." },
  { icon: Briefcase, titre: 'Chercheurs d’emploi : tu ne paies jamais', texte: "Un vrai employeur ne demande jamais d'argent pour un dossier, une formation ou un « badge ». Si on te demande de payer pour être embauché, c'est une arnaque : signale l'offre." },
  { icon: UserX, titre: 'Protège tes informations', texte: "Ne donne jamais ton code Mobile Money, ton code OTP MokeeWork ou ta carte d'identité à un artisan ou à un recruteur. MokeeWork ne te demandera jamais ton code secret." },
  { icon: Flag, titre: 'Signale et bloque', texte: 'Sur chaque profil : « Signaler ce profil » et « Bloquer ». Notre équipe vérifie chaque signalement et bannit les faux comptes.' },
]

export default function Securite() {
  return (
    <>
      <section className="bg-night py-12 text-white">
        <div className="container-x max-w-3xl">
          <ShieldCheck className="h-10 w-10 text-brand" />
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">Comment éviter les arnaques</h1>
          <p className="mt-2 text-lg text-slate-300">7 règles simples pour travailler en confiance à Kinshasa.</p>
        </div>
      </section>
      <section className="bg-slate-50 py-10">
        <div className="container-x max-w-3xl space-y-3">
          {CONSEILS.map(({ icon: Icon, titre, texte }, i) => (
            <div key={titre} className="card flex gap-4 p-5">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand text-white"><Icon className="h-5 w-5" /></span>
              <div><h2 className="font-extrabold">{i + 1}. {titre}</h2><p className="mt-1 text-slate-600">{texte}</p></div>
            </div>
          ))}
          <div className="rounded-2xl bg-rouge-50 p-5 ring-1 ring-rouge/20">
            <p className="font-extrabold text-rouge-700">Victime ou témoin d'une arnaque ?</p>
            <p className="mt-1 text-slate-700">Écris-nous à <b>{SITE.email}</b> avec les captures d'écran. Si de l'argent a été volé, porte aussi plainte au commissariat le plus proche.</p>
            <Link to="/contact" className="btn-cta mt-3">Contacter MokeeWork</Link>
          </div>
        </div>
      </section>
    </>
  )
}
