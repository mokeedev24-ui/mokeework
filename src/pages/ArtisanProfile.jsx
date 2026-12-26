import { useEffect, useState } from 'react'
import { useAvecCompte, exigerCompte } from '../lib/compte'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, BadgeCheck, MapPin, Briefcase, Phone, Languages, X, ChevronLeft, ChevronRight, Share2, ClipboardList, MessageCircle, Star, ShieldAlert, HardHat, Clock, Navigation } from 'lucide-react'
import { ImageStockee } from '../components/Realisations'
import FavButton from '../components/FavButton'
import MiniMap from '../components/MiniMap'
import SignalerBloquer from '../components/SignalerBloquer'
import { PremiumBadge, toast, dateCourte } from '../components/ui'
import { useDB, useMoi } from '../services/db'
import { estMasque, trouverArtisan, artisansVisibles, positionReference, distanceArtisan, idPartageArtisan, MESSAGES_PARTAGE } from '../services/selectors'
import { formatKm } from '../services/geo'
import { ouvrirConversation, compter, estAdmin } from '../services/api'
import Img from '../components/Img'
import Stars from '../components/Stars'
import ArtisanCard from '../components/ArtisanCard'
import { WhatsAppIcon } from '../components/Icons'
import { formatCDF, waArtisan, telLink, waLink } from '../lib/utils'
import { estExemple, indisponible } from '../lib/exemple'
import { lienPartage } from './LienPartage'
import PartagerPublication from '../components/PartagerPublication'
import { Reactions } from '../components/Reactions'
import NotFound from './NotFound'
import { useMonnaie } from '../lib/monnaie'
import { SITE } from '../config'

export default function ArtisanProfile() {
  const { id } = useParams()
  const db = useDB()
  const moi = useMoi()
  const nav = useNavigate()
  const avecCompteBase = useAvecCompte()
  const a = trouverArtisan(db, id)
  // Artisan d'exemple : momentanément indisponible
  const avecCompte = (ev, action) => { if (estExemple(a)) { ev?.preventDefault?.(); return indisponible('artisan') } return avecCompteBase(ev, action) }
  const [zoom, setZoom] = useState(null)
  const { fmt } = useMonnaie()
  const aId = a?.id
  useEffect(() => { if (aId != null && String(moi?.artisanId) !== String(aId)) compter('vuesArtisan', aId) }, [aId]) // eslint-disable-line react-hooks/exhaustive-deps
  const voitTout = estAdmin(moi) || (moi && (moi.id === a?.userId || moi.id === a?.proprietaireId || String(moi.artisanId) === String(a?.id)))
  if (!a || (!voitTout && (a.banni || estMasque('artisan', a.id) || a.enAttente))) return <NotFound />
  if (moi && (db.blocages[moi.id] || []).some((x) => String(x) === String(a.id))) {
    return (
      <section className="bg-slate-50 py-20"><div className="container-x max-w-md text-center">
        <ShieldAlert className="mx-auto h-14 w-14 text-slate-300" />
        <p className="mt-3 text-xl font-extrabold">Tu as bloqué ce profil</p>
        <div className="mt-4"><SignalerBloquer cibleId={a.id} nom={a.prenom} /></div>
      </div></section>
    )
  }
  const pos = positionReference(db, moi)
  const km = distanceArtisan(a, pos)
  // Réalisations (photo au travail en premier), sinon ancienne galerie
  const galerie = a.realisations?.length
    ? [...a.realisations].sort((x, y) => Number(y.auTravail) - Number(x.auTravail)).map((r) => ({ cle: r.cle, id: r.unsplash, url: r.url, legende: r.legende, auTravail: r.auTravail }))
    : a.galerieData?.length ? a.galerieData.map((src) => ({ src })) : a.galerie.map((g) => ({ id: g }))
  const monProfil = moi && a.userId === moi.id
  // Avis : un client ne peut noter que s'il a une commande terminée avec cet artisan
  const aNoter = moi && db.demandes.find((d) => d.clientId === moi.id && String(d.artisanId) === String(a.id) && d.statut === 'terminee' && !d.avisLaisse)

  async function discuter() {
    if (!moi) return exigerCompte(nav, `/artisan/${a.id}`)
    try { const c = await ouvrirConversation(a.id); nav(`/messages/${c}`) } catch (e) { toast(e.message, 'err') }
  }
  const demander = () => estExemple(a) ? indisponible('artisan') : nav(moi ? `/demande?artisan=${a.id}` : `/bienvenue?suite=${encodeURIComponent(`/demande?artisan=${a.id}`)}`)

  const idPartage = idPartageArtisan(db, a)
  const partage = waLink('', `Découvre cet artisan et ses réalisations sur MokeeWork : ${a.nom} – ${lienPartage('artisan', idPartage)}`)

  return (
    <>
      {a.enAttente && voitTout && <p className="bg-amber-100 px-4 py-2 text-center text-sm font-semibold text-amber-900">Ce profil n’est pas encore visible par le public{estAdmin(moi) ? ' : utilise « Mettre en ligne » dans Administration > Artisans.' : ' : il passera en ligne tout seul dans quelques secondes.'}</p>}
      <section className="relative bg-night text-white">
        <div className="container-x pb-8 pt-5">
          <div className="mt-3 grid gap-6 md:grid-cols-[300px_1fr] md:items-end lg:grid-cols-[360px_1fr]">
            <div className="relative overflow-hidden rounded-3xl ring-4 ring-white/10">
              <FavButton artisanId={a.id} className="absolute right-3 top-3 z-10" />
              <Img id={a.photo} src={a.photoData} alt={a.nom} w={800} fallbackText={a.nom} className="aspect-[4/3] w-full md:aspect-square" />
            </div>
            <div>
              <div className="flex flex-wrap gap-2">
                <span className="chip bg-white/10 text-white">{a.metier}</span>
                {a.verifie && <span className="chip bg-brand text-white"><BadgeCheck className="h-3.5 w-3.5" /> Vérifié par MokeeWork</span>}
                {a.premium && <PremiumBadge />}
              </div>
              <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">{a.nom}</h1>
              <div className="mt-3 [&_span]:!text-white/90"><Stars note={a.note} avis={a.avis} size="lg" /></div>
              <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-slate-300">
                <li className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4 text-brand" />{a.quartier}, Kinshasa{km != null && db.position && <b className="text-white">· à {formatKm(km)} de toi</b>}</li>
                <li className="inline-flex items-center gap-1.5"><Briefcase className="h-4 w-4 text-brand" />{a.experience} ans d'expérience</li>
                <li className="inline-flex items-center gap-1.5"><Languages className="h-4 w-4 text-brand" />{(a.langues || []).join(', ')}</li>
                {a.horaires && <li className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4 text-brand" />{a.horaires}</li>}
                {a.zones?.length > 0 && <li className="inline-flex items-center gap-1.5"><Navigation className="h-4 w-4 text-brand" />Se déplace à : {a.zones.join(', ')}</li>}
              </ul>
              {a.promo?.texte && <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-rouge px-3 py-1.5 text-sm font-bold text-white">Promotion : {a.promo.texte}</p>}
              <p className={`mt-4 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold ${a.disponible ? 'bg-brand/15 text-brand' : 'bg-white/10 text-slate-300'}`}>
                <span className={`h-2 w-2 rounded-full ${a.disponible ? 'bg-brand' : 'bg-slate-400'}`} />
                {a.disponible ? "Disponible aujourd'hui" : 'Disponible sur rendez-vous'}
              </p>
              <div className="mt-6 hidden gap-3 md:flex">
                <a href={waArtisan(a)} onClick={(ev) => avecCompte(ev, () => compter('clicsWa', a.id))} target="_blank" rel="noopener noreferrer" className="btn-cta !px-7 !py-4 text-base"><WhatsAppIcon /> Contacter sur WhatsApp</a>
                <a href={telLink(a.telephone)} onClick={(ev) => avecCompte(ev)} className="btn !bg-white/10 !py-4 text-white ring-1 ring-white/20 hover:!bg-white/15"><Phone className="h-5 w-5" /> Appeler</a>
              </div>
              {!monProfil && (
                <div className="mt-3 grid grid-cols-2 gap-2 md:flex md:gap-3">
                  <button onClick={demander} className="btn-cta !py-3.5"><ClipboardList className="h-5 w-5" /> Faire une demande</button>
                  <button onClick={discuter} className="btn !bg-white/10 !py-3.5 text-white ring-1 ring-white/20 hover:!bg-white/15"><MessageCircle className="h-5 w-5" /> Discuter ici</button>
                </div>
              )}
              {monProfil && <Link to="/compte" className="btn mt-3 !bg-white/10 text-white ring-1 ring-white/20">C'est ton profil · Gérer mon compte</Link>}
            </div>
          </div>
        </div>
      </section>

      <div className="bg-slate-50 pb-28 pt-8 md:pb-16">
        <div className="container-x grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="space-y-6">
            <Bloc titre="À propos">
              <p className="text-[16px] leading-relaxed text-slate-700">{a.description}</p>
            </Bloc>

            <Bloc titre="Services et prix">
              <ul className="divide-y divide-slate-100">
                {a.services.map((s) => (
                  <li key={s.nom} className="flex items-center justify-between gap-4 py-3">
                    <span className="text-[15px]">{s.nom}</span>
                    <span className="whitespace-nowrap font-extrabold">{fmt(s.prix, a.devise)}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-slate-600">Prix indicatifs. Le prix final est confirmé avec l'artisan avant le début du travail. Les pièces et matériaux sont en plus, sauf mention contraire.</p>
            </Bloc>

            <Bloc titre={`Réalisations (${galerie.length})`}>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
                {galerie.map((g, i) => (
                  <button key={i} onClick={() => setZoom(i)} className="group overflow-hidden rounded-xl bg-slate-100 text-left focus:outline-none focus-visible:ring-4 focus-visible:ring-night/20" aria-label={`Agrandir : ${g.legende || `photo ${i + 1}`}`}>
                    <span className="relative block overflow-hidden">
                      {g.src ? <Img src={g.src} alt="" w={500} className="aspect-square w-full transition group-hover:scale-105" />
                        : <ImageStockee cle={g.cle} unsplash={g.id} url={g.url} alt={g.legende || `Travail de ${a.prenom}`} w={500} className="aspect-square w-full transition group-hover:scale-105" />}
                      {g.auTravail && <span className="chip absolute left-2 top-2 bg-amber-400 text-amber-950"><HardHat className="h-3 w-3" /> Au travail</span>}
                    </span>
                    {g.legende && <span className="block truncate px-2 py-1.5 text-xs font-semibold text-slate-700">{g.legende}</span>}
                  </button>
                ))}
              </div>
              {!galerie.length && <p className="text-sm text-slate-600">Pas encore de photos de travaux.</p>}
            </Bloc>

            <Reactions type="artisan" pubId={a.id} auteurId={a.userId} lienId={idPartage} message={monProfil ? MESSAGES_PARTAGE.artisan : `Découvre cet artisan et ses réalisations sur MokeeWork : ${a.nom}`} />
            <Bloc titre="Localisation">
              <MiniMap coords={a.coords} quartier={a.quartier} distance={km != null && db.position ? formatKm(km) : null} />
            </Bloc>

            <Bloc titre={`Avis clients (${a.avis})`}>
              <div className="mb-4 flex items-center gap-4 rounded-xl bg-slate-50 p-4">
                <span className="text-4xl font-extrabold">{a.avis ? a.note.toFixed(1) : '–'}</span>
                <div><Stars note={a.note} avis={a.avis ? undefined : 0} /><p className="text-sm text-slate-600">Moyenne sur {a.avis} avis</p></div>
              </div>
              {aNoter ? (
                <Link to={`/demandes/${aNoter.id}#avis`} className="btn-cta mb-4 w-full"><Star className="h-5 w-5" /> Noter {a.prenom} pour ta commande {aNoter.numero}</Link>
              ) : (
                <p className="mb-4 rounded-xl bg-sky-50 p-3 text-sm text-sky-800">Seuls les clients qui ont terminé une commande avec {a.prenom} via MokeeWork peuvent laisser un avis.</p>
              )}
              <ul className="space-y-4">
                {a.avisUtilisateurs.map((c) => (
                  <li key={c.id} className="border-b border-slate-100 pb-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-bold">{c.nom} <span className="chip ml-1 bg-brand-50 text-brand-600"><BadgeCheck className="h-3 w-3" /> Commande vérifiée</span></p>
                      <span className="text-xs text-slate-400">{dateCourte(c.at)}</span>
                    </div>
                    <Stars note={c.note} />
                    <p className="mt-1.5 text-slate-700">{c.texte}</p>
                    {c.photo && <img src={c.photo} alt="Photo du travail" className="mt-2 h-32 w-32 rounded-xl object-cover" />}
                  </li>
                ))}
                {a.commentaires.map((c) => (
                  <li key={c.nom} className="border-b border-slate-100 pb-4 last:border-0 last:pb-0">
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-bold">{c.nom}</p>
                      <span className="text-xs text-slate-400">{c.date}</span>
                    </div>
                    <Stars note={c.note} />
                    <p className="mt-1.5 text-slate-700">{c.texte}</p>
                  </li>
                ))}
              </ul>
            </Bloc>
          </div>

          <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
            <div className="card p-5">
              <p className="text-sm text-slate-600">À partir de</p>
              <p className="text-3xl font-extrabold">{fmt(a.prix, a.devise)}</p>
              <p className="text-sm text-slate-600">par {a.unite}</p>
              {monProfil ? (
                <div className="mt-4 space-y-2">
                  <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">C’est ton profil : les clients voient ici les boutons WhatsApp et Appeler.</p>
                  <PartagerPublication type="artisan" id={idPartage} petit={false} libelle="Partager mon profil" message={MESSAGES_PARTAGE.artisan} />
                </div>
              ) : (<>
              <a href={waArtisan(a)} onClick={(ev) => avecCompte(ev, () => compter('clicsWa', a.id))} target="_blank" rel="noopener noreferrer" className="btn-cta mt-4 w-full !py-4 text-base"><WhatsAppIcon /> Contacter sur WhatsApp</a>
              <a href={telLink(a.telephone)} onClick={(ev) => avecCompte(ev)} className="btn-ghost mt-2 w-full"><Phone className="h-5 w-5" /> Appeler</a>
              </>)}
              <a href={partage} target="_blank" rel="noopener noreferrer" className="mt-3 flex items-center justify-center gap-1.5 py-2 text-sm font-semibold text-slate-600 hover:text-night"><Share2 className="h-4 w-4" /> Partager ce profil</a>
              {!monProfil && (
                <div className="mt-2 grid gap-2 border-t border-slate-100 pt-3">
                  <button onClick={demander} className="btn-cta w-full"><ClipboardList className="h-5 w-5" /> Faire une demande</button>
                  <button onClick={discuter} className="btn-ghost w-full"><MessageCircle className="h-5 w-5" /> Discuter dans le chat</button>
                </div>
              )}
              {!monProfil && <div className="mt-2 border-t border-slate-100 pt-2"><SignalerBloquer cibleId={a.id} nom={a.prenom} /></div>}
            </div>
            <div className="rounded-2xl bg-brand-50 p-5 text-sm text-slate-700 ring-1 ring-brand/20">
              <p className="flex items-center gap-2 font-bold text-brand-600"><BadgeCheck className="h-5 w-5" /> Conseils MokeeWork</p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>Mettez-vous d'accord sur le prix avant le début.</li>
                <li>Payez le solde quand le travail est terminé.</li>
                <li>Un problème ? Écrivez-nous à {SITE.email}.</li>
              </ul>
            </div>
          </aside>
        </div>

      </div>

      {/* Barre d'action fixe sur mobile */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 p-3 backdrop-blur md:hidden" style={{ paddingBottom: 'max(.75rem, env(safe-area-inset-bottom))' }}>
        {monProfil ? <Link to="/mes-metiers" className="btn-cta w-full">Gérer mes métiers</Link> : <div className="grid grid-cols-[auto_auto_1fr] gap-2">
          <a href={telLink(a.telephone)} onClick={(ev) => avecCompte(ev)} className="btn-ghost !px-4" aria-label="Appeler"><Phone className="h-5 w-5" /></a>
          {!monProfil && <button onClick={discuter} className="btn-ghost !px-4" aria-label="Discuter dans le chat"><MessageCircle className="h-5 w-5" /></button>}
          <a href={waArtisan(a)} onClick={(ev) => avecCompte(ev, () => compter('clicsWa', a.id))} target="_blank" rel="noopener noreferrer" className="btn-cta !py-3.5 text-base"><WhatsAppIcon /> Contacter sur WhatsApp</a>
        </div>}
      </div>

      {zoom != null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4" onClick={() => setZoom(null)} role="dialog" aria-modal="true">
          <button className="absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white" aria-label="Fermer"><X /></button>
          <button onClick={(e) => { e.stopPropagation(); setZoom((zoom + galerie.length - 1) % galerie.length) }} className="absolute left-3 grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white" aria-label="Précédente"><ChevronLeft /></button>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-3xl overflow-hidden rounded-2xl">
            {galerie[zoom].src ? <Img src={galerie[zoom].src} alt="" w={1400} className="max-h-[80vh] w-full" />
              : <ImageStockee cle={galerie[zoom].cle} unsplash={galerie[zoom].id} url={galerie[zoom].url} alt={galerie[zoom].legende || ''} w={1400} className="max-h-[75vh] w-full !object-contain" />}
            {galerie[zoom].legende && <p className="bg-black/60 px-4 py-3 text-center text-sm font-semibold text-white">{galerie[zoom].legende}</p>}
          </div>
          <button onClick={(e) => { e.stopPropagation(); setZoom((zoom + 1) % galerie.length) }} className="absolute right-3 grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white" aria-label="Suivante"><ChevronRight /></button>
        </div>
      )}
    </>
  )
}

function Bloc({ titre, children }) {
  return (
    <section className="card p-5 sm:p-6">
      <h2 className="mb-4 text-xl font-extrabold tracking-tight">{titre}</h2>
      {children}
    </section>
  )
}
