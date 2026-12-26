// ============================================================
//  « Mes entreprises » (compte entreprise) et « Mes métiers » (artisan)
//   - la 1re entreprise : 10 $ (sa 1re offre) · les suivantes : -50 %
//   - le 1er métier : 5 $ · les suivants : -50 %
//   Une entreprise / un métier n'est validé qu'après paiement.
// ============================================================
import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { Plus, Building2, BadgeCheck, ChevronRight, Eye, Users, Briefcase, Hammer, Star, Camera, Loader2, Trash2, Sparkles, ClipboardList, ExternalLink } from 'lucide-react'
import NotFound from './NotFound'
import { Field, ErrorBox } from '../components/FormBits'
import { Avatar, Badge, Vide, toast } from '../components/ui'
import ActionsPublication from '../components/ActionsPublication'
import PartagerPublication from '../components/PartagerPublication'
import { EditeurPhotosEntreprise, EditeurRealisations, ImageStockee } from '../components/Realisations'
import { BlocPartage } from '../components/Partage'
import { useDB, useMoi } from '../services/db'
import { entreprisesDe, metiersDe, entreprisePublique, STATUTS_VALIDATION, STATUTS_CANDIDATURE, idPartageArtisan, MESSAGES_PARTAGE } from '../services/selectors'
import { creerEntreprise, supprimerEntrepriseEnAttente, ajouterMetier, supprimerMetierEnAttente, tarifPour, afficherTel } from '../services/api'
import { TYPES_PHOTOS_ENTREPRISE } from '../data/entreprises'
import { METIERS, QUARTIERS } from '../data/referentiels'
import { SECTEURS, TAILLES } from './CompteExtras'
import { compresserImage } from '../lib/image'
import { formatMontant, useMonnaie } from '../lib/monnaie'
import { TARIFS, SITE } from '../config'

const prixReduit = (base) => Math.round(base * (1 - TARIFS.reductionAjout) * 100) / 100

function EnTete({ titre, sousTitre, lienPlus, labelPlus }) {
  return (
    <div className="bg-night pb-16 pt-6 text-white">
      <div className="container-x flex max-w-3xl items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-3xl font-extrabold tracking-tight">{titre}</h1>
          <p className="mt-1 text-slate-300">{sousTitre}</p>
        </div>
        {lienPlus && <Link to={lienPlus} aria-label={labelPlus} title={labelPlus} className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-cta text-white shadow-lg ring-4 ring-white/10 hover:bg-cta-700"><Plus className="h-7 w-7" /></Link>}
      </div>
    </div>
  )
}

function BandeauReduction({ base, actif }) {
  if (!actif) return <p className="rounded-xl bg-sky-50 p-3 text-sm text-sky-900">Prix : <b>{formatMontant(base, 'USD')}</b>, payé par Mobile Money. La validation se fait juste après le paiement.</p>
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-brand p-4 text-white shadow">
      <Sparkles className="h-7 w-7 shrink-0" />
      <div><p className="text-lg font-extrabold">🎉 Réduction de 50 % obtenue</p><p className="text-sm">Prix : <s className="opacity-75">{formatMontant(base, 'USD')}</s> <b className="text-base">{formatMontant(prixReduit(base), 'USD')}</b></p></div>
    </div>
  )
}

const Logo = ({ x, taille = 'h-14 w-14' }) => x.logo
  ? <img src={x.logo} alt={`Logo de ${x.nom}`} className={`${taille} shrink-0 rounded-xl bg-white object-cover ring-1 ring-slate-200`} />
  : <span className={`${taille} grid shrink-0 place-items-center rounded-xl bg-night text-white`}><Building2 className="h-6 w-6" /></span>

// ==================== MES ENTREPRISES ====================
export function MesEntreprises() {
  const db = useDB()
  const moi = useMoi()
  const nav = useNavigate()
  if (moi.role !== 'entreprise') return <Navigate to="/compte" replace />
  const liste = entreprisesDe(db, moi.id)
  const validees = liste.filter((x) => x.statut === 'validee')
  const attente = liste.filter((x) => x.statut !== 'validee')
  const nCand = (x) => db.candidatures.filter((c) => x.offres.some((e) => String(e.id) === String(c.emploiId))).length
  async function supprimer(id) { try { await supprimerEntrepriseEnAttente(id); toast('Entreprise retirée') } catch (e) { toast(e.message, 'err') } }
  return (
    <section className="min-h-[80vh] bg-slate-50 pb-16">
      <EnTete titre="Mes entreprises" sousTitre={`${validees.length} entreprise${validees.length > 1 ? 's' : ''} validée${validees.length > 1 ? 's' : ''}. Appuie sur + pour en ajouter une.`} lienPlus="/mes-entreprises/nouvelle" labelPlus="Ajouter une entreprise" />
      <div className="container-x -mt-10 max-w-3xl space-y-4">
        {!validees.length && !attente.length && <Vide titre="Aucune entreprise" texte="Ajoute ton entreprise et publie sa première offre pour la valider." action={{ to: '/mes-entreprises/nouvelle', label: 'Ajouter une entreprise' }} />}
        {validees.length > 0 && (
          <ul className="space-y-3">
            {validees.map((x) => {
              const enLigne = x.offres.filter((e) => e.statut === 'publiee').length
              return (
                <li key={x.id}>
                  <Link to={`/mes-entreprises/${x.id}`} className="card flex items-center gap-3 p-4 transition hover:ring-2 hover:ring-cta/30">
                    <Logo x={x} />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1 truncate text-lg font-extrabold text-night">{x.nom}{x.verifiee && <BadgeCheck className="h-5 w-5 shrink-0 text-brand" aria-label="Entreprise vérifiée" />}</p>
                      <p className="text-sm text-slate-600">{[x.secteur, x.quartier].filter(Boolean).join(' · ')}{x.principale && ' · principale'}</p>
                      <p className="mt-1 flex flex-wrap gap-x-3 text-xs font-semibold text-slate-700"><span>{enLigne} offre{enLigne > 1 ? 's' : ''} en ligne</span><span>{nCand(x)} candidature{nCand(x) > 1 ? 's' : ''}</span></p>
                    </div>
                    <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" />
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
        {attente.length > 0 && (
          <div className="card space-y-3 p-5">
            <h2 className="font-extrabold">En attente de paiement</h2>
            <p className="text-sm text-slate-600">Une entreprise est enregistrée et validée seulement quand sa première offre est payée et publiée.</p>
            {attente.map((x) => {
              const offre = x.offres.find((e) => e.statut === 'attente_paiement')
              const t = offre ? tarifPour('offre', offre.id) : { usd: TARIFS.offreEmploi, base: TARIFS.offreEmploi, reduction: false }
              return (
                <div key={x.id} className="rounded-xl bg-amber-50 p-3 ring-1 ring-amber-200">
                  <div className="flex items-center gap-3"><Logo x={x} taille="h-11 w-11" /><div className="min-w-0 flex-1"><p className="truncate font-bold">{x.nom}</p><Badge s="attente_paiement" map={STATUTS_VALIDATION} /></div></div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {offre
                      ? <button onClick={() => nav(`/paiement?objet=offre&ref=${offre.id}`)} className="btn-cta !px-3 !py-2 text-sm">Payer {formatMontant(t.usd, 'USD')}{t.reduction && ' (−50 %)'}</button>
                      : <Link to={`/publier?onglet=entreprise&entreprise=${x.id}`} className="btn-cta !px-3 !py-2 text-sm"><Briefcase className="h-4 w-4" /> Publier sa 1re offre</Link>}
                    {!x.principale && <button onClick={() => supprimer(x.id)} className="btn-ghost !px-3 !py-2 text-sm text-rouge"><Trash2 className="h-4 w-4" /> Retirer</button>}
                  </div>
                </div>
              )
            })}
          </div>
        )}
        <Link to="/mes-entreprises/nouvelle" className="card flex items-center gap-3 border-2 border-dashed border-slate-300 bg-white/60 p-4 text-night hover:border-cta">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-cta text-white"><Plus className="h-6 w-6" /></span>
          <span className="flex-1"><b className="block">Ajouter une autre entreprise</b><span className="text-sm text-slate-600">{validees.length ? `Réduction de 50 % : ${formatMontant(prixReduit(TARIFS.offreEmploi), 'USD')} au lieu de ${formatMontant(TARIFS.offreEmploi, 'USD')}` : `${formatMontant(TARIFS.offreEmploi, 'USD')} avec sa première offre`}</span></span>
        </Link>
      </div>
    </section>
  )
}

// Suivi d'une entreprise : ses offres et l'évolution des candidatures
const ETAPES = [['en_attente', 'Reçues'], ['acceptee', 'Retenues'], ['entretien', 'Entretien'], ['engage', 'Engagées'], ['refusee', 'Refusées']]
export function SuiviEntreprise() {
  const { id } = useParams()
  const db = useDB()
  const moi = useMoi()
  const x = entreprisesDe(db, moi.id).find((y) => y.id === id)
  if (!x) return <NotFound />
  const pub = entreprisePublique(db, x.id)
  const vues = (e) => db.stats?.vuesOffre?.[e.id]?.total || 0
  const cands = (e) => db.candidatures.filter((c) => String(c.emploiId) === String(e.id))
  const toutes = x.offres.flatMap(cands)
  return (
    <section className="min-h-[80vh] bg-slate-50 pb-16">
      <div className="bg-night pb-16 pt-6 text-white">
        <div className="container-x flex max-w-3xl items-center gap-4">
          <Logo x={x} taille="h-16 w-16" />
          <div className="min-w-0">
            <h1 className="flex items-center gap-1 truncate text-2xl font-extrabold">{x.nom}{x.verifiee && <BadgeCheck className="h-6 w-6 shrink-0 text-brand" />}</h1>
            <p className="text-sm text-slate-300">{[x.secteur, x.quartier].filter(Boolean).join(' · ')}</p>
            <div className="mt-1"><Badge s={x.statut} map={STATUTS_VALIDATION} /></div>
          </div>
        </div>
      </div>
      <div className="container-x -mt-10 max-w-3xl space-y-4">
        <div className="grid grid-cols-3 gap-3">
          {[[Briefcase, 'Offres en ligne', x.offres.filter((e) => e.statut === 'publiee').length], [Users, 'Candidatures', toutes.length], [Eye, 'Vues', x.offres.reduce((s, e) => s + vues(e), 0)]].map(([Icon, l, v]) => (
            <div key={l} className="card p-4"><Icon className="h-5 w-5 text-cta" /><p className="mt-2 text-2xl font-extrabold leading-none">{v}</p><p className="mt-1 text-xs font-semibold text-slate-600">{l}</p></div>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Link to={`/publier?onglet=entreprise&entreprise=${x.id}`} className="btn-cta"><Plus className="h-5 w-5" /> Nouvelle offre</Link>
          {x.statut === 'validee' && <Link to={`/entreprise/${x.id}`} className="btn-ghost"><ExternalLink className="h-4 w-4" /> Page publique</Link>}
        </div>
        {x.statut === 'validee' && pub && <BlocPartage compact titre="Lien de la page de l'entreprise" lien={`https://${SITE.domaine}/entreprise/${x.id}`} message={`Découvrez ${x.nom} et ses offres d'emploi sur MokeeWork :`} />}

        <h2 className="pt-2 text-lg font-extrabold">Évolution des offres</h2>
        {!x.offres.length ? <Vide titre="Aucune offre" texte="Publie une offre pour cette entreprise." /> : (
          <ul className="space-y-3">
            {x.offres.map((e) => {
              const c = cands(e)
              const max = Math.max(1, c.length)
              return (
                <li key={e.id} className="card p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0"><p className="font-extrabold text-night">{e.titre}</p><p className="text-xs text-slate-600">{e.quartier} · {e.type} · {vues(e)} vue{vues(e) > 1 ? 's' : ''}{e.expireLe && e.statut === 'publiee' ? ` · jusqu'au ${new Date(e.expireLe).toLocaleDateString('fr-FR')}` : ''}</p></div>
                    <span className={`chip shrink-0 ${e.statut === 'publiee' ? 'bg-brand-50 text-brand-600' : e.statut === 'attente_paiement' ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-600'}`}>{e.statut === 'publiee' ? 'En ligne' : e.statut === 'attente_paiement' ? 'À payer' : e.statut === 'pause' ? 'En pause' : e.statut === 'cloturee' ? 'Clôturée' : e.statut === 'retiree' ? 'Retirée' : 'Expirée'}</span>
                  </div>
                  <ul className="mt-3 space-y-1.5">
                    {ETAPES.map(([k, l]) => {
                      const n = c.filter((y) => y.statut === k).length
                      return (
                        <li key={k} className="grid grid-cols-[80px_1fr_28px] items-center gap-2 text-xs">
                          <span className="font-semibold text-slate-600">{l}</span>
                          <span className="h-2.5 overflow-hidden rounded-full bg-slate-100"><span className={`block h-full rounded-full ${k === 'refusee' ? 'bg-slate-400' : k === 'engage' ? 'bg-brand' : 'bg-cta'}`} style={{ width: `${(n / max) * 100}%` }} /></span>
                          <b className="text-right">{n}</b>
                        </li>
                      )
                    })}
                  </ul>
                  {c.length > 0 && (
                    <details className="mt-3">
                      <summary className="cursor-pointer text-sm font-bold text-cta">Voir les {c.length} candidat{c.length > 1 ? 's' : ''}</summary>
                      <ul className="mt-2 divide-y divide-slate-100">
                        {c.map((y) => (
                          <li key={y.id}><Link to={`/candidature/${y.id}`} className="flex items-center justify-between gap-2 py-2 text-sm"><span className="min-w-0 truncate font-semibold">{y.nom}</span><Badge s={y.statut} map={STATUTS_CANDIDATURE} /></Link></li>
                        ))}
                      </ul>
                    </details>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {e.statut === 'attente_paiement' && <Link to={`/paiement?objet=offre&ref=${e.id}`} className="btn-cta !px-3 !py-2 text-sm">Payer {formatMontant(tarifPour('offre', e.id).usd, 'USD')}</Link>}
                    {e.statut === 'publiee' && <Link to={`/offre/${e.id}`} className="btn-ghost !px-3 !py-1.5 text-xs"><Eye className="h-3.5 w-3.5" /> Voir l'offre</Link>}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
        <Link to="/mes-entreprises" className="block py-2 text-center text-sm font-semibold text-slate-600">← Toutes mes entreprises</Link>
      </div>
    </section>
  )
}

// Ajouter une entreprise
export function NouvelleEntreprise() {
  const db = useDB()
  const moi = useMoi()
  const nav = useNavigate()
  const [logo, setLogo] = useState(null)
  const [photos, setPhotos] = useState({})
  const [erreur, setErreur] = useState('')
  const [envoi, setEnvoi] = useState(false)
  if (moi.role !== 'entreprise') return <Navigate to="/compte" replace />
  const reduction = entreprisesDe(db, moi.id).some((x) => x.statut === 'validee')
  async function lireLogo(e) { try { setLogo(await compresserImage(e.target.files?.[0], 500)) } catch (x) { setErreur(x.message) } }
  async function envoyer(ev) {
    ev.preventDefault()
    setErreur(''); setEnvoi(true)
    try {
      const x = await creerEntreprise({ ...Object.fromEntries(new FormData(ev.currentTarget)), logo, photos })
      toast('Entreprise enregistrée. Publie maintenant sa première offre pour la valider.')
      nav(`/publier?onglet=entreprise&entreprise=${x.id}`)
    } catch (x) { setErreur(x.message); window.scrollTo({ top: 0, behavior: 'smooth' }) }
    setEnvoi(false)
  }
  return (
    <section className="min-h-[80vh] bg-slate-50 pb-16">
      <EnTete titre="Nouvelle entreprise" sousTitre="Étape 1 : l'entreprise · Étape 2 : sa première offre et le paiement" />
      <form onSubmit={envoyer} className="container-x -mt-10 max-w-2xl space-y-4">
        <BandeauReduction base={TARIFS.offreEmploi} actif={reduction} />
        <ErrorBox message={erreur} />
        <div className="card space-y-4 p-5">
          <label className="flex cursor-pointer items-center gap-4">
            {logo ? <img src={logo} alt="Logo" className="h-16 w-16 rounded-xl object-cover ring-1 ring-slate-200" /> : <span className="grid h-16 w-16 place-items-center rounded-xl bg-slate-100 text-slate-400"><Building2 className="h-7 w-7" /></span>}
            <span className="btn-ghost !py-2 text-sm"><Camera className="h-4 w-4" /> {logo ? 'Changer le logo' : 'Ajouter le logo'}</span>
            <input type="file" accept="image/*" className="sr-only" onChange={lireLogo} />
          </label>
          <p className="-mt-2 text-xs font-semibold text-slate-600">Le logo est obligatoire.</p>
          <Field label="Nom de l'entreprise"><input name="nom" required minLength={2} className="field" placeholder="Ex : Boulangerie La Victoire" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Secteur"><select name="secteur" required defaultValue="" className="field"><option value="" disabled>Choisis</option>{SECTEURS.map((s) => <option key={s}>{s}</option>)}</select></Field>
            <Field label="Taille"><select name="taille" defaultValue="" className="field"><option value="">—</option>{TAILLES.map((s) => <option key={s}>{s}</option>)}</select></Field>
          </div>
          <Field label="Présentation"><textarea name="description" required minLength={20} rows={3} className="field resize-none" placeholder="Ce que fait l'entreprise, depuis quand, combien d'employés…" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Commune"><select name="quartier" required defaultValue={moi.quartier || ''} className="field"><option value="" disabled>Choisis</option>{QUARTIERS.map((q) => <option key={q}>{q}</option>)}</select></Field>
            <Field label="WhatsApp"><input name="telephone" type="tel" defaultValue={afficherTel(moi.telephone)} className="field" /></Field>
          </div>
          <Field label="Adresse complète"><input name="adresse" required className="field" placeholder="Ex : Avenue Kasa-Vubu n° 12" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="E-mail (facultatif)"><input name="email" type="email" className="field" /></Field>
            <Field label="RCCM (facultatif)"><input name="rccm" className="field" placeholder="CD/KNG/RCCM/…" /></Field>
          </div>
          <Field label="Site internet (facultatif)"><input name="site" className="field" placeholder="www.…" /></Field>
        </div>
        <div className="card space-y-3 p-5">
          <h2 className="text-lg font-extrabold">Photos de l'entreprise</h2>
          <EditeurPhotosEntreprise valeur={photos} onChange={setPhotos} types={TYPES_PHOTOS_ENTREPRISE} />
        </div>
        <button disabled={envoi} className="btn-cta w-full !py-4 text-base">{envoi && <Loader2 className="h-5 w-5 animate-spin" />} Continuer : publier sa première offre</button>
      </form>
    </section>
  )
}

// ==================== MES MÉTIERS ====================
export function MesMetiers() {
  const db = useDB()
  const moi = useMoi()
  if (moi.role !== 'artisan') return <Navigate to="/compte" replace />
  const liste = metiersDe(db, moi.id)
  const valides = liste.filter((a) => a.statut !== 'attente_paiement')
  const attente = liste.filter((a) => a.statut === 'attente_paiement')
  const demandes = (a) => db.demandes.filter((d) => String(d.artisanId) === String(a.id)).length
  async function supprimer(id) { try { await supprimerMetierEnAttente(id); toast('Métier retiré') } catch (e) { toast(e.message, 'err') } }
  return (
    <section className="min-h-[80vh] bg-slate-50 pb-16">
      <EnTete titre="Mes métiers" sousTitre={`${valides.length} métier${valides.length > 1 ? 's' : ''} validé${valides.length > 1 ? 's' : ''}. Appuie sur + pour ajouter un métier.`} lienPlus="/mes-metiers/nouveau" labelPlus="Ajouter un métier" />
      <div className="container-x -mt-10 max-w-3xl space-y-4">
        {valides.length > 0 && (
          <ul className="space-y-3">
            {valides.map((a) => (
              <li key={a.id}>
                <Link to={`/artisan/${a.id}`} className="card flex items-center gap-3 p-4 transition hover:ring-2 hover:ring-cta/30">
                  {a.realisations?.[0] ? <ImageStockee cle={a.realisations[0].cle} unsplash={a.realisations[0].unsplash} alt={a.metier} w={200} className="h-14 w-14 shrink-0 rounded-xl" /> : <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-amber-500 text-white"><Hammer className="h-6 w-6" /></span>}
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1 text-lg font-extrabold text-night">{a.metier}{a.verifie && <BadgeCheck className="h-5 w-5 text-brand" aria-label="Vérifié" />}</p>
                    <p className="flex flex-wrap items-center gap-x-3 text-xs font-semibold text-slate-700"><span className="inline-flex items-center gap-0.5"><Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" /> {a.note || '–'} ({a.avis})</span><span>{demandes(a)} demande{demandes(a) > 1 ? 's' : ''}</span><span>{a.realisations?.length || 0} réalisations</span></p>
                  </div>
                  <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" />
                </Link>
                <div className="mt-1 flex flex-wrap items-center gap-2 px-1">
                  {a.statut === 'cassee' && <span className="chip bg-slate-200 text-slate-700">Cassée – visible seulement par toi</span>}
                  {(a.statut === 'validee' || idPartageArtisan(db, a) !== a.id) && <PartagerPublication type="artisan" id={idPartageArtisan(db, a)} message={MESSAGES_PARTAGE.artisan} />}
                  <ActionsPublication type="metier" item={a} />
                </div>
              </li>
            ))}
          </ul>
        )}
        {attente.length > 0 && (
          <div className="card space-y-3 p-5">
            <h2 className="font-extrabold">En attente de paiement</h2>
            <p className="text-sm text-slate-600">Un métier est visible par les clients seulement après le paiement.</p>
            {attente.map((a) => {
              const t = tarifPour('metier', a.id)
              return (
                <div key={a.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-amber-50 p-3 ring-1 ring-amber-200">
                  <div className="min-w-0 flex-1"><p className="font-bold">{a.metier}</p><Badge s="attente_paiement" map={STATUTS_VALIDATION} /></div>
                  <Link to={`/paiement?objet=metier&ref=${a.id}`} className="btn-cta !px-3 !py-2 text-sm">Payer {formatMontant(t.usd, 'USD')}{t.reduction && ' (−50 %)'}</Link>
                  {a.principalId && <button onClick={() => supprimer(a.id)} className="btn-ghost !px-3 !py-2 text-sm text-rouge" aria-label="Retirer ce métier"><Trash2 className="h-4 w-4" /></button>}
                </div>
              )
            })}
          </div>
        )}
        <Link to="/mes-metiers/nouveau" className="card flex items-center gap-3 border-2 border-dashed border-slate-300 bg-white/60 p-4 text-night hover:border-cta">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-cta text-white"><Plus className="h-6 w-6" /></span>
          <span className="flex-1"><b className="block">Ajouter un autre métier</b><span className="text-sm text-slate-600">{valides.length ? `Réduction de 50 % : ${formatMontant(prixReduit(TARIFS.metier), 'USD')} au lieu de ${formatMontant(TARIFS.metier, 'USD')}` : `${formatMontant(TARIFS.metier, 'USD')}`}</span></span>
        </Link>
      </div>
    </section>
  )
}

export function NouveauMetier() {
  const db = useDB()
  const moi = useMoi()
  const nav = useNavigate()
  const [metier, setMetier] = useState('')
  const [realisations, setRealisations] = useState([])
  const [erreur, setErreur] = useState('')
  const [envoi, setEnvoi] = useState(false)
  if (moi.role !== 'artisan') return <Navigate to="/compte" replace />
  const mes = metiersDe(db, moi.id)
  const reduction = mes.some((a) => !a.enAttente)
  async function envoyer(ev) {
    ev.preventDefault()
    setErreur(''); setEnvoi(true)
    try {
      const a = await ajouterMetier({ ...Object.fromEntries(new FormData(ev.currentTarget)), metier, realisations })
      toast('Métier enregistré. Dernière étape : le paiement.')
      nav(`/paiement?objet=metier&ref=${a.id}`)
    } catch (x) { setErreur(x.message); window.scrollTo({ top: 0, behavior: 'smooth' }) }
    setEnvoi(false)
  }
  return (
    <section className="min-h-[80vh] bg-slate-50 pb-16">
      <EnTete titre="Nouveau métier" sousTitre="Ton nom, ton WhatsApp et ton badge restent les mêmes. Ce métier aura sa propre fiche." />
      <form onSubmit={envoyer} className="container-x -mt-10 max-w-2xl space-y-4">
        <BandeauReduction base={TARIFS.metier} actif={reduction} />
        <ErrorBox message={erreur} />
        <div className="card space-y-4 p-5">
          <Field label="Métier"><select value={metier} onChange={(e) => setMetier(e.target.value)} required className="field"><option value="" disabled>Choisis</option>{METIERS.filter((m) => !mes.some((a) => a.metier === m)).map((m) => <option key={m}>{m}</option>)}</select></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Années d'expérience"><input name="experience" type="number" min={0} max={60} className="field" placeholder="3" /></Field>
            <Field label="Prix d'une intervention">
              <span className="grid grid-cols-[1fr_76px] gap-1.5"><input name="prix" type="number" min={1} step="any" required className="field" placeholder="20000" /><select name="devise" defaultValue="CDF" className="field !px-2" aria-label="Devise"><option value="CDF">CDF</option><option value="USD">USD</option></select></span>
            </Field>
          </div>
          <Field label="Ce que tu fais dans ce métier"><textarea name="description" required minLength={20} rows={3} className="field resize-none" placeholder="Ex : Pose de carrelage sol et mur, salles de bain, terrasses. Travail propre et rapide." /></Field>
        </div>
        <div className="card space-y-3 p-5">
          <h2 className="text-lg font-extrabold">Réalisations dans ce métier</h2>
          <EditeurRealisations valeur={realisations} onChange={setRealisations} metier={metier} />
        </div>
        <button disabled={envoi} className="btn-cta w-full !py-4 text-base">{envoi && <Loader2 className="h-5 w-5 animate-spin" />} Continuer vers le paiement</button>
      </form>
    </section>
  )
}

// Petit bandeau dans le tableau de bord artisan quand la fiche principale n'est pas encore payée
export function BandeauMetierAPayer() {
  const db = useDB()
  const moi = useMoi()
  const a = metiersDe(db, moi.id).find((x) => x.enAttente && !x.principalId)
  const { double } = useMonnaie()
  if (!a) return null
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-amber-50 p-4 text-amber-900 ring-1 ring-amber-200">
      <ClipboardList className="h-6 w-6 shrink-0" />
      <p className="min-w-0 flex-1 text-sm"><b className="block">Ta fiche « {a.metier} » n'est pas encore visible.</b>Paie {double(TARIFS.metier, 'USD')} pour la valider : les clients pourront te trouver et te contacter.</p>
      <Link to={`/paiement?objet=metier&ref=${a.id}`} className="btn-cta !px-4 !py-2 text-sm">Valider ma fiche</Link>
    </div>
  )
}
