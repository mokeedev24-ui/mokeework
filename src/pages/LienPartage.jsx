import BoutonContacter from '../components/BoutonContacter'
// Page ouverte par un lien partagé (WhatsApp, Facebook…) : /v/:type/:id
// Le visiteur voit UNIQUEMENT cette publication et ses photos : pas de menu, pas d'accueil, aucun autre lien du site.
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { MapPin, Phone, BadgeCheck, Loader2, Star, Truck, Briefcase, Clock, GraduationCap, Calendar } from 'lucide-react'
import { useDB, useMoi } from '../services/db'
import { trouverArtisan, trouverEmploi, trouverProduit, trouverFormation, estMasque, entrepriseDeLOffre } from '../services/selectors'
import { CATEGORIES_PRODUIT, afficherTel } from '../services/api'
import { ImageStockee } from '../components/Realisations'
import Visionneuse from '../components/Visionneuse'
import { WhatsAppIcon } from '../components/Icons'
import { useMonnaie } from '../lib/monnaie'
import { waLink, telLink } from '../lib/utils'
import { estExemple, MESSAGES_INDISPONIBLE } from '../lib/exemple'
import { SITE } from '../config'

export const TYPES_PARTAGE = ['artisan', 'offre', 'produit', 'formation']
export const lienPartage = (type, id) => `https://${SITE.domaine}/v/${type}/${encodeURIComponent(id)}`

function trouver(db, type, id) {
  if (type === 'artisan') { const a = trouverArtisan(db, id); return a && !a.banni && !a.enAttente && !a.masqueParAuteur && !estMasque('artisan', a.id) ? a : null }
  if (type === 'offre') { const e = trouverEmploi(db, id); return e && e.statut === 'publiee' && !e.masqueParAuteur && !estMasque('offre', e.id) ? e : null }
  if (type === 'produit') { const p = trouverProduit(db, id); return p && p.statut === 'publiee' && !p.masqueParAuteur && !estMasque('produit', p.id) ? p : null }
  if (type === 'formation') { const f = trouverFormation(db, id); return f && ['publiee', 'pause'].includes(f.statut) && !f.masqueParAuteur && !estMasque('formation', f.id) ? f : null }
  return null
}

function Galerie({ photos, titre }) {
  const [i, setI] = useState(0)
  const [plein, setPlein] = useState(false)
  if (!photos.length) return null
  const p = photos[Math.min(i, photos.length - 1)]
  return (
    <div>
      <button type="button" onClick={() => setPlein(true)} className="block w-full" aria-label="Voir les photos en grand">
        <ImageStockee cle={p.cle} unsplash={p.unsplash} url={p.url} alt={titre} className="aspect-[4/3] w-full rounded-2xl" fallbackText={titre} />
      </button>
      <p className="mt-1 text-center text-xs text-slate-500">Touche la photo pour l’ouvrir en grand et la télécharger</p>
      {plein && <Visionneuse items={photos} depart={i} onClose={() => setPlein(false)} nom={String(titre).toLowerCase().slice(0, 30)} />}
      {photos.length > 1 && (
        <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
          {photos.map((x, k) => (
            <button key={k} onClick={() => setI(k)} className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl ring-2 ${k === i ? 'ring-night' : 'ring-transparent'}`}>
              <ImageStockee cle={x.cle} unsplash={x.unsplash} url={x.url} alt="" className="h-full w-full" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function Contact({ exemple, genre, proprio, type, id }) {
  if (proprio) return <p className="rounded-xl bg-slate-100 p-3 text-center text-sm text-slate-600">C’est ta publication : les visiteurs voient ici le bouton pour te contacter.</p>
  if (exemple) return <p className="rounded-xl bg-slate-100 p-3 text-center font-semibold text-slate-700">{MESSAGES_INDISPONIBLE[genre]}</p>
  return <BoutonContacter type={type} id={id} className="btn-cta w-full !py-3.5 text-base" />
}

export default function LienPartage() {
  const { type, id } = useParams()
  const db = useDB()
  const moi = useMoi()
  const { fmt } = useMonnaie()
  const [attente, setAttente] = useState(true)
  // Le temps de récupérer la publication sur le serveur
  useEffect(() => { const t = setTimeout(() => setAttente(false), 9000); return () => clearTimeout(t) }, [])
  const x = TYPES_PARTAGE.includes(type) ? trouver(db, type, id) : null
  useEffect(() => { if (x) document.title = `${x.titre || `${x.prenom || x.nom} – ${x.metier}`} | MokeeWork` }, [x])

  let contenu
  if (!x) {
    contenu = attente
      ? <p className="flex items-center justify-center gap-2 py-24 text-slate-600"><Loader2 className="h-5 w-5 animate-spin" /> Chargement…</p>
      : <div className="py-24 text-center"><p className="text-lg font-extrabold">Publication indisponible</p><p className="mt-1 text-slate-600">Ce lien n’est plus valide ou la publication a été retirée.</p></div>
  } else if (type === 'artisan') {
    const photos = [...(x.realisations || []).map((r) => ({ cle: r.cle, unsplash: r.unsplash, url: r.url })), ...(!x.realisations?.length && x.photo ? [{ unsplash: x.photo }] : [])]
    contenu = (
      <div className="space-y-4">
        <Galerie photos={photos} titre={x.metier} />
        <div>
          <p className="flex items-center gap-1 text-2xl font-extrabold">{x.prenom || x.nom}{x.verifie && <BadgeCheck className="h-6 w-6 text-brand" aria-label="Vérifié" />}</p>
          <p className="text-lg font-bold text-cta">{x.metier}</p>
          <p className="mt-1 flex flex-wrap gap-3 text-sm text-slate-600">
            <span className="flex items-center gap-1"><MapPin className="h-4 w-4" /> {x.quartier}</span>
            {x.experience > 0 && <span>{x.experience} ans d’expérience</span>}
            {x.avis > 0 && <span className="flex items-center gap-1"><Star className="h-4 w-4 fill-amber-400 text-amber-400" /> {x.note} ({x.avis} avis)</span>}
          </p>
        </div>
        {x.description && <p className="whitespace-pre-line text-[16px] leading-relaxed text-slate-700">{x.description}</p>}
        {x.services?.length > 0 && (
          <div className="card p-4"><p className="font-extrabold">Services</p>
            <ul className="mt-2 space-y-1">{x.services.map((s) => <li key={s.nom} className="flex justify-between gap-3 text-[15px]"><span>{s.nom}</span>{s.prix > 0 && <b>{fmt(s.prix, x.devise)}</b>}</li>)}</ul>
          </div>
        )}
        <Contact type="artisan" id={x.id} exemple={estExemple(x)} genre="artisan" proprio={moi && x.userId === moi.id} />
      </div>
    )
  } else if (type === 'produit') {
    contenu = (
      <div className="space-y-4">
        <Galerie photos={(x.photos || []).map((cle) => ({ cle }))} titre={x.titre} />
        <div>
          <span className="chip bg-slate-100 text-night">{CATEGORIES_PRODUIT[x.categorie]}</span>
          <p className="mt-2 text-2xl font-extrabold leading-tight">{x.titre}</p>
          <p className="mt-1 text-xl font-extrabold text-night">{x.prix ? <>{fmt(x.prix, x.devise)} <span className="text-sm font-semibold text-slate-500">/ {x.unite}</span></> : 'Prix à discuter'}</p>
          <p className="mt-1 flex flex-wrap gap-3 text-sm text-slate-600"><span className="flex items-center gap-1"><MapPin className="h-4 w-4" /> {x.commune}</span>{x.livraison && <span className="flex items-center gap-1 font-semibold text-brand-700"><Truck className="h-4 w-4" /> Livraison possible</span>}</p>
          <p className="mt-1 flex items-center gap-1 text-sm font-semibold text-slate-700">{x.entrepriseNom} <BadgeCheck className="h-4 w-4 text-brand" /></p>
        </div>
        {x.pointsForts?.length > 0 && <ul className="card space-y-1 p-4">{x.pointsForts.map((p) => <li key={p} className="flex gap-2 text-[15px]"><Star className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" /> {p}</li>)}</ul>}
        <p className="whitespace-pre-line text-[16px] leading-relaxed text-slate-700">{x.description}</p>
        <Contact type="produit" id={x.id} genre="produit" proprio={moi && x.entrepriseUserId === moi.id} />
      </div>
    )
  } else if (type === 'offre') {
    const ent = entrepriseDeLOffre(db, x)
    const photos = Object.values(ent?.photos || {}).filter(Boolean).map((p) => ({ cle: p.cle, unsplash: p.unsplash, url: p.url }))
    contenu = (
      <div className="space-y-4">
        <Galerie photos={photos} titre={x.entreprise} />
        <div>
          <p className="text-sm font-bold text-slate-600">{x.entreprise}</p>
          <p className="text-2xl font-extrabold leading-tight">{x.titre}</p>
          <p className="mt-2 flex flex-wrap gap-3 text-sm text-slate-600">
            <span className="flex items-center gap-1"><Briefcase className="h-4 w-4" /> {x.type}</span>
            <span className="flex items-center gap-1"><MapPin className="h-4 w-4" /> {x.quartier}</span>
            {x.salaire > 0 && <span className="font-bold text-night">{fmt(x.salaire, x.devise)} / {x.periode || 'mois'}</span>}
          </p>
        </div>
        <p className="whitespace-pre-line text-[16px] leading-relaxed text-slate-700">{x.description}</p>
        {x.competences?.length > 0 && <div className="flex flex-wrap gap-2">{x.competences.map((c) => <span key={c} className="chip bg-slate-100 text-night">{c}</span>)}</div>}
        {estExemple(x)
          ? <p className="rounded-xl bg-slate-100 p-3 text-center font-semibold text-slate-700">{MESSAGES_INDISPONIBLE.offre}</p>
          : <a href={`/bienvenue?suite=${encodeURIComponent(`/offre/${x.id}?postuler=1`)}`} className="btn-cta w-full">Postuler à cette offre</a>}
        <p className="flex items-center gap-1 text-xs text-slate-500"><Clock className="h-3.5 w-3.5" /> Un vrai employeur ne demande jamais d’argent pour un emploi.</p>
      </div>
    )
  } else {
    contenu = (
      <div className="space-y-4">
        <Galerie photos={Object.values(x.photos || {}).filter(Boolean).length ? Object.values(x.photos).filter(Boolean).map((cle) => ({ cle })) : [{ unsplash: x.photo }]} titre={x.titre} />
        <div>
          <p className="text-sm font-bold text-slate-600">{x.organisme}</p>
          <p className="text-2xl font-extrabold leading-tight">{x.titre}</p>
          <p className="mt-2 flex flex-wrap gap-3 text-sm text-slate-600">
            <span className="flex items-center gap-1"><Calendar className="h-4 w-4" /> Début : {x.dateDebut}</span>
            <span className="flex items-center gap-1"><MapPin className="h-4 w-4" /> {x.commune || x.lieu}</span>
          </p>
        </div>
        <p className="whitespace-pre-line text-[16px] leading-relaxed text-slate-700">{x.description}</p>
        {estExemple(x)
          ? <p className="rounded-xl bg-slate-100 p-3 text-center font-semibold text-slate-700">{MESSAGES_INDISPONIBLE.formation}</p>
          : <><a href={`/bienvenue?suite=${encodeURIComponent(`/formation/${x.id}?inscrire=1`)}`} className="btn-cta w-full"><GraduationCap className="h-5 w-5" /> S’inscrire</a><BoutonContacter type="formation" id={x.id} className="btn-ghost w-full" /></>}
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-night py-3 text-center text-white">
        <span className="text-lg font-extrabold tracking-tight">Mokee<span className="text-emerald-300">Work</span></span>
      </header>
      <main className="mx-auto max-w-xl px-4 py-5">{contenu}</main>
      <p className="pb-6 text-center text-xs text-slate-400">Publié sur MokeeWork</p>
    </div>
  )
}
