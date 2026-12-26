// Aide et questions fréquentes + comment ça marche + support
import { usePeutContacterMokeeWork } from '../lib/compte'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, Hammer, Briefcase, Building2, ChevronDown, LifeBuoy, Mail, GraduationCap } from 'lucide-react'
import { WhatsAppIcon } from '../components/Icons'
import { SITE, TARIFS } from '../config'
import { waLink, norm } from '../lib/utils'
import { formatMontant } from '../lib/monnaie'

const PARCOURS = [
  { icon: Hammer, titre: 'Vous cherchez un artisan', etapes: ['Choisissez l’espace « Trouver un artisan »', 'Cherchez par métier, nom ou commune et comparez les profils, réalisations et avis', 'Envoyez une demande ou écrivez sur WhatsApp, puis notez l’artisan après le travail'] },
  { icon: Briefcase, titre: 'Vous cherchez un emploi', etapes: ['Choisissez « Trouver un emploi » et complétez votre profil', 'Postulez en 1 clic avec votre CV', 'Suivez la réponse : retenu(e), puis engagé(e) avec votre contrat'] },
  { icon: GraduationCap, titre: 'Vous voulez vous former ou former', etapes: ['Choisissez le bloc « Formation » : « Je veux me former » (gratuit) ou « Je propose une formation »', 'Apprenants : choisissez une formation, regardez le programme, la date et l’adresse, puis inscrivez-vous gratuitement', 'Formateurs : publiez votre formation (location de l’espace), puis confirmez les places des inscrits'] },
  { icon: Building2, titre: 'Vous êtes artisan ou entreprise', etapes: ['Choisissez « Proposer mes services / Recruter »', 'Publiez votre profil avec vos réalisations, ou votre offre d’emploi', 'Recevez des clients ou des candidats et gérez tout depuis votre profil'] },
]

const FAQ = [
  ['Général', [
    ['MokeeWork est-il gratuit ?', 'Oui pour les clients et les chercheurs d’emploi. Les artisans paient un abonnement Premium pour apparaître en haut, et les entreprises paient la publication de leurs offres.'],
    ['Dans quelles villes MokeeWork fonctionne-t-il ?', 'MokeeWork est ouvert à toute la RDC. Les communes de Kinshasa sont disponibles en premier ; les autres villes arrivent progressivement.'],
    ['Comment changer de rubrique ?', 'Un compte peut avoir 2 rubriques : celle choisie à l’inscription et une autre, facultative, à ajouter dans Paramètres > Mes rubriques. Ensuite, Menu ☰ > « Changer de rubrique ».'],
  ]],
  ['Clients', [
    ['Comment choisir un bon artisan ?', 'Regardez le badge vert « Vérifié », ses réalisations en photo, sa note et les avis. Les avis viennent uniquement de clients qui ont terminé une commande.'],
    ['Comment se passe le paiement de l’artisan ?', 'Vous payez l’artisan directement, au prix convenu dans la demande. MokeeWork ne prend aucune commission. Ne payez jamais tout d’avance.'],
    ['Que faire en cas de problème ?', 'Signalez le profil depuis sa page, puis contactez notre support. Notre équipe étudie chaque signalement.'],
  ]],
  ['Plusieurs entreprises ou métiers', [
    ['Puis-je gérer plusieurs entreprises ?', `Oui. Dans « Mes entreprises », appuie sur + et remplis les informations. L’entreprise est validée dès que sa première offre est payée et publiée. La première entreprise coûte ${formatMontant(TARIFS.offreEmploi, 'USD')}, chaque entreprise ajoutée ensuite bénéficie d’une réduction de 50 % (${formatMontant(TARIFS.offreEmploi * (1 - TARIFS.reductionAjout), 'USD')}).`],
    ['Je connais plusieurs métiers, comment faire ?', `Dans « Mes métiers », appuie sur + et ajoute ton deuxième, troisième ou quatrième métier, avec ses propres photos de réalisations. Le premier métier coûte ${formatMontant(TARIFS.metier, 'USD')}, chaque métier ajouté ensuite bénéficie d’une réduction de 50 % (${formatMontant(TARIFS.metier * (1 - TARIFS.reductionAjout), 'USD')}).`],
  ]],
  ['Formations', [
    ['L’inscription à une formation est-elle payante ?', 'Non. Sur MokeeWork, l’inscription est gratuite pour les apprenants. Si quelqu’un vous demande de l’argent pour vous inscrire, signalez-le à contact@mokeework.com.'],
    ['Comment savoir si ma place est confirmée ?', 'Après votre inscription, le centre confirme votre place. Vous recevez une notification et le statut « Place confirmée » apparaît dans Mon profil > Mes formations.'],
    ['Je suis formateur : combien coûte la publication ?', `La location de l’espace coûte ${formatMontant(TARIFS.formation, 'USD')} par formation, payée par Mobile Money. Votre formation reste en ligne jusqu’à sa date de fin.`],
  ]],
  ['Chercheurs d’emploi', [
    ['Dois-je payer pour postuler ?', 'Jamais. Si quelqu’un vous demande de l’argent pour un emploi, c’est une arnaque : signalez-la.'],
    ['Comment savoir si je suis retenu(e) ?', 'Vous recevez une notification à chaque étape : candidature retenue, puis engagement avec le type de contrat, le salaire et la date de début.'],
    ['Puis-je enregistrer mon CV ?', 'Oui : Mon profil > Mon parcours. Il sera proposé automatiquement quand vous postulez.'],
  ]],
  ['Artisans et entreprises', [
    ['Ma première publication est-elle gratuite ?', 'Oui. MokeeWork t’offre ta 1re publication, une seule fois par compte : le 1er métier d’un artisan, la 1re offre d’emploi, le 1er produit ou service d’une entreprise et la 1re formation d’un centre. Si tu la supprimes, la gratuité ne revient pas. Les suivantes sont payantes.'],
    ['Une entreprise peut-elle vendre ses produits ?', `Oui. Une entreprise vérifiée peut recruter (offres d’emploi) et vendre : produits, services, maisons à louer ou à vendre. Menu > « Mes produits et services ». ${formatMontant(TARIFS.produit, 'USD')} par annonce pour 30 jours (la 1re est offerte).`],
    ['Combien coûte MokeeWork ?', `Artisan Premium : ${formatMontant(TARIFS.artisanMensuel, 'USD')} par mois. Offre d’emploi : ${formatMontant(TARIFS.offreEmploi, 'USD')} pour 30 jours. Payable en dollars ou en francs congolais.`],
    ['Pourquoi publier mes réalisations ?', 'Les clients choisissent d’abord avec les yeux. Il faut au moins 3 photos (5 conseillées), dont une de vous au travail. MokeeWork améliore automatiquement la lumière et la netteté, et refuse les photos trop floues.'],
    ['Comment obtenir le badge « Vérifié » ?', 'Artisans : ajoutez votre photo et votre pièce d’identité. Entreprises : renseignez RCCM et Id. Nat. Notre équipe vérifie ensuite votre dossier.'],
  ]],
  ['Paiements', [
    ['Quels moyens de paiement ?', 'MokeePay, Orange Money, Airtel Money ou espèces à notre bureau. Un reçu est disponible dans « Mes paiements ».'],
    ['Mon paiement n’est pas confirmé', 'Les paiements en espèces ou vérifiés à la main sont confirmés par notre équipe. Envoyez-nous la référence de paiement sur WhatsApp.'],
  ]],
]

export default function Aide() {
  const peutMW = usePeutContacterMokeeWork()
  const [q, setQ] = useState('')
  const filtre = norm(q)
  const sections = FAQ.map(([t, items]) => [t, items.filter(([qq, r]) => !filtre || norm(qq + ' ' + r).includes(filtre))]).filter(([, items]) => items.length)
  return (
    <>
      <section className="bg-night py-10 text-white">
        <div className="container-x max-w-3xl">
          <LifeBuoy className="h-9 w-9 text-ciel" />
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight">Aide et questions fréquentes</h1>
          <label className="mt-5 flex items-center gap-3 rounded-xl bg-white px-4 text-night">
            <Search className="h-5 w-5 text-slate-400" /><span className="sr-only">Rechercher</span>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher une question…" className="h-12 w-full bg-transparent outline-none" />
          </label>
        </div>
      </section>
      <section className="bg-slate-50 py-10">
        <div className="container-x max-w-3xl space-y-8">
          <div id="comment-ca-marche">
            <h2 className="text-2xl font-extrabold tracking-tight">Comment ça marche</h2>
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              {PARCOURS.map(({ icon: Icon, titre, etapes }) => (
                <div key={titre} className="card p-5">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-night text-white"><Icon className="h-5 w-5" /></span>
                  <h3 className="mt-3 font-extrabold">{titre}</h3>
                  <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-[15px] text-slate-700">{etapes.map((e) => <li key={e}>{e}</li>)}</ol>
                </div>
              ))}
            </div>
          </div>
          {sections.map(([titre, items]) => (
            <div key={titre}>
              <h2 className="mb-3 text-xl font-extrabold">{titre}</h2>
              <div className="card divide-y divide-slate-100">
                {items.map(([question, reponse]) => (
                  <details key={question} className="group p-4">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-bold">{question}<ChevronDown className="h-5 w-5 shrink-0 transition group-open:rotate-180" /></summary>
                    <p className="mt-2 text-slate-700">{reponse}</p>
                  </details>
                ))}
              </div>
            </div>
          ))}
          {!sections.length && <p className="text-center text-slate-600">Aucune réponse trouvée. Écrivez-nous, nous répondons vite.</p>}
          <div id="support" className="rounded-2xl bg-night p-6 text-white">
            <p className="text-lg font-extrabold">Besoin d'aide ? Contactez le support</p>
            <p className="mt-1 text-slate-200">Du lundi au samedi, de 8 h à 18 h. Réponse rapide sur WhatsApp.</p>
            <div className="mt-4 grid gap-2 sm:grid-cols-3">
              {peutMW && <a href={waLink(SITE.whatsapp, 'Bonjour MokeeWork, j’ai besoin d’aide : ')} target="_blank" rel="noopener noreferrer" className="btn-wa"><WhatsAppIcon className="h-5 w-5" /> WhatsApp</a>}
              <a href={`mailto:${SITE.email}`} className="btn bg-white text-night"><Mail className="h-5 w-5" /> {SITE.email}</a>
              <Link to="/contact" className="btn !bg-white/10 text-white ring-1 ring-white/20">Formulaire de contact</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
