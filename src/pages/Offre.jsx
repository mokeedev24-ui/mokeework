// Page complète d'une offre d'emploi + page publique d'une entreprise
import { useEffect, useState } from 'react'
import { useParams, Link, useSearchParams } from 'react-router-dom'
import { MapPin, Clock, GraduationCap, BadgeCheck, Building2, Users, Globe, Briefcase, CheckCircle2, Share2, ShieldCheck, X } from 'lucide-react'
import NotFound from './NotFound'
import ApplyModal from '../components/ApplyModal'
import SignalerBloquer from '../components/SignalerBloquer'
import { SectionProduitsEntreprise } from './Produits'
import { lienPartage } from './LienPartage'
import { Reactions } from '../components/Reactions'
import JobCard, { CompanyLogo } from '../components/JobCard'
import FavButton from '../components/FavButton'
import { ImageStockee } from '../components/Realisations'
import { useDB, useMoi } from '../services/db'
import { trouverEmploi, entreprisePublique, entrepriseDeLOffre, dejaPostule, estMasque, MESSAGES_PARTAGE } from '../services/selectors'
import { compter } from '../services/api'
import { useMonnaie } from '../lib/monnaie'
import { ilYA, waLink } from '../lib/utils'
import { TYPES_PHOTOS_ENTREPRISE } from '../data/entreprises'
import { SITE } from '../config'

// Galerie des 4 photos de l'entreprise (façade, avenue, intérieur, équipe)
export function GaleriePhotosEntreprise({ ent }) {
  const [zoom, setZoom] = useState(null)
  const photos = TYPES_PHOTOS_ENTREPRISE.filter((t) => ent.photos[t.cle]).map((t) => ({ type: t.cle, label: t.label, src: ent.photos[t.cle] }))
  if (!photos.length) return null
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        {photos.map((p, i) => (
          <button key={p.type} onClick={() => setZoom(i)} className="overflow-hidden rounded-xl bg-slate-100 text-left" aria-label={`Agrandir : ${p.label}`}>
            <ImageStockee cle={p.src.cle} unsplash={p.src.unsplash} url={p.src.url} alt={p.label} w={600} className="aspect-[4/3] w-full" fallbackText={ent.nom} />
            <span className="block px-2 py-1.5 text-xs font-bold text-slate-700">{p.label}</span>
          </button>
        ))}
      </div>
      {zoom != null && (
        <div className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-black/90 p-4" onClick={() => setZoom(null)} role="dialog" aria-modal="true">
          <button className="absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white" aria-label="Fermer"><X /></button>
          <div className="w-full max-w-3xl overflow-hidden rounded-2xl" onClick={(e) => e.stopPropagation()}>
            <ImageStockee cle={photos[zoom].src.cle} unsplash={photos[zoom].src.unsplash} url={photos[zoom].src.url} alt={photos[zoom].label} w={1400} className="max-h-[75vh] w-full !object-contain" />
            <p className="bg-black/60 px-4 py-3 text-center text-sm font-semibold text-white">{photos[zoom].label} · {ent.nom}</p>
          </div>
        </div>
      )}
    </>
  )
}

export function Offre() {
  const { id } = useParams()
  const db = useDB()
  const moi = useMoi()
  const { fmt } = useMonnaie()
  const [postuler, setPostuler] = useState(false)
  const [paramsOffre, setParamsOffre] = useSearchParams()
  const e = trouverEmploi(db, id)
  useEffect(() => {
    if (paramsOffre.get('postuler')) {
      if (moi && e && !dejaPostule(db, e.id, moi.id)) setPostuler(true)
      const p = new URLSearchParams(paramsOffre); p.delete('postuler'); setParamsOffre(p, { replace: true })
    }
  }, [moi?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (e) compter('vuesOffre', e.id) }, [e?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!e || !['publiee'].includes(e.statut) || estMasque('offre', e.id)) return <NotFound />
  const ent = e.entrepriseReelle ? entrepriseDeLOffre(db, e) : entreprisePublique(db, e.entrepriseUserId)
  if (ent?.banni) return <NotFound />
  const postule = dejaPostule(db, e.id, moi?.id)
  const facade = ent?.photos?.facade

  return (
    <section className="bg-slate-50 pb-28">
      <div className="relative">
        {facade ? <ImageStockee cle={facade.cle} unsplash={facade.unsplash} url={facade.url} alt={`Façade de ${e.entreprise}`} w={1400} className="aspect-[16/8] max-h-[340px] w-full" fallbackText={e.entreprise} />
          : <div className="aspect-[16/8] max-h-[340px] w-full" style={{ background: e.couleur }} />}
        <div className="absolute inset-0 bg-gradient-to-t from-night/80 via-night/10 to-transparent" />
        <div className="container-x absolute inset-x-0 bottom-0 flex items-end gap-3 pb-4 text-white">
          <span className="rounded-2xl bg-white p-1 shadow-lg"><CompanyLogo e={e} logo={ent?.logo} size="h-16 w-16 text-xl" /></span>
          <div className="min-w-0 pb-1">
            <p className="flex items-center gap-1 text-sm font-semibold text-white/90">{e.entreprise}{ent?.verifiee && <BadgeCheck className="h-4 w-4 text-brand" aria-label="Entreprise vérifiée" />}</p>
            <h1 className="text-2xl font-extrabold leading-tight sm:text-3xl">{e.titre}</h1>
          </div>
        </div>
      </div>

      <div className="container-x mt-4 max-w-3xl space-y-4">
        <div className="card p-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="chip bg-night text-white">{e.type}</span>
            <span className="chip bg-slate-100 text-slate-700">{e.domaine}</span>
            <span className="chip bg-slate-100 text-slate-700"><GraduationCap className="h-3.5 w-3.5" /> {e.experience ? `${e.experience} an${e.experience > 1 ? 's' : ''} d'expérience` : 'Débutant accepté'}</span>
            <FavButton emploiId={e.id} className="ml-auto !h-9 !w-9 ring-1 ring-slate-200 !shadow-none" />
          </div>
          <p className="mt-3 text-3xl font-extrabold">{fmt(e.salaire, e.devise)} <span className="text-base font-semibold text-slate-600">/ {e.periode}</span></p>
          <ul className="mt-2 space-y-1 text-[15px] text-slate-700">
            <li className="flex items-center gap-2"><MapPin className="h-4 w-4 text-brand" /> {e.lieu || e.quartier}</li>
            <li className="flex items-center gap-2"><Clock className="h-4 w-4 text-brand" /> Publiée {ilYA(e.joursDepuis).toLowerCase()}</li>
          </ul>
        </div>

        <div className="card p-5">
          <h2 className="text-lg font-extrabold">Le poste</h2>
          <p className="mt-2 whitespace-pre-wrap text-[16px] leading-relaxed text-slate-700">{e.description}</p>
          {e.competences?.length > 0 && (
            <>
              <h3 className="mt-4 font-extrabold">Compétences demandées</h3>
              <ul className="mt-2 flex flex-wrap gap-2">{e.competences.map((c) => <li key={c} className="chip bg-night/5 !py-1.5 text-night"><CheckCircle2 className="h-3.5 w-3.5 text-brand" /> {c}</li>)}</ul>
            </>
          )}
        </div>

        {ent && (
          <div className="card space-y-3 p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-extrabold">L'entreprise</h2>
              <Link to={`/entreprise/${ent.id}`} className="text-sm font-bold text-cta">Voir la page</Link>
            </div>
            <GaleriePhotosEntreprise ent={ent} />
            {ent.description && <p className="text-slate-700">{ent.description}</p>}
          </div>
        )}

        <p className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" /> Un vrai employeur ne demande jamais d'argent pour un emploi. <Link to="/securite" className="font-bold underline">Nos conseils</Link></p>
        <Reactions type="offre" pubId={e.id} auteurId={e.entrepriseUserId} message={moi?.id === e.entrepriseUserId ? `${MESSAGES_PARTAGE.entreprise} – nous recrutons : ${e.titre}` : `Découvre cette offre d’emploi sur MokeeWork : ${e.titre} chez ${e.entreprise}`} />
        <SignalerBloquer cible="offre" cibleId={e.id} nom={`l’offre « ${e.titre} »`} />
      </div>

      {/* Barre d'action fixe */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 p-3 backdrop-blur" style={{ paddingBottom: 'max(.75rem, env(safe-area-inset-bottom))' }}>
        <div className="container-x grid max-w-3xl grid-cols-[auto_1fr] gap-2 !px-0">
          <a href={waLink('', `Offre d'emploi sur MokeeWork : ${e.titre} chez ${e.entreprise} – ${lienPartage('offre', e.id)}`)} target="_blank" rel="noopener noreferrer" className="btn-ghost !px-4" aria-label="Partager l'offre"><Share2 className="h-5 w-5" /></a>
          {postule ? <span className="btn bg-brand-50 text-brand-600"><CheckCircle2 className="h-5 w-5" /> Déjà postulé</span>
            : <button onClick={() => setPostuler(true)} className="btn-cta !py-3.5 text-base">Postuler en 1 clic</button>}
        </div>
      </div>
      {postuler && <ApplyModal job={e} onClose={() => setPostuler(false)} />}
    </section>
  )
}

export function PageEntreprise() {
  const { id } = useParams()
  const db = useDB()
  const [job, setJob] = useState(null)
  const moiPage = useMoi()
  const ent = entreprisePublique(db, id)
  if (!ent || ent.banni || (ent.statut === 'attente_paiement' && moiPage?.id !== ent.proprietaireId)) return <NotFound />
  const facade = ent.photos.facade
  return (
    <section className="bg-slate-50 pb-16">
      <div className="relative">
        {facade ? <ImageStockee cle={facade.cle} unsplash={facade.unsplash} url={facade.url} alt={`Façade de ${ent.nom}`} w={1400} className="aspect-[16/8] max-h-[340px] w-full" fallbackText={ent.nom} />
          : <div className="aspect-[16/8] max-h-[340px] w-full bg-night" />}
        <div className="absolute inset-0 bg-gradient-to-t from-night/85 to-transparent" />
        <div className="container-x absolute inset-x-0 bottom-0 flex items-end gap-3 pb-4 text-white">
          <span className="rounded-2xl bg-white p-1 shadow-lg"><CompanyLogo e={{ entreprise: ent.nom, couleur: ent.couleur }} logo={ent.logo} size="h-16 w-16 text-xl" /></span>
          <div className="min-w-0 pb-1">
            <h1 className="text-2xl font-extrabold leading-tight sm:text-3xl">{ent.nom}</h1>
            <p className="text-sm text-white/90">{[ent.secteur, ent.quartier].filter(Boolean).join(' · ')}</p>
          </div>
        </div>
      </div>
      <div className="container-x mt-4 max-w-3xl space-y-4">
        <div className="card p-5">
          <div className="flex flex-wrap gap-2">
            {ent.verifiee ? <span className="chip bg-brand text-white"><BadgeCheck className="h-3.5 w-3.5" /> Entreprise vérifiée</span> : <span className="chip bg-slate-100 text-slate-600">Vérification en cours</span>}
            {ent.taille && <span className="chip bg-slate-100 text-slate-700"><Users className="h-3.5 w-3.5" /> {ent.taille}</span>}
            {ent.secteur && <span className="chip bg-slate-100 text-slate-700"><Building2 className="h-3.5 w-3.5" /> {ent.secteur}</span>}
          </div>
          {ent.description && <p className="mt-3 text-[16px] leading-relaxed text-slate-700">{ent.description}</p>}
          <ul className="mt-3 space-y-1 text-[15px] text-slate-700">
            <li className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand" /> {[ent.adresse?.avenue, ent.adresse?.numero && `n° ${ent.adresse.numero}`, ent.adresse?.quartier, ent.quartier].filter(Boolean).join(', ')}, Kinshasa</li>
            {ent.site && <li className="flex items-center gap-2"><Globe className="h-4 w-4 text-brand" /> <a href={ent.site} target="_blank" rel="noopener noreferrer" className="break-all font-semibold text-cta">{ent.site.replace(/^https?:\/\//, '')}</a></li>}
          </ul>
        </div>
        <div className="card p-5">
          <h2 className="mb-3 text-lg font-extrabold">Photos de l'entreprise</h2>
          <GaleriePhotosEntreprise ent={ent} />
        </div>
        <div>
          <h2 className="mb-3 flex items-center gap-2 text-lg font-extrabold"><Briefcase className="h-5 w-5" /> Offres en cours ({ent.offresEnLigne.length})</h2>
          {ent.offresEnLigne.length ? (
            <div className="grid gap-4 md:grid-cols-2">{ent.offresEnLigne.map((e) => <JobCard key={e.id} e={e} onApply={setJob} />)}</div>
          ) : <p className="card p-5 text-slate-600">Aucune offre en ce moment.</p>}
        </div>
        <SectionProduitsEntreprise ent={ent} />
      </div>
      {job && <ApplyModal job={job} onClose={() => setJob(null)} />}
    </section>
  )
}
