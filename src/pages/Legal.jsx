import { Link } from 'react-router-dom'
import { BadgeCheck, Users, Target } from 'lucide-react'
import { SITE, TARIFS } from '../config'
import { formatMontant } from '../lib/monnaie'

// Les champs marqués <A> sont à compléter avec les informations officielles de la société.
const A = ({ children }) => <mark className="rounded bg-amber-100 px-1 text-amber-900">{children}</mark>

function PageTexte({ titre, maj, children }) {
  return (
    <>
      <section className="bg-night py-10 text-white">
        <div className="container-x max-w-3xl">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{titre}</h1>
          {maj && <p className="mt-1 text-sm text-slate-400">Dernière mise à jour : {maj}</p>}
        </div>
      </section>
      <section className="bg-slate-50 py-10">
        <div className="container-x max-w-3xl">
          <div className="card space-y-6 p-5 text-[16px] leading-relaxed text-slate-700 sm:p-8 [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-extrabold [&_h2]:text-night [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1">
            {children}
          </div>
        </div>
      </section>
    </>
  )
}

const MAJ = '3 décembre 2026'

export function APropos() {
  return (
    <>
      <section className="bg-night py-14 text-white">
        <div className="container-x max-w-3xl">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl">Le travail, plus simple à Kinshasa.</h1>
          <p className="mt-4 text-lg text-slate-300">MokeeWork est née d'un constat simple : à Kinshasa, trouver un bon plombier ou un emploi sérieux passe trop souvent par le bouche-à-oreille. Nous voulons qu'un artisan honnête soit trouvé facilement, et qu'un jeune diplômé voie les offres sans connaître « quelqu'un ».</p>
        </div>
      </section>
      <section className="bg-slate-50 py-12">
        <div className="container-x grid max-w-5xl gap-5 md:grid-cols-3">
          {[
            [Target, 'Notre mission', 'Connecter les Congolais aux artisans et aux employeurs de confiance, directement sur WhatsApp, l’outil que tout le monde utilise déjà.'],
            [BadgeCheck, 'La confiance d’abord', "Chaque artisan est vérifié (identité, téléphone, références) avant d'obtenir le badge vert. Les avis aident à garder un niveau élevé."],
            [Users, 'Pour tout le monde', 'Gratuit pour les clients et les candidats. Les artisans et les entreprises paient un petit montant pour être visibles.'],
          ].map(([Icon, t, p]) => (
            <div key={t} className="card p-6">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand text-white"><Icon className="h-5 w-5" /></span>
              <h2 className="mt-4 text-lg font-extrabold">{t}</h2>
              <p className="mt-1 text-slate-600">{p}</p>
            </div>
          ))}
        </div>
        <div className="container-x mt-8 max-w-5xl text-center">
          <Link to="/contact" className="btn-cta">Nous contacter</Link>
        </div>
      </section>
    </>
  )
}

export function MentionsLegales() {
  return (
    <PageTexte titre="Mentions légales" maj={MAJ}>
      <div>
        <h2>Éditeur du site</h2>
        <p>Le site {SITE.domaine} est édité par <b>MokeeWork SARL</b>, société à responsabilité limitée au capital de <A>montant</A>, immatriculée au RCCM de Kinshasa sous le numéro <A>CD/KNG/RCCM/XX-X-XXXXX</A>, Identification nationale <A>XX-XXXX-XXXXXXX</A>, numéro d'impôt <A>AXXXXXXXX</A>.</p>
        <p className="mt-2">Siège social : {SITE.adresse}.<br />E-mail : <a className="font-semibold text-night underline" href={`mailto:${SITE.email}`}>{SITE.email}</a><br />Directeur de la publication : <A>Nom du gérant</A>.</p>
      </div>
      <div>
        <h2>Hébergement</h2>
        <p>Le site est hébergé par Hostinger International Ltd., 61 Lordou Vironos Street, 6023 Larnaca, Chypre – www.hostinger.com.</p>
      </div>
      <div>
        <h2>Propriété intellectuelle</h2>
        <p>La marque MokeeWork, le logo, la charte graphique et les contenus rédigés par MokeeWork sont protégés. Toute reproduction sans autorisation écrite est interdite. Les photos et textes publiés par les artisans et entreprises restent leur propriété ; ils accordent à MokeeWork le droit de les afficher sur la plateforme.</p>
      </div>
      <div>
        <h2>Responsabilité</h2>
        <p>MokeeWork met en relation des clients, des artisans, des candidats et des employeurs. MokeeWork n'est pas partie aux contrats conclus entre eux et ne peut être tenue responsable de la qualité des travaux, du paiement des prestations ou du déroulement d'un recrutement. Nous retirons toute annonce signalée comme frauduleuse.</p>
      </div>
      <div>
        <h2>Droit applicable</h2>
        <p>Le présent site est soumis au droit de la République Démocratique du Congo. Tout litige relève des juridictions compétentes de Kinshasa.</p>
      </div>
    </PageTexte>
  )
}

export function CGV() {
  return (
    <PageTexte titre="Conditions générales de vente et d'utilisation" maj={MAJ}>
      <div>
        <h2>1. Objet</h2>
        <p>Les présentes conditions encadrent l'utilisation de {SITE.domaine} et la vente des services payants de MokeeWork : l'abonnement artisan et la publication d'offres d'emploi.</p>
      </div>
      <div>
        <h2>2. Services gratuits</h2>
        <p>La recherche d'artisans, la consultation des offres, le contact par WhatsApp et l'envoi de candidatures sont gratuits pour les clients et les candidats. MokeeWork ne prélève aucune commission sur les travaux réalisés.</p>
      </div>
      <div>
        <h2>3. Abonnement artisan</h2>
        <ul>
          <li>Prix : {formatMontant(TARIFS.artisanMensuel, 'USD')} par mois, payable d'avance en dollars ou en francs congolais au taux du jour affiché sur MokeeWork.</li>
          <li>Le profil est publié après vérification de l'identité et réception du paiement, en général sous 24 heures.</li>
          <li>Les profils abonnés sont placés en tête des résultats de leur quartier et de leur métier.</li>
          <li>Sans renouvellement, le profil est masqué à la fin du mois payé.</li>
        </ul>
      </div>
      <div>
        <h2>4. Publication d'offre d'emploi</h2>
        <ul>
          <li>Prix : {formatMontant(TARIFS.offreEmploi, 'USD')} par offre (ou l'équivalent en francs congolais), pour une durée de 30 jours.</li>
          <li>L'offre doit décrire un poste réel, avec un salaire réel. Il est interdit de demander de l'argent aux candidats.</li>
          <li>MokeeWork peut refuser ou retirer une offre trompeuse ou discriminatoire, sans remboursement.</li>
        </ul>
      </div>
      <div>
        <h2>5. Paiement</h2>
        <p>Les paiements se font par M-Pesa, Orange Money ou Airtel Money, en francs congolais, avec la référence fournie à la fin du formulaire. Un reçu est envoyé par WhatsApp ou e-mail.</p>
      </div>
      <div>
        <h2>6. Remboursement</h2>
        <p>Si votre profil ou votre offre n'est pas publié dans les 72 heures suivant le paiement pour une raison qui nous est imputable, vous êtes remboursé intégralement sur demande à {SITE.email}. Une fois publié, le service est considéré comme fourni.</p>
      </div>
      <div>
        <h2>7. Obligations des utilisateurs</h2>
        <ul>
          <li>Fournir des informations exactes (identité, métier, prix, salaire).</li>
          <li>Respecter les prix annoncés et les engagements pris avec les clients.</li>
          <li>Ne publier aucun contenu illégal, injurieux ou trompeur.</li>
          <li>Les avis doivent refléter une expérience réelle.</li>
        </ul>
      </div>
      <div>
        <h2>8. Contact et litiges</h2>
        <p>Pour toute réclamation : {SITE.email}. Nous cherchons d'abord une solution amiable. À défaut, les juridictions de Kinshasa sont compétentes.</p>
      </div>
    </PageTexte>
  )
}

export function Confidentialite() {
  return (
    <PageTexte titre="Politique de confidentialité" maj={MAJ}>
      <p>MokeeWork respecte ta vie privée et traite tes données conformément à l'ordonnance-loi n°23/010 du 13 mars 2023 portant Code du numérique en RDC.</p>
      <div>
        <h2>Données que nous collectons</h2>
        <ul>
          <li><b>Candidats</b> : nom, numéro WhatsApp, CV, message.</li>
          <li><b>Artisans</b> : nom, métier, quartier, téléphone, prix, photo, description, pièce d'identité (pour la vérification uniquement).</li>
          <li><b>Entreprises</b> : nom de l'entreprise, contact du recruteur, détails du poste.</li>
          <li><b>Formulaire de contact</b> : nom, e-mail, téléphone, message.</li>
        </ul>
      </div>
      <div>
        <h2>Pourquoi nous les utilisons</h2>
        <ul>
          <li>Transmettre ta candidature à l'employeur que tu as choisi, et à lui seul.</li>
          <li>Publier ton profil artisan ou ton offre, et vérifier ton identité.</li>
          <li>Te répondre et assurer le suivi des paiements.</li>
        </ul>
        <p className="mt-2">Nous ne vendons jamais tes données. Ta pièce d'identité n'est jamais publiée.</p>
      </div>
      <div>
        <h2>Durée de conservation</h2>
        <p>Les candidatures sont conservées 12 mois, les profils et offres pendant leur publication puis 12 mois, les justificatifs de paiement selon les obligations comptables.</p>
      </div>
      <div>
        <h2>Tes droits</h2>
        <p>Tu peux demander l'accès, la correction ou la suppression de tes données à tout moment en écrivant à <a className="font-semibold text-night underline" href={`mailto:${SITE.email}`}>{SITE.email}</a>. Nous répondons sous 30 jours.</p>
      </div>
      <div>
        <h2>Sécurité et cookies</h2>
        <p>Le site utilise une connexion chiffrée (HTTPS). Pour mesurer l'efficacité de ses publicités sur Facebook et Instagram, MokeeWork utilise le pixel de Meta : il enregistre les pages visitées et certaines actions (inscription, demande de contact), sans envoyer votre nom, votre téléphone, votre e-mail ni vos documents. Meta peut utiliser des cookies à cette fin, selon sa propre politique de confidentialité. Les liens WhatsApp ouvrent l'application WhatsApp, soumise à sa propre politique de confidentialité.</p>
      </div>
    </PageTexte>
  )
}

export function PolitiqueUtilisation() {
  return (
    <PageTexte titre="Politique d'utilisation" maj={MAJ}>
      <p>MokeeWork met en relation des clients, des artisans, des chercheurs d'emploi et des entreprises partout en République Démocratique du Congo. Pour que chacun puisse travailler en confiance, l'utilisation de {SITE.domaine} est soumise aux règles ci-dessous. En créant un compte, tu les acceptes.</p>
      <div>
        <h2>1. Ton compte</h2>
        <ul>
          <li>Les informations de ton profil doivent être vraies : nom, adresse, numéro WhatsApp, métier, expérience, entreprise.</li>
          <li>Un seul compte par personne. Il est interdit de se faire passer pour quelqu'un d'autre ou pour une entreprise.</li>
          <li>Il faut avoir au moins 16 ans pour chercher un emploi et 18 ans pour proposer des services payants ou recruter.</li>
          <li>Tu es responsable de ton mot de passe. Ne le partage jamais : MokeeWork ne te le demandera jamais.</li>
        </ul>
      </div>
      <div>
        <h2>2. Ce que tu publies</h2>
        <ul>
          <li>Les photos de réalisations doivent montrer ton propre travail. Les photos prises sur Internet ou chez un autre artisan sont interdites.</li>
          <li>La photo « au travail » doit vraiment te montrer en train de travailler.</li>
          <li>Les prix affichés doivent être les prix réellement pratiqués.</li>
          <li>Une offre d'emploi doit correspondre à un poste réel, avec un salaire réel.</li>
          <li>MokeeWork peut améliorer automatiquement tes photos (lumière, netteté) et refuser ou retirer une photo floue, trompeuse ou hors sujet.</li>
        </ul>
      </div>
      <div>
        <h2>3. Comportements interdits</h2>
        <ul>
          <li>Demander de l'argent à un candidat pour un emploi, une formation ou un « dossier ».</li>
          <li>Les arnaques, les faux profils, les fausses offres et les faux avis.</li>
          <li>Les insultes, les menaces, le harcèlement et les propos discriminatoires (origine, ethnie, religion, sexe, handicap).</li>
          <li>Publier des contenus illégaux, violents ou à caractère sexuel.</li>
          <li>Utiliser MokeeWork pour récupérer les coordonnées des utilisateurs à d'autres fins (publicité, revente).</li>
          <li>Contourner les règles de paiement ou les systèmes de sécurité de la plateforme.</li>
        </ul>
      </div>
      <div>
        <h2>4. Avis et notes</h2>
        <p>Seul un client qui a terminé une commande avec un artisan peut le noter. Un avis doit décrire une expérience réelle, sans insulte. MokeeWork peut retirer un avis faux ou abusif.</p>
      </div>
      <div>
        <h2>5. Signalement et modération</h2>
        <p>Chaque profil peut être signalé ou bloqué. Notre équipe examine les signalements, en général sous 24 heures, et peut demander des justificatifs.</p>
      </div>
      <div>
        <h2>6. Sanctions</h2>
        <p>Selon la gravité : avertissement, retrait du contenu, retrait des badges, suspension temporaire ou bannissement définitif, sans remboursement des services payés. En cas d'arnaque ou d'infraction, MokeeWork peut transmettre les informations utiles aux autorités compétentes.</p>
      </div>
      <div>
        <h2>7. Rôle de MokeeWork</h2>
        <p>MokeeWork est un intermédiaire de mise en relation. Les accords entre clients et artisans, ou entre candidats et employeurs, se font directement entre eux. Voir aussi nos <Link to="/cgv" className="font-semibold text-night underline">CGV</Link> et notre <Link to="/confidentialite" className="font-semibold text-night underline">politique de confidentialité</Link>.</p>
      </div>
      <div>
        <h2>8. Modifications et contact</h2>
        <p>Cette politique peut évoluer ; la date de mise à jour est indiquée en haut de la page. Pour toute question : <a className="font-semibold text-night underline" href={`mailto:${SITE.email}`}>{SITE.email}</a>.</p>
      </div>
    </PageTexte>
  )
}
