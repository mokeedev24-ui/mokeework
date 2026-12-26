import { useEffect, useState } from 'react'
import { useSearchParams, useNavigate, Link } from 'react-router-dom'
import { Loader2, Smartphone, Banknote, Wallet, Crown, CheckCircle2, ArrowLeft, Printer, Share2, ExternalLink, FlaskConical, RefreshCw, Gift } from 'lucide-react'
import { Field, ErrorBox, SuccessBox } from '../components/FormBits'
import { WhatsAppIcon } from '../components/Icons'
import { Badge, Vide, Modal, dateCourte, dateHeure, toast, PremiumBadge } from '../components/ui'
import { useDB, useMoi } from '../services/db'
import { trouverArtisan, STATUTS_PAIEMENT, METHODES, lienFormation, entrepriseAjoutee } from '../services/selectors'
import { BlocPartage } from '../components/Partage'
import { creerPaiement, confirmerPaiement, montantPour, tarifPour, afficherTel, lierSessionMokeePay, confirmerPaiementMokeePay, validerPaiementTest, gratuiteDisponible, publierGratuitement, lancementGratuit } from '../services/api'
import { creerSessionMokeePay, statutMokeePay } from '../lib/mokeepay'
import { cleVerification, estVerifie } from '../lib/verification'
import { BlocVerification } from './Verification'
import { waLink } from '../lib/utils'
import { useMonnaie, formatMontant, taux as lireTaux } from '../lib/monnaie'
import { getDB } from '../services/db'
const getDBDevise = () => (getDB().devise === 'CDF' ? 'CDF' : 'USD')
import { PAIEMENT, SITE, DEMO_MODE, DUREE_PREMIUM_JOURS, DUREE_OFFRE_JOURS } from '../config'

const MOYENS = [
  { id: 'mokeepay', label: 'MokeePay', icon: Wallet, cls: 'bg-night', num: () => PAIEMENT.mokeepay, sous: 'Mobile Money via mokeepay.shop' },
  { id: 'orange', label: 'Orange Money', icon: Smartphone, cls: 'bg-orange-500', num: () => PAIEMENT.orange },
  { id: 'airtel', label: 'Airtel Money', icon: Smartphone, cls: 'bg-rose-600', num: () => PAIEMENT.airtel },
  { id: 'especes', label: 'Espèces', icon: Banknote, cls: 'bg-brand-600', num: () => SITE.adresse },
]

// ================= Page Paiement =================
export function Paiement() {
  const [params] = useSearchParams()
  const db = useDB()
  const moi = useMoi()
  const nav = useNavigate()
  const objet = ['offre', 'formation', 'metier', 'produit'].includes(params.get('objet')) ? params.get('objet') : 'abonnement'
  const refId = params.get('ref') || (objet === 'abonnement' ? moi.artisanId : '')
  const [methode, setMethode] = useState('mokeepay')
  const [session, setSession] = useState(null) // session MokeePay { id, checkout_url, test }
  const [verif, setVerif] = useState(false)
  const [devisePaie, setDevisePaie] = useState(() => getDBDevise())
  const [numero, setNumero] = useState(afficherTel(moi.telephone))
  const [etape, setEtape] = useState('choix') // choix | mokeepay | validation | fini
  const [paiement, setPaiement] = useState(null)
  const [erreur, setErreur] = useState('')
  const [charge, setCharge] = useState(false)

  const artisan = objet === 'abonnement' || objet === 'metier' ? trouverArtisan(db, refId) : null
  const offre = objet === 'offre' ? db.emploisCustom.find((e) => String(e.id) === String(refId)) : null
  const formation = objet === 'formation' ? (db.formations || []).find((f) => String(f.id) === String(refId)) : null
  const produit = objet === 'produit' ? (db.produits || []).find((x) => String(x.id) === String(refId)) : null
  if ((objet === 'produit' && (!produit || produit.entrepriseUserId !== moi.id)) || ((objet === 'abonnement' || objet === 'metier') && (!artisan || artisan.userId !== moi.id)) || (objet === 'offre' && (!offre || offre.entrepriseUserId !== moi.id)) || (objet === 'formation' && (!formation || formation.formateurUserId !== moi.id))) {
    return <section className="bg-slate-50 py-12"><div className="container-x max-w-md"><Vide titre="Rien à payer ici" texte={moi.role === 'client' ? 'Les paiements concernent les artisans (abonnement) et les entreprises (offres).' : 'Choisis d’abord ce que tu veux payer depuis ton tableau de bord.'} action={{ to: '/compte', label: 'Mon tableau de bord' }} /></div></section>
  }
  const taux = lireTaux(db)
  const tarif = tarifPour(objet, refId)
  const ent = offre?.entrepriseId ? entrepriseAjoutee(db, offre.entrepriseId) : null
  const montant = montantPour(objet, devisePaie, refId)
  const prixTxt = formatMontant(montant, devisePaie)
  const moyen = MOYENS.find((m) => m.id === methode)

  const description = objet === 'produit' ? `MokeeWork – annonce ${produit?.titre || ''}` : objet === 'metier' ? `MokeeWork – validation du métier ${artisan?.metier || ''}` : objet === 'abonnement' ? 'MokeeWork – abonnement Premium artisan' : objet === 'formation' ? `MokeeWork – publication de formation` : 'MokeeWork – publication d’offre d’emploi'
  async function payer(e) {
    e.preventDefault()
    setErreur(''); setCharge(true)
    try {
      const p = await creerPaiement({ objet, refId, methode, numero, devise: devisePaie })
      setPaiement(p)
      if (methode === 'mokeepay') {
        // MokeePay facture en francs congolais : on convertit le montant si besoin
        const montantCDF = devisePaie === 'CDF' ? p.montant : Math.round(p.montant * taux)
        try {
          const s = await creerSessionMokeePay({ montantCDF, reference: p.reference, description: description.trim(), telephone: p.numero || null })
          await lierSessionMokeePay(p.id, s)
          setSession(s)
        } catch (x) { setErreur(x.message) }
        setEtape('mokeepay'); setCharge(false)
        return
      }
      setEtape(methode === 'especes' ? 'fini' : 'validation')
    } catch (x) { setErreur(x.message) }
    setCharge(false)
  }
  // Mobile Money : en production c'est l'opérateur qui confirme (callback serveur).
  async function jaiValide() {
    setCharge(true)
    if (DEMO_MODE) await confirmerPaiement(paiement.id)
    setEtape('fini'); setCharge(false)
  }
  const pFinal = paiement && db.paiements.find((x) => x.id === paiement.id)
  async function verifierMokeePay(silencieux = false) {
    if (!session || !paiement) return
    if (!silencieux) { setVerif(true); setErreur('') }
    try {
      const st = await statutMokeePay(session.id)
      if (st.status === 'SUCCESS') { await confirmerPaiementMokeePay(paiement.id, st); setEtape('fini') }
      else if (st.status === 'FAILED') setErreur('MokeePay indique que le paiement a échoué. Tu peux réessayer.')
      else if (!silencieux) setErreur('Pas encore de confirmation de MokeePay. Termine le paiement sur MokeePay, puis appuie de nouveau ici.')
    } catch (x) { if (!silencieux) setErreur(x.message) }
    if (!silencieux) setVerif(false)
  }
  // Vérifie automatiquement toutes les 5 secondes pendant que la personne paie sur MokeePay
  useEffect(() => {
    if (etape !== 'mokeepay' || !session) return
    const t = setInterval(() => verifierMokeePay(true), 5000)
    const auRetour = () => { if (document.visibilityState === 'visible') verifierMokeePay(true) }
    document.addEventListener('visibilitychange', auRetour)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', auRetour) }
  }, [etape, session?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  async function payerEnTest() {
    setCharge(true); setErreur('')
    try { await validerPaiementTest(paiement.id); setEtape('fini') } catch (x) { setErreur(x.message) }
    setCharge(false)
  }

  // Vérification obligatoire : pas de publication sans compte approuvé par MokeeWork
  const cleVerif = cleVerification(objet, refId, db)
  if (etape === 'choix' && !estVerifie(moi, cleVerif)) {
    return (
      <section className="bg-slate-50 py-8"><div className="container-x max-w-xl"><BlocVerification cle={cleVerif} retour={`/paiement?objet=${objet}&ref=${refId}`} /></div></section>
    )
  }

  // 1re publication offerte (une seule fois par compte et par type)
  if (etape === 'choix' && gratuiteDisponible(moi, objet)) {
    const suite = { offre: '/compte?onglet=offres', metier: '/mes-metiers', formation: '/compte?onglet=formations', produit: '/mes-produits' }[objet]
    return (
      <section className="bg-slate-50 py-8"><div className="container-x max-w-xl">
        <div className="card overflow-hidden">
          <div className="bg-brand p-6 text-center text-white">
            <Gift className="mx-auto h-12 w-12" />
            <p className="mt-2 text-2xl font-extrabold">{lancementGratuit() ? 'Publication gratuite' : 'Ta première publication est offerte'}</p>
            <p className="mt-1 text-white/90">{description.replace('MokeeWork – ', '')}</p>
          </div>
          <div className="space-y-3 p-5 text-[15px]">
            {lancementGratuit()
              ? <p>Pendant le lancement de MokeeWork, <b>toutes les publications sont gratuites</b>. Profites-en !</p>
              : <><p>MokeeWork t’offre ta 1re publication, une seule fois. Les suivantes coûteront <b>{formatMontant(tarif.base, 'USD')}</b>.</p>
                <p className="text-sm text-slate-500">Attention : si tu supprimes cette publication, la gratuité ne revient pas.</p></>}
            <ErrorBox message={erreur} />
            <button disabled={charge} onClick={async () => {
              setErreur(''); setCharge(true)
              try { await publierGratuitement({ objet, refId }); toast('Publié gratuitement ✔'); nav(suite, { replace: true }) } catch (x) { setErreur(x.message) }
              setCharge(false)
            }} className="btn-cta w-full">{charge ? <Loader2 className="h-5 w-5 animate-spin" /> : <Gift className="h-5 w-5" />} Publier gratuitement</button>
          </div>
        </div>
      </div></section>
    )
  }

  return (
    <section className="bg-slate-50 pb-16">
      <div className="bg-night pb-20 pt-6 text-white">
        <div className="container-x max-w-xl">
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Paiement</h1>
          <p className="text-slate-300">{objet === 'produit' ? `Annonce « ${produit.titre} » – en ligne 30 jours` : objet === 'metier' ? `Validation de ta fiche « ${artisan.metier} » – visible par les clients` : objet === 'abonnement' ? `Abonnement Premium artisan – ${DUREE_PREMIUM_JOURS} jours` : objet === 'formation' ? `Publication de la formation « ${formation.titre} » – en ligne jusqu'au ${new Date((formation.dateFin || formation.dateDebut) + 'T12:00:00').toLocaleDateString('fr-FR')}` : ent && ent.statut !== 'validee' ? `Enregistrement de « ${ent.nom} » + publication de l'offre « ${offre.titre} » (${DUREE_OFFRE_JOURS} jours)` : `Publication de l'offre « ${offre.titre} » – ${DUREE_OFFRE_JOURS} jours`}</p>
        </div>
      </div>
      <div className="container-x -mt-12 max-w-xl space-y-4">
        <div className="card flex items-center justify-between gap-4 p-5">
          <div>
            <p className="text-sm text-slate-600">Montant à payer</p>
            {tarif.reduction && <p className="text-sm font-semibold text-slate-400 line-through">{formatMontant(tarif.base, 'USD')}</p>}
            <p className="text-3xl font-extrabold">{prixTxt}</p>
            <p className="text-xs text-slate-600">Tarif : {formatMontant(montantPour(objet, 'USD', refId), 'USD')} · 1 $ = {formatMontant(taux, 'CDF')}</p>
            {tarif.reduction && <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-brand px-3 py-1 text-xs font-extrabold text-white">🎉 Réduction de 50 % obtenue</p>}
          </div>
          {objet === 'produit' ? <span className="chip bg-night text-white">Annonce 30 jours</span> : objet === 'metier' ? <span className="chip bg-amber-500 text-white">Métier</span> : objet === 'abonnement' ? <PremiumBadge /> : objet === 'formation' ? <span className="chip bg-violet-600 text-white">Formation</span> : <span className="chip bg-night text-white">Offre 30 jours</span>}
        </div>

        {moi.compteTest && (
          <p className="flex items-start gap-2 rounded-2xl bg-violet-50 p-4 text-sm text-violet-900 ring-1 ring-violet-200"><FlaskConical className="mt-0.5 h-5 w-5 shrink-0" /><span><b className="block">Compte TEST</b>Ce paiement est un paiement TEST : aucun argent réel n'est prélevé. Il apparaît avec la mention « TEST » dans tes reçus et chez l'administrateur.</span></p>
        )}
        {etape === 'choix' && (
          <form onSubmit={payer} className="card space-y-4 p-5">
            <fieldset>
              <legend className="label">Je paie en</legend>
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
                {['USD', 'CDF'].map((d) => (
                  <button type="button" key={d} onClick={() => setDevisePaie(d)} aria-pressed={devisePaie === d}
                    className={`rounded-lg py-2.5 text-sm font-extrabold ${devisePaie === d ? 'bg-night text-white shadow' : 'text-slate-600'}`}>
                    {d === 'USD' ? `Dollars · ${formatMontant(montantPour(objet, 'USD', refId), 'USD')}` : `Francs · ${formatMontant(montantPour(objet, 'CDF', refId), 'CDF')}`}
                  </button>
                ))}
              </div>
            </fieldset>
            {objet === 'abonnement' && (
              <ul className="space-y-1.5 rounded-xl bg-amber-50 p-4 text-sm text-amber-950">
                <li className="flex gap-2"><Crown className="h-4 w-4 shrink-0 text-amber-600" /> Badge doré « Premium » sur ton profil</li>
                <li className="flex gap-2"><Crown className="h-4 w-4 shrink-0 text-amber-600" /> Ton profil passe en haut de la liste</li>
                <li className="flex gap-2"><Crown className="h-4 w-4 shrink-0 text-amber-600" /> Sans Premium, ton profil reste en bas en « Gratuit »</li>
                {artisan.premium && <li className="font-semibold">Déjà Premium jusqu'au {dateCourte(artisan.premiumJusquau)} : ce paiement ajoute {DUREE_PREMIUM_JOURS} jours.</li>}
              </ul>
            )}
            <fieldset>
              <legend className="label">Choisis ton moyen de paiement</legend>
              <div className="grid grid-cols-2 gap-2">
                {MOYENS.map((m) => (
                  <label key={m.id} className={`flex cursor-pointer items-center gap-3 rounded-xl p-3 ring-2 transition ${methode === m.id ? 'bg-night/5 ring-night' : 'ring-slate-200'}`}>
                    <input type="radio" name="methode" value={m.id} checked={methode === m.id} onChange={() => setMethode(m.id)} className="sr-only" />
                    <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg text-white ${m.cls}`}><m.icon className="h-5 w-5" /></span>
                    <span className="text-sm font-bold leading-tight">{m.label}{m.sous && <span className="block text-[11px] font-semibold text-slate-500">{m.sous}</span>}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            {methode === 'mokeepay' ? (
              <div className="space-y-3">
                <p className="rounded-xl bg-night/5 p-3 text-sm text-night">Tu vas payer sur <b>MokeePay</b> (mokeepay.shop), notre moyen de paiement. Une fois le paiement fait, reviens sur cette page : la validation se fait toute seule.</p>
                <Field label="Ton numéro Mobile Money (facultatif)" hint="Pour préremplir ton numéro sur MokeePay."><input value={numero} onChange={(e) => setNumero(e.target.value)} type="tel" inputMode="tel" className="field" /></Field>
              </div>
            ) : methode !== 'especes' ? (
              <Field label={`Ton numéro ${moyen.label}`} hint="Tu vas recevoir une demande de confirmation sur ce numéro.">
                <input value={numero} onChange={(e) => setNumero(e.target.value)} type="tel" inputMode="tel" required className="field" />
              </Field>
            ) : (
              <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">Paie en espèces à notre bureau : <b>{SITE.adresse}</b> (lundi – samedi, 8 h – 18 h). Ton profil passe Premium dès que notre équipe enregistre le paiement.</p>
            )}
            <ErrorBox message={erreur} />
            <button disabled={charge} className="btn-cta w-full !py-4 text-base">{charge && <Loader2 className="h-5 w-5 animate-spin" />} {methode === 'especes' ? 'Je paierai en espèces' : methode === 'mokeepay' ? `Payer ${prixTxt} avec MokeePay` : `Payer ${prixTxt}`}</button>
            <p className="text-center text-xs text-slate-600">Paiement sécurisé. Tu reçois un reçu dans « Mes paiements ».</p>
          </form>
        )}

        {etape === 'mokeepay' && paiement && (
          <div className="card space-y-4 p-5 text-center">
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-night text-white"><Wallet className="h-8 w-8" /></span>
            {session ? (
              <>
                <p className="text-xl font-extrabold">Paie maintenant sur MokeePay</p>
                <p className="text-slate-600">Montant : <b>{formatMontant(devisePaie === 'CDF' ? paiement.montant : Math.round(paiement.montant * taux), 'CDF')}</b> · Référence <b className="font-mono">{paiement.reference}</b></p>
                <a href={session.checkout_url} target="_blank" rel="noopener noreferrer" className="btn-cta w-full !py-4 text-base"><ExternalLink className="h-5 w-5" /> Ouvrir MokeePay et payer</a>
                {session.test && <p className="rounded-xl bg-violet-50 p-2 text-xs font-semibold text-violet-900">MokeePay est en mode TEST : aucun argent réel n'est prélevé.</p>}
                <p className="flex items-center justify-center gap-2 text-sm text-slate-600"><Loader2 className="h-4 w-4 animate-spin" /> En attente de la confirmation de MokeePay…</p>
                <button disabled={verif} onClick={() => verifierMokeePay(false)} className="btn-ghost w-full">{verif ? <Loader2 className="h-5 w-5 animate-spin" /> : <RefreshCw className="h-5 w-5" />} J'ai payé, vérifier</button>
              </>
            ) : (
              <p className="text-slate-600">Le paiement MokeePay n'a pas pu démarrer.</p>
            )}
            <ErrorBox message={erreur} />
            {moi.compteTest && <button disabled={charge} onClick={payerEnTest} className="btn w-full bg-violet-600 text-white hover:bg-violet-700">{charge ? <Loader2 className="h-5 w-5 animate-spin" /> : <FlaskConical className="h-5 w-5" />} Valider en paiement TEST</button>}
            {!session && !moi.compteTest && <button onClick={() => { setEtape('choix'); setMethode('orange'); setErreur('') }} className="btn-ghost w-full">Choisir un autre moyen de paiement</button>}
          </div>
        )}

        {etape === 'validation' && (
          <div className="card space-y-4 p-5 text-center">
            <span className={`mx-auto grid h-16 w-16 place-items-center rounded-2xl text-white ${moyen.cls}`}><Smartphone className="h-8 w-8" /></span>
            <p className="text-xl font-extrabold">Valide le paiement sur ton téléphone</p>
            <p className="text-slate-600">Une demande de <b>{formatMontant(paiement.montant, paiement.devise)}</b> a été envoyée au <b>{afficherTel(numero)}</b>. Entre ton code secret {moyen.label} pour confirmer.</p>
            <p className="text-sm text-slate-600">Si rien n'arrive : envoie {formatMontant(paiement.montant, paiement.devise)} au <b>{moyen.num()}</b> ({PAIEMENT.nomBeneficiaire}) avec la référence <b className="font-mono">{paiement.reference}</b>.</p>
            {DEMO_MODE && <p className="rounded-xl bg-amber-50 p-2 text-xs text-amber-900">Version de démonstration : la connexion aux opérateurs n'est pas encore branchée, la confirmation est simulée.</p>}
            <button disabled={charge} onClick={jaiValide} className="btn-cta w-full !py-4">{charge && <Loader2 className="h-5 w-5 animate-spin" />} J'ai validé le paiement</button>
            {moi.compteTest && <button disabled={charge} onClick={payerEnTest} className="btn w-full bg-violet-600 text-white hover:bg-violet-700"><FlaskConical className="h-5 w-5" /> Valider en paiement TEST</button>}
          </div>
        )}

        {etape === 'fini' && pFinal && (
          <div className="card space-y-4 p-5">
            {pFinal.statut === 'confirme' ? (
              <SuccessBox title="Paiement confirmé !">
                <p>{objet === 'produit' ? 'Ton annonce est en ligne : les clients peuvent te contacter sur WhatsApp.' : objet === 'metier' ? 'Ta fiche est validée et visible : les clients peuvent te trouver dans ce métier.' : objet === 'abonnement' ? 'Ton profil est maintenant Premium et apparaît en haut de la liste.' : objet === 'formation' ? 'Ta formation est en ligne. Les inscriptions arrivent dans ton espace formateur.' : 'Ton offre est en ligne. Les candidatures arrivent dans ton tableau de bord.'}</p>
                <p className="mt-1 text-sm">Reçu n° <b>{pFinal.recu}</b>{pFinal.test && <span className="chip ml-2 bg-violet-600 text-white">PAIEMENT TEST</span>}</p>
              </SuccessBox>
            ) : (
              <div className="rounded-2xl bg-amber-50 p-5 text-center ring-1 ring-amber-200">
                <p className="text-lg font-extrabold text-amber-900">Paiement en attente de confirmation</p>
                <p className="mt-1 text-sm text-amber-900">Référence <b className="font-mono">{pFinal.reference}</b>. Dès que notre équipe confirme, tu reçois une notification et ton reçu.</p>
                <a href={waLink(SITE.whatsapp, `Bonjour MokeeWork, paiement ${pFinal.reference} de ${formatMontant(pFinal.montant, pFinal.devise)} (${METHODES[pFinal.methode]}).`)} target="_blank" rel="noopener noreferrer" className="btn-wa mt-3"><WhatsAppIcon /> Prévenir MokeeWork</a>
              </div>
            )}
            {objet === 'formation' && pFinal.statut === 'confirme' && formation && (
              <BlocPartage compact titre="Le lien de ta formation (il ne change jamais)" lien={lienFormation(formation)}
                message={`🎓 Formation : ${formation.titre} – ${formation.organisme}. Inscription gratuite sur MokeeWork :`} />
            )}
            <div className="grid grid-cols-2 gap-2">
              <Link to="/paiements" className="btn-ghost">Mes paiements</Link>
              <Link to={objet === 'produit' ? '/mes-produits' : objet === 'metier' ? '/mes-metiers' : ent ? `/mes-entreprises/${ent.id}` : objet === 'abonnement' ? `/artisan/${refId}` : objet === 'formation' ? `/formation/${refId}` : '/compte'} className="btn-cta">{objet === 'produit' ? 'Mes produits et services' : objet === 'metier' ? 'Mes métiers' : ent ? 'Mon entreprise' : objet === 'abonnement' ? 'Voir mon profil' : objet === 'formation' ? 'Voir ma formation' : 'Tableau de bord'}</Link>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

// ================= Mes paiements =================
export function MesPaiements() {
  const db = useDB()
  const moi = useMoi()
  const [recu, setRecu] = useState(null)
  const liste = db.paiements.filter((p) => p.userId === moi.id)
  const { fmt, enCDF, devise } = useMonnaie()
  const totalCDF = liste.filter((p) => p.statut === 'confirme').reduce((s, p) => s + enCDF(p.montant, p.devise || 'CDF'), 0)
  return (
    <section className="min-h-[60vh] bg-slate-50 pb-16">
      <div className="bg-night py-8 text-white"><div className="container-x max-w-2xl"><h1 className="text-3xl font-extrabold tracking-tight">Mes paiements</h1><p className="text-slate-300">Total payé : {fmt(totalCDF, 'CDF')}</p></div></div>
      <div className="container-x mt-6 max-w-2xl space-y-3">
        {moi.role === 'artisan' && <Link to="/paiement?objet=abonnement" className="btn-cta w-full"><Crown className="h-5 w-5" /> Payer mon abonnement Premium – {formatMontant(montantPour('abonnement', 'USD'), 'USD')} / mois</Link>}
        {!liste.length ? <Vide titre="Aucun paiement" texte="Tes paiements et reçus apparaîtront ici." /> : (
          <ul className="space-y-2">
            {liste.map((p) => (
              <li key={p.id} className="card flex items-center gap-3 p-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-night/5"><CheckCircle2 className={`h-5 w-5 ${p.statut === 'confirme' ? 'text-brand' : 'text-slate-300'}`} /></span>
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{p.objet === 'produit' ? 'Annonce produit / service' : p.objet === 'metier' ? 'Validation de métier' : p.objet === 'abonnement' ? 'Abonnement Premium' : p.objet === 'formation' ? 'Publication de formation' : 'Publication d’offre'} · {formatMontant(p.montant, p.devise || 'CDF')}</p>
                  <p className="text-xs text-slate-600">{dateHeure(p.at)} · {METHODES[p.methode]} · {p.reference}</p>
                  <div className="mt-1 flex flex-wrap gap-1"><Badge s={p.statut} map={STATUTS_PAIEMENT} />{p.test && <span className="chip bg-violet-600 text-white">TEST</span>}</div>
                </div>
                {p.recu && <button onClick={() => setRecu(p)} className="btn-ghost shrink-0 !px-3 !py-2 text-sm">Reçu</button>}
              </li>
            ))}
          </ul>
        )}
      </div>
      {recu && <Recu p={recu} moi={moi} onClose={() => setRecu(null)} />}
    </section>
  )
}

function Recu({ p, moi, onClose }) {
  const texte = `${p.test ? '[PAIEMENT TEST] ' : ''}Reçu MokeeWork ${p.recu}\n${p.objet === 'produit' ? 'Annonce produit / service' : p.objet === 'metier' ? 'Validation de métier' : p.objet === 'abonnement' ? 'Abonnement Premium artisan' : p.objet === 'formation' ? 'Publication de formation' : 'Publication offre d’emploi'}\nMontant : ${formatMontant(p.montant, p.devise || 'CDF')}\nPayé par : ${moi.nom} (${afficherTel(moi.telephone)})\nMoyen : ${METHODES[p.methode]}\nDate : ${dateHeure(p.confirmeLe)}\nRéférence : ${p.reference}`
  return (
    <Modal titre="Reçu de paiement" onClose={onClose}>
      <div id="recu" className="rounded-2xl border-2 border-dashed border-slate-200 p-5">
        <div className="flex items-center justify-between"><b className="text-xl">Mokee<span className="text-cta">Work</span></b><span className="flex gap-1">{p.test && <span className="chip bg-violet-600 text-white">TEST</span>}<span className="chip bg-brand-50 text-brand-600">Payé</span></span></div>
        {p.test && <p className="mt-2 rounded-lg bg-violet-50 p-2 text-xs font-semibold text-violet-900">Paiement TEST : aucun argent réel n'a été prélevé.</p>}
        <p className="mt-1 text-xs text-slate-600">MokeeWork SARL · {SITE.adresse} · {SITE.email}</p>
        <dl className="mt-4 grid grid-cols-[120px_1fr] gap-y-1.5 text-sm">
          <dt className="text-slate-600">Reçu n°</dt><dd className="font-mono font-bold">{p.recu}</dd>
          <dt className="text-slate-600">Date</dt><dd>{dateHeure(p.confirmeLe)}</dd>
          <dt className="text-slate-600">Client</dt><dd>{moi.entreprise || moi.nom}</dd>
          <dt className="text-slate-600">Téléphone</dt><dd>{afficherTel(moi.telephone)}</dd>
          <dt className="text-slate-600">Objet</dt><dd>{p.objet === 'metier' ? 'Validation de métier' : p.objet === 'abonnement' ? `Abonnement Premium (${DUREE_PREMIUM_JOURS} jours)` : p.objet === 'formation' ? 'Publication de formation' : `Offre d'emploi (${DUREE_OFFRE_JOURS} jours)`}</dd>
          <dt className="text-slate-600">Moyen</dt><dd>{METHODES[p.methode]}</dd>
          <dt className="text-slate-600">Référence</dt><dd className="font-mono">{p.reference}</dd>
        </dl>
        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3"><span className="font-bold">Total</span><span className="text-2xl font-extrabold">{formatMontant(p.montant, p.devise || 'CDF')}</span></div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button onClick={() => { try { window.print() } catch { toast('Impression indisponible ici', 'err') } }} className="btn-ghost"><Printer className="h-5 w-5" /> Imprimer</button>
        <a href={waLink('', texte)} target="_blank" rel="noopener noreferrer" className="btn-wa"><Share2 className="h-5 w-5" /> Partager</a>
      </div>
    </Modal>
  )
}
