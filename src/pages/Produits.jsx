import BoutonContacter from '../components/BoutonContacter'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Package, Search, MapPin, Truck, Phone, BadgeCheck, Plus, Camera, X, Loader2, Pause, Play, Trash2, RefreshCw, ShieldCheck, Star, Store, Home as IconeMaison, Wrench, Pencil } from 'lucide-react'
import { useDB, useMoi } from '../services/db'
import { produitsPublies, trouverProduit, produitsDe, entreprisePublique, MESSAGES_PARTAGE } from '../services/selectors'
import { creerProduit, modifierProduit, changerStatutProduit, supprimerProduit, republierProduit, adminRetirerProduit, CATEGORIES_PRODUIT, UNITES_PRODUIT, afficherTel } from '../services/api'
import { ImageStockee } from '../components/Realisations'
import { WhatsAppIcon } from '../components/Icons'
import { Field, ErrorBox } from '../components/FormBits'
import { Vide, Badge, dateCourte, toast } from '../components/ui'
import SignalerBloquer from '../components/SignalerBloquer'
import ActionsPublication from '../components/ActionsPublication'
import Visionneuse from '../components/Visionneuse'
import BoutonDiscuter from '../components/BoutonDiscuter'
import PartagerPublication from '../components/PartagerPublication'
import { Reactions, ReactionsCarte } from '../components/Reactions'
import NotFound from './NotFound'
import { QUARTIERS } from '../data/referentiels'
import { compresserImage } from '../lib/image'
import { saveImage } from '../services/fichiers'
import { useMonnaie } from '../lib/monnaie'
import { waLink, telLink } from '../lib/utils'
import { TARIFS, DUREE_PRODUIT_JOURS } from '../config'

const ICONES = { produit: Package, service: Wrench, immobilier_location: IconeMaison, immobilier_vente: IconeMaison }
const STATUTS = {
  attente_paiement: { label: 'À publier', cls: 'bg-amber-50 text-amber-800' },
  publiee: { label: 'En ligne', cls: 'bg-brand-50 text-brand-700' },
  pause: { label: 'En pause', cls: 'bg-slate-100 text-slate-700' },
  expiree: { label: 'Expirée', cls: 'bg-slate-100 text-slate-500' },
  retiree: { label: 'Retirée par MokeeWork', cls: 'bg-rouge-50 text-rouge-700' },
  cassee: { label: 'Cassée – visible seulement par toi', cls: 'bg-slate-200 text-slate-700' },
}

function Prix({ p, className = '' }) {
  const { fmt } = useMonnaie()
  if (!p.prix) return <span className={`font-extrabold text-night ${className}`}>Prix à discuter</span>
  return <span className={`font-extrabold text-night ${className}`}>{fmt(p.prix, p.devise)} <span className="text-sm font-semibold text-slate-500">/ {p.unite}</span></span>
}

// ---------- Carte d'une annonce ----------
export function ProduitCard({ p }) {
  const Icone = ICONES[p.categorie] || Package
  return (
    <div className="card flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lg">
    <Link to={`/produit/${p.id}`} className="flex flex-1 flex-col">
      <div className="relative">
        <ImageStockee cle={p.photos?.[0]} alt={p.titre} className="aspect-[4/3] w-full" fallbackText={p.titre} />
        <span className="chip absolute left-2 top-2 bg-white/95 text-night"><Icone className="h-3.5 w-3.5" /> {CATEGORIES_PRODUIT[p.categorie]}</span>
        {p.livraison && <span className="chip absolute right-2 top-2 bg-brand text-white"><Truck className="h-3.5 w-3.5" /> Livraison</span>}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="line-clamp-2 font-extrabold leading-snug">{p.titre}</p>
        <p className="mt-1 flex items-center gap-1 text-sm text-slate-600"><Store className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">{p.entrepriseNom}</span></p>
        <p className="flex items-center gap-1 text-sm text-slate-500"><MapPin className="h-3.5 w-3.5 shrink-0" /> {p.commune}</p>
        <div className="mt-auto pt-3"><Prix p={p} /></div>
      </div>
    </Link>
      <div className="px-4 pb-3"><ReactionsCarte type="produit" pubId={p.id} auteurId={p.entrepriseUserId} message={`Découvre ${p.entrepriseNom} et ses services sur MokeeWork : ${p.titre}`} /></div>
    </div>
  )
}

// ---------- Liste publique /produits ----------
export function Produits() {
  const db = useDB()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState(params.get('q') || '')
  const cat = params.get('cat') || ''
  const commune = params.get('commune') || ''
  const tous = produitsPublies(db)
  const liste = useMemo(() => {
    const t = q.trim().toLowerCase()
    return tous.filter((p) => (!cat || p.categorie === cat) && (!commune || p.commune === commune)
      && (!t || [p.titre, p.description, p.entrepriseNom, ...(p.pointsForts || [])].join(' ').toLowerCase().includes(t)))
  }, [tous, q, cat, commune])
  const maj = (k, v) => { const n = new URLSearchParams(params); if (v) n.set(k, v); else n.delete(k); setParams(n, { replace: true }) }
  return (
    <section className="bg-slate-50 pb-16">
      <div className="bg-night py-8 text-white">
        <div className="container-x">
          <h1 className="text-2xl font-extrabold sm:text-3xl">Produits et services des entreprises</h1>
          <p className="mt-1 text-slate-300">Pain, jus, habits, maisons à louer, services… directement auprès des entreprises vérifiées.</p>
          <div className="mt-4 flex items-center gap-2 rounded-2xl bg-white p-2 text-night">
            <Search className="ml-2 h-5 w-5 text-slate-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Que cherches-tu ?" className="min-w-0 flex-1 bg-transparent py-2 outline-none" />
          </div>
        </div>
      </div>
      <div className="container-x mt-4 space-y-4">
        <div className="flex gap-2 overflow-x-auto pb-1">
          <button onClick={() => maj('cat', '')} className={`chip shrink-0 !px-3 !py-1.5 text-sm ${!cat ? 'bg-night text-white' : 'bg-white ring-1 ring-slate-200'}`}>Tout</button>
          {Object.entries(CATEGORIES_PRODUIT).map(([k, l]) => (
            <button key={k} onClick={() => maj('cat', k)} className={`chip shrink-0 !px-3 !py-1.5 text-sm ${cat === k ? 'bg-night text-white' : 'bg-white ring-1 ring-slate-200'}`}>{l}</button>
          ))}
        </div>
        <select value={commune} onChange={(e) => maj('commune', e.target.value)} className="field max-w-xs"><option value="">Toutes les communes</option>{QUARTIERS.map((c) => <option key={c}>{c}</option>)}</select>
        {liste.length ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">{liste.map((p) => <ProduitCard key={p.id} p={p} />)}</div>
        ) : <Vide titre="Aucune annonce pour l’instant" texte="Les entreprises vérifiées publient ici leurs produits et services." />}
      </div>
    </section>
  )
}

// ---------- Détail /produit/:id ----------
export function ProduitDetail() {
  const { id } = useParams()
  const db = useDB()
  const moi = useMoi()
  const p = trouverProduit(db, id)
  const [plein, setPlein] = useState(false)
  const [i, setI] = useState(0)
  const proprio = p && moi?.id === p.entrepriseUserId
  if (!p || (!proprio && p.statut !== 'publiee' && moi?.role !== 'admin')) return <NotFound />
  const ent = entreprisePublique(db, p.entrepriseId || p.entrepriseUserId)
  const Icone = ICONES[p.categorie] || Package
  const tel = p.whatsapp
  return (
    <section className="bg-slate-50 pb-16">
      <div className="container-x max-w-4xl pt-4">
        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <button type="button" onClick={() => p.photos?.length && setPlein(true)} className="block w-full" aria-label="Voir les photos en grand">
              <ImageStockee cle={p.photos?.[i]} alt={p.titre} className="aspect-square w-full rounded-2xl" fallbackText={p.titre} />
            </button>
            {plein && <Visionneuse items={p.photos.map((cle) => ({ cle }))} depart={i} onClose={() => setPlein(false)} nom={String(p.titre).toLowerCase().slice(0, 30)} />}
            {p.photos?.length > 1 && (
              <div className="mt-2 flex gap-2 overflow-x-auto">
                {p.photos.map((c, k) => <button key={c} onClick={() => setI(k)} className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl ring-2 ${k === i ? 'ring-night' : 'ring-transparent'}`}><ImageStockee cle={c} alt="" className="h-full w-full" /></button>)}
              </div>
            )}
          </div>
          <div className="space-y-4">
            <div>
              <span className="chip bg-slate-100 text-night"><Icone className="h-3.5 w-3.5" /> {CATEGORIES_PRODUIT[p.categorie]}</span>
              <h1 className="mt-2 text-2xl font-extrabold leading-tight">{p.titre}</h1>
              <p className="mt-2 text-2xl"><Prix p={p} /></p>
              <p className="mt-1 flex flex-wrap gap-3 text-sm text-slate-600"><span className="flex items-center gap-1"><MapPin className="h-4 w-4" /> {p.commune}, {p.ville}</span>{p.livraison && <span className="flex items-center gap-1 font-semibold text-brand-700"><Truck className="h-4 w-4" /> Livraison possible</span>}</p>
            </div>
            {p.pointsForts?.length > 0 && (
              <div className="card p-4">
                <p className="font-extrabold">Points forts</p>
                <ul className="mt-2 space-y-1">{p.pointsForts.map((x) => <li key={x} className="flex items-start gap-2 text-[15px]"><Star className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" /> {x}</li>)}</ul>
              </div>
            )}
            <p className="whitespace-pre-line text-[16px] leading-relaxed text-slate-700">{p.description}</p>
            {!proprio && <BoutonContacter type="produit" id={p.id} className="btn-cta w-full !py-3.5 text-base" />}
            {!proprio && <BoutonDiscuter genre="entreprise" cibleId={p.id} proUserId={p.entrepriseUserId} proNom={p.entrepriseNom} sujet={p.titre} lien={`/produit/${p.id}`} telephone={tel} />}
            <Link to={`/entreprise/${p.entrepriseId || p.entrepriseUserId}`} className="card flex items-center gap-3 p-4">
              <Store className="h-8 w-8 text-night" />
              <span className="min-w-0 flex-1"><b className="block truncate">{p.entrepriseNom}</b><span className="text-sm text-slate-600">Voir l’entreprise et ses autres annonces</span></span>
              {ent?.verifiee !== false && <BadgeCheck className="h-5 w-5 text-brand" />}
            </Link>
            <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900"><ShieldCheck className="mr-1 inline h-4 w-4" /> Ne payez jamais avant d’avoir vu le produit ou visité le bien. MokeeWork ne prend aucun paiement à la place de l’entreprise.</p>
            <Reactions type="produit" pubId={p.id} auteurId={p.entrepriseUserId} message={proprio ? MESSAGES_PARTAGE.entreprise : `Découvre ${p.entrepriseNom} et ses services sur MokeeWork : ${p.titre}`} />
            {!proprio && <SignalerBloquer cible="produit" cibleId={p.id} nom={`l’annonce « ${p.titre} »`} />}
          </div>
        </div>
      </div>
    </section>
  )
}

// ---------- Formulaire /produits/publier (+ ?edit=id) ----------
export function PublierProduit() {
  const db = useDB()
  const moi = useMoi()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const edit = params.get('edit') ? trouverProduit(db, params.get('edit')) : null
  const mesEntreprises = (db.entreprises || []).filter((e) => e.proprietaireId === moi.id && e.statut === 'validee')
  const [f, setF] = useState(() => edit ? { ...edit, pointsForts: [...(edit.pointsForts || []), '', ''].slice(0, Math.max(3, (edit.pointsForts || []).length)) }
    : { categorie: 'produit', titre: '', description: '', pointsForts: ['', '', ''], prix: '', devise: 'CDF', unite: 'la pièce', livraison: false, commune: moi.quartier || '', ville: 'Kinshasa', whatsapp: afficherTel(moi.telephone), photos: [], entrepriseId: '' })
  const [erreur, setErreur] = useState('')
  const [charge, setCharge] = useState(false)
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))
  if (edit && edit.entrepriseUserId !== moi.id) return <NotFound />

  async function ajouterPhotos(fichiers) {
    const cles = []
    for (const file of [...fichiers].slice(0, 6 - f.photos.length)) {
      try {
        const url = await compresserImage(file, 1100, 0.8)
        const cle = `prod_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
        await saveImage(cle, url)
        cles.push(cle)
      } catch (e) { toast(e.message, 'err') }
    }
    setF((x) => ({ ...x, photos: [...x.photos, ...cles].slice(0, 6) }))
  }
  async function envoyer(e) {
    e.preventDefault(); setErreur(''); setCharge(true)
    try {
      if (edit) { await modifierProduit(edit.id, f); toast('Annonce modifiée ✔'); nav('/mes-produits') }
      else { const x = await creerProduit(f); nav(`/paiement?objet=produit&ref=${x.id}`) }
    } catch (x) { setErreur(x.message); window.scrollTo({ top: 0, behavior: 'smooth' }) }
    setCharge(false)
  }
  const immo = f.categorie.startsWith('immobilier')
  return (
    <section className="bg-slate-50 pb-16">
      <div className="container-x max-w-2xl pt-6">
        <h1 className="text-2xl font-extrabold">{edit ? 'Modifier mon annonce' : 'Proposer un produit ou un service'}</h1>
        {!edit && <p className="mt-1 text-slate-600">Ta 1re annonce est offerte. Ensuite : {TARIFS.produit} $ par annonce, en ligne {DUREE_PRODUIT_JOURS} jours.</p>}
        <form onSubmit={envoyer} className="mt-4 space-y-4">
          <ErrorBox message={erreur} />
          <div className="card space-y-3 p-5">
            <Field label="Catégorie *">
              <div className="grid grid-cols-2 gap-2">
                {Object.entries(CATEGORIES_PRODUIT).map(([k, l]) => {
                  const Icone = ICONES[k]
                  return <button type="button" key={k} onClick={() => setF((x) => ({ ...x, categorie: k, unite: k === 'immobilier_location' ? 'le mois' : k === 'service' ? 'la prestation' : x.unite }))} className={`flex items-center gap-2 rounded-xl p-3 text-left text-sm font-bold ring-1 ${f.categorie === k ? 'bg-night text-white ring-night' : 'bg-white ring-slate-200'}`}><Icone className="h-4 w-4 shrink-0" /> {l}</button>
                })}
              </div>
            </Field>
            {mesEntreprises.length > 0 && (
              <Field label="Entreprise"><select className="field" value={f.entrepriseId || ''} onChange={set('entrepriseId')}><option value="">{moi.entreprise || 'Mon entreprise principale'}</option>{mesEntreprises.map((e) => <option key={e.id} value={e.id}>{e.nom}</option>)}</select></Field>
            )}
            <Field label="Titre *"><input className="field" value={f.titre} onChange={set('titre')} placeholder={immo ? 'Ex. Appartement 2 chambres à Ngaliema' : f.categorie === 'service' ? 'Ex. Nettoyage de bureaux' : 'Ex. Pain chaud – baguette'} /></Field>
            <Field label="Description *"><textarea rows={4} className="field" value={f.description} onChange={set('description')} placeholder="Décris bien : qualité, taille, quantité, conditions…" /></Field>
            <Field label="Points forts" hint="Ce qui fait la différence (prix, qualité, rapidité…)">
              <div className="space-y-2">
                {f.pointsForts.map((pf, k) => <input key={k} className="field" value={pf} placeholder={['Ex. Prix de gros dès 10 cartons', 'Ex. Produit frais chaque matin', 'Ex. Livraison en 2 heures'][k] || 'Autre point fort'} onChange={(e) => setF((x) => ({ ...x, pointsForts: x.pointsForts.map((y, j) => (j === k ? e.target.value : y)) }))} />)}
                {f.pointsForts.length < 6 && <button type="button" onClick={() => setF((x) => ({ ...x, pointsForts: [...x.pointsForts, ''] }))} className="text-sm font-bold text-cta">+ Ajouter un point fort</button>}
              </div>
            </Field>
          </div>
          <div className="card space-y-3 p-5">
            <div className="grid grid-cols-3 gap-2">
              <Field label="Prix"><input type="number" min="0" className="field" value={f.prix} onChange={set('prix')} disabled={f.unite === 'à discuter'} /></Field>
              <Field label="Devise"><select className="field" value={f.devise} onChange={set('devise')}><option value="CDF">FC</option><option value="USD">$</option></select></Field>
              <Field label="Par"><select className="field" value={f.unite} onChange={set('unite')}>{UNITES_PRODUIT.map((u) => <option key={u}>{u}</option>)}</select></Field>
            </div>
            <label className="flex items-center gap-2 text-[15px]"><input type="checkbox" checked={f.livraison} onChange={set('livraison')} className="h-5 w-5" /> {immo ? 'Visite possible sur rendez-vous' : 'Livraison possible'}</label>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Commune *"><select className="field" value={f.commune} onChange={set('commune')}><option value="">—</option>{QUARTIERS.map((c) => <option key={c}>{c}</option>)}</select></Field>
              <Field label="WhatsApp pour les clients"><input className="field" inputMode="tel" value={f.whatsapp} onChange={set('whatsapp')} /></Field>
            </div>
          </div>
          <div className="card p-5">
            <p className="font-extrabold">Photos * <span className="text-sm font-normal text-slate-500">(1 à 6)</span></p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {f.photos.map((c) => (
                <div key={c} className="relative aspect-square overflow-hidden rounded-xl">
                  <ImageStockee cle={c} alt="" className="h-full w-full" />
                  <button type="button" onClick={() => setF((x) => ({ ...x, photos: x.photos.filter((y) => y !== c) }))} className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full bg-black/60 text-white" aria-label="Retirer"><X className="h-4 w-4" /></button>
                </div>
              ))}
              {f.photos.length < 6 && (
                <label className="grid aspect-square cursor-pointer place-items-center rounded-xl border-2 border-dashed border-slate-300 text-center text-xs font-semibold text-slate-600">
                  <span><Camera className="mx-auto mb-1 h-6 w-6" />Ajouter</span>
                  <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { ajouterPhotos(e.target.files); e.target.value = '' }} />
                </label>
              )}
            </div>
          </div>
          <button disabled={charge} className="btn-cta w-full">{charge && <Loader2 className="h-5 w-5 animate-spin" />} {edit ? 'Enregistrer' : 'Continuer'}</button>
        </form>
      </div>
    </section>
  )
}

// ---------- Espace entreprise /mes-produits ----------
export function MesProduits() {
  const db = useDB()
  const moi = useMoi()
  const nav = useNavigate()
  const liste = produitsDe(db, moi.id)
  const action = async (fn, msg) => { try { await fn(); if (msg) toast(msg) } catch (e) { toast(e.message, 'err') } }
  return (
    <section className="bg-slate-50 pb-16">
      <div className="container-x max-w-3xl pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h1 className="text-2xl font-extrabold">Mes produits et services</h1><p className="text-slate-600">Vends ce que ton entreprise produit ou propose.</p></div>
          <Link to="/produits/publier" className="btn-cta"><Plus className="h-5 w-5" /> Nouvelle annonce</Link>
        </div>
        <div className="mt-5 space-y-3">
          {!liste.length && <Vide titre="Aucune annonce" texte="Ta première annonce est offerte." action={{ to: '/produits/publier', label: 'Proposer un produit ou un service' }} />}
          {liste.map((p) => (
            <div key={p.id} className="card flex gap-3 p-3">
              <ImageStockee cle={p.photos?.[0]} alt="" className="h-20 w-20 shrink-0 rounded-xl" fallbackText={p.titre} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2"><span className={`chip ${STATUTS[p.statut]?.cls}`}>{STATUTS[p.statut]?.label || p.statut}</span>{p.expireLe && p.statut === 'publiee' && <span className="text-xs text-slate-500">jusqu’au {dateCourte(p.expireLe)}</span>}</div>
                <Link to={`/produit/${p.id}`} className="mt-1 block truncate font-extrabold">{p.titre}</Link>
                <p className="text-sm"><Prix p={p} /></p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {p.statut === 'attente_paiement' && <Link to={`/paiement?objet=produit&ref=${p.id}`} className="btn-cta !px-3 !py-1.5 text-sm">Publier</Link>}
                  {p.statut === 'publiee' && <PartagerPublication type="produit" id={p.id} petit={false} message={MESSAGES_PARTAGE.entreprise} />}
                  {p.statut === 'publiee' && <button onClick={() => action(() => changerStatutProduit(p.id, 'pause'), 'Annonce en pause')} className="btn-ghost !px-3 !py-1.5 text-sm"><Pause className="h-4 w-4" /> Pause</button>}
                  {p.statut === 'pause' && <button onClick={() => action(() => changerStatutProduit(p.id, 'publiee'), 'Annonce remise en ligne')} className="btn-ghost !px-3 !py-1.5 text-sm"><Play className="h-4 w-4" /> Remettre en ligne</button>}
                  {p.statut === 'expiree' && <button onClick={() => action(async () => { const c = await republierProduit(p.id); nav(`/paiement?objet=produit&ref=${c.id}`) })} className="btn-ghost !px-3 !py-1.5 text-sm"><RefreshCw className="h-4 w-4" /> Republier</button>}
                  {!['retiree', 'cassee'].includes(p.statut) && <Link to={`/produits/publier?edit=${p.id}`} className="btn-ghost !px-3 !py-1.5 text-sm"><Pencil className="h-4 w-4" /> Modifier</Link>}
                  {p.statut === 'attente_paiement' && !p.publieLe
                    ? <button onClick={() => window.confirm('Supprimer ce brouillon ?') && action(() => supprimerProduit(p.id), 'Brouillon supprimé')} className="btn-ghost !px-3 !py-1.5 text-sm text-rouge-700"><Trash2 className="h-4 w-4" /></button>
                    : <ActionsPublication type="produit" item={p} petit={false} />}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

// ---------- Section sur la page d'une entreprise ----------
export function SectionProduitsEntreprise({ ent }) {
  const db = useDB()
  const liste = produitsPublies(db).filter((p) => (p.entrepriseId ? p.entrepriseId === ent.id : p.entrepriseUserId === ent.id))
  if (!liste.length) return null
  return (
    <div>
      <h2 className="mb-3 flex items-center gap-2 text-lg font-extrabold"><Package className="h-5 w-5" /> Produits et services ({liste.length})</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">{liste.map((p) => <ProduitCard key={p.id} p={p} />)}</div>
    </div>
  )
}

// ---------- Bloc de l'accueil ----------
export function BlocProduitsAccueil() {
  const db = useDB()
  const liste = produitsPublies(db).slice(0, 8)
  if (!liste.length) return null
  return (
    <section className="fond-nuit py-10 sm:py-14"><div className="container-x">
      <div className="entete-section mb-6">
        <div><span className="chip bg-cta-50 text-cta ring-1 ring-cta/20">✦ Achète ou loue auprès des entreprises vérifiées</span><h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">Produits et services des entreprises</h2></div>
        <Link to="/produits" className="btn-nuit shrink-0 !py-3 text-sm">Tout voir</Link>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{liste.map((p) => <ProduitCard key={p.id} p={p} />)}</div>
    </div></section>
  )
}

// ---------- Administration ----------
export function AdminProduits() {
  const db = useDB()
  const liste = (db.produits || []).slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
  const agir = async (p, r) => { try { await adminRetirerProduit(p.id, r); toast(r ? 'Annonce retirée' : 'Annonce rétablie') } catch (e) { toast(e.message, 'err') } }
  if (!liste.length) return <Vide titre="Aucune annonce de produit ou service" />
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {liste.map((p) => (
        <div key={p.id} className="card flex gap-3 p-3">
          <ImageStockee cle={p.photos?.[0]} alt="" className="h-16 w-16 shrink-0 rounded-xl" fallbackText={p.titre} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold">{p.titre}</p>
            <p className="text-sm text-slate-600">{p.entrepriseNom} · {CATEGORIES_PRODUIT[p.categorie]} · {p.statut}{p.retireAdmin ? ' · retirée' : ''}</p>
            <div className="mt-2 flex gap-2">
              <Link to={`/produit/${p.id}`} className="btn-ghost !px-3 !py-1 text-sm">Voir</Link>
              <button onClick={() => agir(p, !p.retireAdmin)} className="btn-ghost !px-3 !py-1 text-sm">{p.retireAdmin ? 'Rétablir' : 'Retirer'}</button>
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}
