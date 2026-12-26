import { useState } from 'react'
import { useSearchParams, Link, useNavigate } from 'react-router-dom'
import { useDB, useMoi } from '../services/db'
import { entreprisesDe } from '../services/selectors'
import { creerOffre, majProfil, rubriquesDe, gratuiteDisponible, lancementGratuit } from '../services/api'
import { compresserImage } from '../lib/image'
import { useMonnaie, formatMontant } from '../lib/monnaie'
import { Hammer, Building2, Loader2, TrendingUp, Users, Check, Smartphone, GraduationCap, ChevronRight } from 'lucide-react'
import { Field, FileField, SuccessBox, ErrorBox } from '../components/FormBits'
import { METIERS, QUARTIERS, DOMAINES, TYPES_CONTRAT } from '../data/referentiels'
import { envoyerFormulaire } from '../lib/submit'
import { formatCDF, waLink } from '../lib/utils'
import { TARIFS, PAIEMENT, SITE } from '../config'
import { WhatsAppIcon } from '../components/Icons'

export default function Publier() {
  const [params, setParams] = useSearchParams()
  const moi = useMoi()
  // Connecté : seulement les rubriques de son compte (2 au maximum)
  const mes = moi && moi.role !== 'admin' ? rubriquesDe(moi) : null
  const voitArtisan = !mes || mes.includes('artisan')
  const voitEntreprise = !mes || mes.includes('entreprise')
  const voitFormation = !mes || mes.includes('formateur')
  const onglet = !voitArtisan ? 'entreprise' : !voitEntreprise ? 'artisan' : params.get('onglet') === 'entreprise' ? 'entreprise' : 'artisan'
  const choisir = (o) => setParams(o === 'entreprise' ? { onglet: o } : {}, { replace: true })

  return (
    <>
      <section className="bg-night pb-24 pt-10 text-white">
        <div className="container-x text-center">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Publie sur MokeeWork</h1>
          <p className="mx-auto mt-2 max-w-xl text-slate-300">Trouve de nouveaux clients ou recrute la bonne personne. Paiement simple par Mobile Money.</p>
        </div>
      </section>

      <section className="bg-slate-50 pb-16">
        <div className="container-x -mt-16 max-w-3xl">
          {voitArtisan && voitEntreprise && <div role="tablist" className="grid grid-cols-2 gap-1.5 rounded-2xl bg-white p-1.5 shadow-card ring-1 ring-slate-900/5">
            <Onglet actif={onglet === 'artisan'} onClick={() => choisir('artisan')} icon={Hammer}>Je suis artisan, je veux des clients</Onglet>
            <Onglet actif={onglet === 'entreprise'} onClick={() => choisir('entreprise')} icon={Building2}>Je suis entreprise, je recrute</Onglet>
          </div>}

          {voitFormation && <Link to={mes ? '/formations/publier' : '/espace/formation'} className="mt-3 flex items-center gap-3 rounded-2xl bg-violet-50 p-3 text-sm text-violet-900 ring-1 ring-violet-200">
            <GraduationCap className="h-6 w-6 shrink-0" /><span className="flex-1"><b className="block">Tu es formateur ou centre de formation ?</b>Publie ta formation : les apprenants s'inscrivent gratuitement.</span><ChevronRight className="h-5 w-5 shrink-0" />
          </Link>}
          <BandeauCompte onglet={onglet} />

          <div className="card mt-5 p-5 sm:p-8">
            {onglet === 'artisan' ? <FormArtisan key="a" /> : <FormEntreprise key="e" />}
          </div>

          <Modele />
        </div>
      </section>
    </>
  )
}

function Onglet({ actif, onClick, icon: Icon, children }) {
  return (
    <button role="tab" aria-selected={actif} onClick={onClick}
      className={`flex min-h-[3.5rem] items-center justify-center gap-2 rounded-xl px-3 py-2 text-center text-sm font-bold leading-tight transition sm:text-[15px] ${actif ? 'bg-night text-white shadow' : 'text-slate-600 hover:bg-slate-50'}`}>
      <Icon className="hidden h-5 w-5 shrink-0 sm:block" />{children}
    </button>
  )
}

const refCode = (prefix) => `${prefix}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`

// Bandeau ajouté : relie la publication au compte MokeeWork
function BandeauCompte({ onglet }) {
  const moi = useMoi()
  if (!moi) return (
    <p className="mt-4 rounded-xl bg-sky-50 p-3 text-sm text-sky-800">
      Astuce : <Link to={`/bienvenue?suite=${encodeURIComponent('/publier' + (onglet === 'entreprise' ? '?onglet=entreprise' : ''))}`} className="font-bold underline">connecte-toi à ton compte</Link> pour suivre {onglet === 'artisan' ? 'tes clients, tes gains et ton statut Premium' : 'tes candidatures'} dans ton tableau de bord et payer en ligne.
    </p>
  )
  if (onglet === 'artisan' && moi.role === 'artisan') return (
    <p className="mt-4 rounded-xl bg-brand-50 p-3 text-sm text-brand-600">Tu es connecté comme artisan : ce formulaire met à jour ton profil, puis tu passes au paiement Premium. Tes photos de réalisations (3 minimum, dont une au travail) se gèrent dans <Link to="/compte?onglet=realisations" className="font-bold underline">Mes réalisations</Link>.</p>
  )
  if (onglet === 'entreprise' && moi.role === 'entreprise') return (
    <p className="mt-4 rounded-xl bg-brand-50 p-3 text-sm text-brand-600">Connecté comme {moi.entreprise} : ton offre sera liée à ton tableau de bord et tu recevras les candidatures dedans.</p>
  )
  return <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Ton compte est un compte {moi.role}. Pour {onglet === 'artisan' ? 'proposer tes services' : 'recruter'}, crée un compte {onglet} avec un autre numéro.</p>
}

function useEnvoi(type, prefix, apres) {
  const [etat, setEtat] = useState('form')
  const [erreur, setErreur] = useState('')
  const [ref, setRef] = useState('')
  async function onSubmit(ev) {
    ev.preventDefault()
    const form = ev.currentTarget
    const r = refCode(prefix)
    form.elements.namedItem('reference').value = r
    setErreur(''); setEtat('envoi')
    try {
      // L'e-mail de copie ne doit pas bloquer un utilisateur connecté
      let echecEnvoi = null
      try { await envoyerFormulaire(type, form) } catch (x) { echecEnvoi = x }
      // Si l'utilisateur est connecté, on enregistre aussi dans son compte puis on va au paiement
      if (apres && (await apres(new FormData(form)))) return
      if (echecEnvoi) throw echecEnvoi
      setRef(r); setEtat('ok')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (e) { setErreur(e.message); setEtat('form') }
  }
  return { etat, erreur, ref, onSubmit }
}

function FormArtisan() {
  const moi = useMoi()
  const nav = useNavigate()
  const { etat, erreur, ref, onSubmit } = useEnvoi('artisan', 'MWA', async (f) => {
    if (moi?.role !== 'artisan') return false
    const photo = f.get('photo')?.size ? await compresserImage(f.get('photo'), 700).catch(() => null) : null
    const piece = f.get('piece_identite')?.size && f.get('piece_identite').type.startsWith('image/') ? await compresserImage(f.get('piece_identite'), 1000).catch(() => null) : null
    await majProfil({
      nom: f.get('nom'), quartier: f.get('quartier'), description: f.get('description'),
      ...(f.get('metier') !== 'Autre métier' && { metier: f.get('metier') }), prix: Number(f.get('prix')), devise: f.get('devise') === 'USD' ? 'USD' : 'CDF',
      ...(photo && { photo }), ...(piece && { pieceIdentite: piece }),
    })
    nav('/paiement?objet=abonnement')
    return true
  })
  if (etat === 'ok') return <Paiement ref_={ref} montant={TARIFS.artisanMensuel} quoi="ton profil artisan" />
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <h2 className="text-xl font-extrabold">Crée ton profil artisan</h2>
        <p className="text-slate-600">Les clients de ton quartier te contactent directement sur WhatsApp.</p>
      </div>
      <input type="hidden" name="reference" />
      <Field label="Nom complet"><input name="nom" required minLength={3} autoComplete="name" defaultValue={moi?.role === 'artisan' ? moi.nom : ''} className="field" placeholder="Ex : Jean-Pierre Mbuyi Kalala" /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Métier">
          <select name="metier" required className="field" defaultValue="">
            <option value="" disabled>Choisis ton métier</option>
            {METIERS.map((m) => <option key={m}>{m}</option>)}
            <option>Autre métier</option>
          </select>
        </Field>
        <Field label="Commune">
          <select name="quartier" required className="field" defaultValue="">
            <option value="" disabled>Choisis ta commune</option>
            {QUARTIERS.map((q) => <option key={q}>{q}</option>)}
          </select>
        </Field>
        <Field label="Téléphone WhatsApp"><input name="telephone" required type="tel" inputMode="tel" pattern="^\+?[0-9 ]{9,16}$" className="field" placeholder="+243 81 234 5678" /></Field>
        <Field label="Prix de départ" hint="Le prix minimum d'une intervention">
          <span className="grid grid-cols-[1fr_96px] gap-2">
            <input name="prix" required type="number" inputMode="decimal" min={1} step="any" className="field" placeholder="25000" />
            <select name="devise" defaultValue="CDF" className="field" aria-label="Devise"><option value="CDF">CDF</option><option value="USD">$</option></select>
          </span>
        </Field>
      </div>
      <FileField label="Photo de profil" name="photo" required accept="image/*" hint="Une photo nette de toi, au travail si possible · 5 Mo max" />
      <Field label="Description">
        <textarea name="description" required minLength={30} rows={4} className="field resize-none" placeholder="Décris ton expérience, tes services, les quartiers où tu te déplaces…" />
      </Field>
      <FileField label="Pièce d'identité (pour le badge Vérifié)" name="piece_identite" accept="image/*,.pdf" hint="Carte d'électeur, passeport ou permis · jamais publiée" />
      <ErrorBox message={erreur} />
      <button type="submit" disabled={etat === 'envoi'} className="btn-cta w-full !py-4 text-base">
        {etat === 'envoi' ? <><Loader2 className="h-5 w-5 animate-spin" /> Envoi…</> : `Publier mon profil – ${formatMontant(TARIFS.artisanMensuel, 'USD')} / mois`}
      </button>
      <p className="text-center text-xs text-slate-600">En publiant, tu acceptes les <Link to="/cgv" className="underline">CGV</Link>. Ton profil est mis en ligne après vérification et paiement.</p>
    </form>
  )
}

function FormEntreprise() {
  const moi = useMoi()
  const nav = useNavigate()
  const dbPub = useDB()
  const [paramsPub] = useSearchParams()
  const mesEnt = moi?.role === 'entreprise' ? entreprisesDe(dbPub, moi.id) : []
  const [entId, setEntId] = useState(() => (mesEnt.some((x) => x.id === paramsPub.get('entreprise')) ? paramsPub.get('entreprise') : moi?.id))
  const entChoisie = mesEnt.find((x) => x.id === entId)
  const reductionEnt = entChoisie && !entChoisie.principale && entChoisie.statut !== 'validee' && mesEnt.some((x) => x.id !== entChoisie.id && x.statut === 'validee')
  const { etat, erreur, ref, onSubmit } = useEnvoi('entreprise', 'MWE', async (f) => {
    if (moi?.role !== 'entreprise') return false
    const e = await creerOffre(Object.fromEntries(f))
    nav(`/paiement?objet=offre&ref=${e.id}`)
    return true
  })
  if (etat === 'ok') return <Paiement ref_={ref} montant={TARIFS.offreEmploi} quoi="ton offre d'emploi" />
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <h2 className="text-xl font-extrabold">Publie ton offre d'emploi</h2>
        <p className="text-slate-600">Reçois les candidatures avec CV par e-mail et WhatsApp.</p>
      </div>
      <input type="hidden" name="reference" />
      {mesEnt.length > 1 ? (
        <Field label="Pour quelle entreprise ?">
          <select name="entrepriseId" value={entId} onChange={(e) => setEntId(e.target.value)} className="field">
            {mesEnt.map((x) => <option key={x.id} value={x.id}>{x.nom}{x.statut !== 'validee' ? ' (en attente)' : ''}</option>)}
          </select>
        </Field>
      ) : <input type="hidden" name="entrepriseId" value={entId || ''} />}
      {reductionEnt && <p className="rounded-xl bg-brand p-3 text-sm font-bold text-white">🎉 Réduction de 50 % obtenue : la 1re offre de « {entChoisie.nom} » coûte {formatMontant(TARIFS.offreEmploi * (1 - TARIFS.reductionAjout), 'USD')} au lieu de {formatMontant(TARIFS.offreEmploi, 'USD')}.</p>}
      <Field label="Nom de l'entreprise"><input name="entreprise" key={entId} required minLength={2} autoComplete="organization" defaultValue={entChoisie?.nom || moi?.entreprise || ''} readOnly={Boolean(entChoisie)} className="field" placeholder="Ex : Kin Market Express" /></Field>
      <Field label="Poste à pourvoir"><input name="poste" required minLength={3} className="field" placeholder="Ex : Vendeur(se) en boutique" /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Salaire" hint="Choisis si tu paies en francs ou en dollars">
          <span className="grid grid-cols-[1fr_96px] gap-2">
            <input name="salaire" required type="number" inputMode="decimal" min={1} step="any" className="field" placeholder="450000" />
            <select name="devise" defaultValue="CDF" className="field" aria-label="Devise du salaire"><option value="CDF">CDF</option><option value="USD">USD ($)</option></select>
          </span>
        </Field>
        <Field label="Par">
          <select name="periode" className="field" defaultValue="mois"><option value="mois">Mois</option><option value="jour">Jour</option></select>
        </Field>
        <Field label="Type de contrat">
          <select name="type_contrat" required className="field" defaultValue="">
            <option value="" disabled>Choisis</option>
            {TYPES_CONTRAT.map((t) => <option key={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Domaine">
          <select name="domaine" required className="field" defaultValue="">
            <option value="" disabled>Choisis</option>
            {DOMAINES.map((d) => <option key={d}>{d}</option>)}
            <option>Autre</option>
          </select>
        </Field>
        <Field label="Expérience demandée">
          <select name="experience" className="field" defaultValue="0">
            <option value="0">Sans expérience (débutant accepté)</option>
            <option value="1">1 an</option><option value="2">2 ans</option><option value="3">3 ans</option><option value="5">5 ans et plus</option>
          </select>
        </Field>
        <Field label="Commune du poste">
          <select name="quartier" required className="field" defaultValue="">
            <option value="" disabled>Choisis</option>
            {QUARTIERS.map((q) => <option key={q}>{q}</option>)}
          </select>
        </Field>
        <Field label="Téléphone WhatsApp du recruteur"><input name="telephone" required type="tel" inputMode="tel" pattern="^\+?[0-9 ]{9,16}$" className="field" placeholder="+243 81 234 5678" /></Field>
      </div>
      <Field label="E-mail pour recevoir les CV"><input name="email" required type="email" autoComplete="email" className="field" placeholder="rh@monentreprise.cd" /></Field>
      <Field label="Description du poste">
        <textarea name="description" required minLength={40} rows={5} className="field resize-none" placeholder="Missions, horaires, compétences demandées, avantages…" />
      </Field>
      <ErrorBox message={erreur} />
      <button type="submit" disabled={etat === 'envoi'} className="btn-cta w-full !py-4 text-base">
        {etat === 'envoi' ? <><Loader2 className="h-5 w-5 animate-spin" /> Envoi…</> : gratuiteDisponible(moi, 'offre') ? `Publier mon offre – ${lancementGratuit() ? 'gratuit' : '1re publication offerte'}` : `Publier une offre – ${formatMontant(reductionEnt ? TARIFS.offreEmploi * (1 - TARIFS.reductionAjout) : TARIFS.offreEmploi, 'USD')}`}
      </button>
      <p className="text-center text-xs text-slate-600">En publiant, tu acceptes les <Link to="/cgv" className="underline">CGV</Link>. L'offre reste en ligne 30 jours.</p>
    </form>
  )
}

function Paiement({ ref_, montant, quoi }) {
  const { double } = useMonnaie()
  const prix = double(montant, 'USD')
  const msg = `Bonjour MokeeWork, j'ai payé ${prix} pour ${quoi}. Référence : ${ref_}. Voici la capture de mon paiement :`
  return (
    <div>
      <SuccessBox title="Demande reçue !">
        <p>Dernière étape : le paiement de <b>{prix}</b> pour mettre en ligne {quoi}.</p>
      </SuccessBox>
      <div className="mt-6 rounded-2xl bg-slate-50 p-5 ring-1 ring-slate-200">
        <p className="text-sm font-semibold text-slate-600">Ta référence de paiement</p>
        <p className="mt-1 font-mono text-2xl font-extrabold tracking-wider">{ref_}</p>
        <p className="mt-4 text-sm font-semibold">Envoie {prix} à <b>{PAIEMENT.nomBeneficiaire}</b> :</p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {[['MokeePay', PAIEMENT.mokeepay, 'bg-night'], ['M-Pesa', PAIEMENT.mpesa, 'bg-red-600'], ['Orange Money', PAIEMENT.orange, 'bg-orange-500'], ['Airtel Money', PAIEMENT.airtel, 'bg-rose-600']].map(([n, num, c]) => (
            <li key={n} className="flex items-center gap-3 rounded-xl bg-white p-3 ring-1 ring-slate-200">
              <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg text-white ${c}`}><Smartphone className="h-4 w-4" /></span>
              <span className="min-w-0"><span className="block text-xs text-slate-600">{n}</span><span className="block whitespace-nowrap font-bold">{num}</span></span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-slate-600">Indique la référence <b>{ref_}</b> dans le motif, puis envoie-nous la capture du paiement. Mise en ligne sous 24 h.</p>
        <a href={waLink(SITE.whatsapp, msg)} target="_blank" rel="noopener noreferrer" className="btn-wa mt-4 w-full !py-3.5"><WhatsAppIcon /> Envoyer la preuve de paiement</a>
        <Link to="/compte" className="btn-ghost mt-2 w-full">Créer mon compte pour suivre et payer en ligne</Link>
      </div>
    </div>
  )
}

function Modele() {
  const { double } = useMonnaie()
  return (
    <div className="mt-10">
      <h2 className="text-center text-2xl font-extrabold tracking-tight">Comment on gagne de l'argent, ensemble</h2>
      <p className="mx-auto mt-2 max-w-xl text-center text-slate-600">Pour les clients et les candidats, MokeeWork est 100 % gratuit. Seuls ceux qui veulent être vus paient.</p>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <Offre icon={TrendingUp} titre="Artisans" prix={double(TARIFS.artisanMensuel, 'USD')} periode="par mois"
          points={['Ton profil avec photos, services et prix', 'Placé en haut des résultats de ta commune', 'Badge vert « Vérifié » après contrôle', 'Contacts illimités sur WhatsApp, sans commission']} />
        <Offre icon={Users} titre="Entreprises" prix={double(TARIFS.offreEmploi, 'USD')} periode="par offre"
          points={['Ton offre en ligne pendant 30 jours', 'Candidatures avec CV par e-mail', 'Numéro WhatsApp des candidats', 'Mise en avant sur la page d’accueil']} />
      </div>
    </div>
  )
}

function Offre({ icon: Icon, titre, prix, periode, points }) {
  return (
    <div className="card p-6">
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-night text-white"><Icon className="h-5 w-5" /></span>
        <h3 className="text-lg font-extrabold">{titre}</h3>
      </div>
      <p className="mt-4"><span className="text-2xl font-extrabold">{prix}</span> <span className="text-slate-600">{periode}</span></p>
      <ul className="mt-4 space-y-2">
        {points.map((p) => <li key={p} className="flex gap-2 text-[15px]"><Check className="mt-0.5 h-5 w-5 shrink-0 text-brand" />{p}</li>)}
      </ul>
    </div>
  )
}
