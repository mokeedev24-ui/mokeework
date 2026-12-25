import { useMemo, useEffect, useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { Search, SlidersHorizontal, X, SearchX, LocateFixed, Loader2, ChevronDown } from 'lucide-react'
import { useDB, useMoi } from '../services/db'
import { artisansVisibles, positionReference, distanceArtisan } from '../services/selectors'
import { formatKm, maPosition, COORDS } from '../services/geo'
import { definirPosition, sauverRecherche } from '../services/api'
import { toast } from '../components/ui'
import ArtisanCard from '../components/ArtisanCard'
import { METIERS, QUARTIERS, FOURCHETTES_PRIX, libelleFourchette } from '../data/referentiels'
import { useMonnaie, formatMontant } from '../lib/monnaie'
import { TARIFS } from '../config'
import { norm } from '../lib/utils'

const TRIS = {
  pertinence: (a, b) => Number(b.populaire) - Number(a.populaire) || b.note - a.note || b.avis - a.avis,
  note: (a, b) => b.note - a.note || b.avis - a.avis,
  avis: (a, b) => b.avis - a.avis || b.note - a.note,
  prix: (a, b) => a._cdf - b._cdf,
  experience: (a, b) => b.experience - a.experience,
  proche: (a, b) => (a._km ?? 1e9) - (b._km ?? 1e9),
}

export default function Artisans() {
  // Les filtres vivent dans l'URL : on peut partager une recherche par WhatsApp
  const [params, setParams] = useSearchParams()
  const f = {
    q: params.get('q') || '',
    metier: params.get('metier') || '',
    quartier: params.get('quartier') || '',
    prix: params.get('prix') || '',
    note: params.get('note') || '',
    dispo: params.get('dispo') === '1',
    tri: params.get('tri') || 'pertinence',
    min: params.get('min') || '',
    max: params.get('max') || '',
  }
  const db = useDB()
  const moi = useMoi()
  const pos = positionReference(db, moi)
  const [plus, setPlus] = useState(Boolean(f.min || f.max))
  const { fmt, enCDF, saisieVersCDF, devise } = useMonnaie()
  const [localise, setLocalise] = useState(false)

  // La recherche est gardée même quand on change de page
  useEffect(() => {
    if (!params.toString() && db.rechercheArtisans) setParams(new URLSearchParams(db.rechercheArtisans), { replace: true })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { sauverRecherche('artisans', params.toString()) }, [params])

  async function presDeMoi() {
    setLocalise(true)
    try {
      const c = await maPosition()
      await definirPosition(c, 'gps')
      set('tri', 'proche')
      toast('Position trouvée : les artisans les plus proches sont en premier.')
    } catch (e) {
      toast(e.message, 'err')
      if (f.quartier && COORDS[f.quartier]) { await definirPosition(COORDS[f.quartier], 'quartier'); set('tri', 'proche') }
    }
    setLocalise(false)
  }
  const set = (k, v) => {
    const p = new URLSearchParams(params)
    if (v === '' || v === false || v == null) p.delete(k)
    else p.set(k, v === true ? '1' : v)
    setParams(p, { replace: true })
  }
  const reset = () => setParams({}, { replace: true })
  const actifs = ['q', 'metier', 'quartier', 'prix', 'note', 'dispo', 'min', 'max'].filter((k) => params.get(k)).length

  const resultats = useMemo(() => {
    const q = norm(f.q)
    const fourchette = FOURCHETTES_PRIX.find((x) => x.id === f.prix)
    const liste = artisansVisibles(db, moi?.id).map((a) => ({ ...a, _km: distanceArtisan(a, pos), _cdf: enCDF(a.prix, a.devise) }))
    return liste.filter((a) => {
      if (q) {
        const texte = norm([a.nom, a.metier, a.quartier, a.description, ...a.services.map((s) => s.nom)].join(' '))
        if (!q.split(/\s+/).every((mot) => texte.includes(mot))) return false
      }
      if (f.metier && a.metier !== f.metier) return false
      if (f.quartier && a.quartier !== f.quartier) return false
      if (fourchette && (a._cdf < fourchette.min || a._cdf > fourchette.max)) return false
      if (f.note && a.note < Number(f.note)) return false
      if (f.dispo && !a.disponible) return false
      if (f.min && a._cdf < saisieVersCDF(Number(f.min))) return false
      if (f.max && a._cdf > saisieVersCDF(Number(f.max))) return false
      return true
    })
      // Les profils Premium (abonnement payé) passent devant, puis le tri choisi
      .sort((a, b) => Number(Boolean(b.reel || b.vrai)) - Number(Boolean(a.reel || a.vrai)) || Number(b.premium) - Number(a.premium) || (TRIS[f.tri] || TRIS.pertinence)(a, b))
  }, [f.q, f.metier, f.quartier, f.prix, f.note, f.dispo, f.tri, f.min, f.max, db, moi, pos?.[0], pos?.[1], devise]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <section className="bg-night pb-6 pt-8 text-white sm:pt-10">
        <div className="container-x">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Annuaire des artisans</h1>
          <p className="mt-1 text-slate-300">Des professionnels vérifiés dans toutes les communes de Kinshasa.</p>

          <label className="mt-6 flex items-center gap-3 rounded-xl bg-white px-4 text-night">
            <Search className="h-5 w-5 shrink-0 text-slate-400" />
            <span className="sr-only">Rechercher</span>
            <input value={f.q} onChange={(e) => set('q', e.target.value)} placeholder="Nom, métier, service… (ex : chauffe-eau)" className="h-12 w-full bg-transparent outline-none placeholder:text-slate-400" />
            {f.q && <button onClick={() => set('q', '')} aria-label="Effacer" className="grid h-8 w-8 place-items-center rounded-lg hover:bg-slate-100"><X className="h-4 w-4" /></button>}
          </label>

          {/* Métiers en pastilles défilantes */}
          <div className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
            <Pastille actif={!f.metier} onClick={() => set('metier', '')}>Tous</Pastille>
            {METIERS.map((m) => <Pastille key={m} actif={f.metier === m} onClick={() => set('metier', f.metier === m ? '' : m)}>{m}</Pastille>)}
          </div>
        </div>
      </section>

      <section className="sticky top-16 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="container-x grid grid-cols-2 gap-2 py-3 md:grid-cols-[repeat(4,minmax(0,1fr))_auto]">
          <Select label="Commune" value={f.quartier} onChange={(v) => set('quartier', v)} options={QUARTIERS} vide="Toutes les communes" />
          <Select label="Prix" value={f.prix} onChange={(v) => set('prix', v)} options={FOURCHETTES_PRIX.map((x) => ({ v: x.id, l: libelleFourchette(x, fmt) }))} vide="Tous les prix" />
          <Select label="Note" value={f.note} onChange={(v) => set('note', v)} options={[{ v: '3', l: '3 ★ et plus' }, { v: '4', l: '4 ★ et plus' }, { v: '4.5', l: '4,5 ★ et plus' }, { v: '4.8', l: '4,8 ★ et plus' }]} vide="Toutes les notes" />
          <Select label="Trier" value={f.tri === 'pertinence' ? '' : f.tri} onChange={(v) => set('tri', v)} options={[{ v: 'note', l: 'Mieux notés' }, { v: 'avis', l: "Plus d'avis" }, { v: 'prix', l: 'Moins chers' }, { v: 'proche', l: 'Plus proches' }, { v: 'experience', l: 'Plus expérimentés' }]} vide="Recommandés" />
          <label className="col-span-2 flex h-11 cursor-pointer items-center gap-2 rounded-xl px-3 text-sm font-semibold ring-1 ring-slate-200 md:col-span-1">
            <input type="checkbox" checked={f.dispo} onChange={(e) => set('dispo', e.target.checked)} className="h-4 w-4 accent-[#10B981]" />
            Disponible aujourd'hui
          </label>
        </div>
      </section>

      <section className="border-b border-slate-200 bg-white">
        <div className="container-x flex flex-wrap items-center gap-2 py-3">
          <button onClick={presDeMoi} disabled={localise} className="btn-cta !py-2 text-sm">
            {localise ? <Loader2 className="h-4 w-4 animate-spin" /> : <LocateFixed className="h-4 w-4" />} Artisans près de moi
          </button>
          <button onClick={() => setPlus(!plus)} className="btn-ghost !py-2 text-sm" aria-expanded={plus}>
            Prix min / max <ChevronDown className={`h-4 w-4 transition ${plus ? 'rotate-180' : ''}`} />
          </button>
          {db.position && <span className="text-xs text-slate-600">Position : {db.position.source === 'gps' ? 'GPS du téléphone' : 'centre du quartier'}</span>}
        </div>
        {plus && (
          <div className="container-x grid grid-cols-2 gap-2 pb-3 sm:max-w-md">
            <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-600">Prix minimum ({devise === 'USD' ? '$' : 'CDF'})</span>
              <input type="number" inputMode="numeric" min={0} step={1000} value={f.min} onChange={(e) => set('min', e.target.value)} className="field !py-2" placeholder="0" /></label>
            <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-600">Prix maximum ({devise === 'USD' ? '$' : 'CDF'})</span>
              <input type="number" inputMode="numeric" min={0} step={1000} value={f.max} onChange={(e) => set('max', e.target.value)} className="field !py-2" placeholder="200000" /></label>
          </div>
        )}
      </section>

      <section className="bg-slate-50 py-8">
        <div className="container-x">
          <div className="mb-5 flex items-center justify-between gap-3">
            <p className="text-sm text-slate-600" aria-live="polite">
              <b className="text-night">{resultats.length}</b> artisan{resultats.length > 1 ? 's' : ''} trouvé{resultats.length > 1 ? 's' : ''}
              {f.quartier && <> à <b className="text-night">{f.quartier}</b></>}
            </p>
            {actifs > 0 && (
              <button onClick={reset} className="inline-flex items-center gap-1.5 text-sm font-bold text-cta"><SlidersHorizontal className="h-4 w-4" /> Effacer les filtres ({actifs})</button>
            )}
          </div>

          {resultats.length ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {resultats.map((a) => <ArtisanCard key={a.id} a={a} full distance={a._km != null && db.position ? formatKm(a._km) : null} />)}
            </div>
          ) : (
            <div className="card mx-auto max-w-md p-8 text-center">
              <SearchX className="mx-auto h-12 w-12 text-slate-300" />
              <p className="mt-3 text-lg font-bold">Aucun artisan ne correspond</p>
              <p className="mt-1 text-slate-600">Essaie un autre quartier ou retire un filtre. De nouveaux artisans s'inscrivent chaque semaine.</p>
              <button onClick={reset} className="btn-cta mt-5">Voir tous les artisans</button>
            </div>
          )}

          <div className="mt-12 rounded-2xl bg-white p-6 text-center ring-1 ring-slate-200 sm:p-8">
            <p className="text-lg font-bold">Tu es artisan ? Rejoins MokeeWork.</p>
            <p className="mt-1 text-slate-600">Reçois des clients de ton quartier directement sur WhatsApp.</p>
            <Link to="/publier" className="btn-cta mt-4">Publier mon profil – {formatMontant(TARIFS.artisanMensuel, 'USD')} / mois</Link>
          </div>
        </div>
      </section>
    </>
  )
}

export function Pastille({ actif, onClick, children }) {
  return (
    <button onClick={onClick} aria-pressed={actif}
      className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${actif ? 'bg-white text-night' : 'bg-white/10 text-slate-200 hover:bg-white/20'}`}>
      {children}
    </button>
  )
}

export function Select({ label, value, onChange, options, vide }) {
  return (
    <label className="block">
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}
        className={`h-11 w-full cursor-pointer rounded-xl border-0 px-3 text-sm font-semibold outline-none ring-1 transition focus:ring-2 focus:ring-night-600 ${value ? 'bg-night text-white ring-night' : 'bg-white text-night ring-slate-200'}`}>
        <option value="">{vide}</option>
        {options.map((o) => typeof o === 'string' ? <option key={o} value={o}>{o}</option> : <option key={o.v} value={o.v}>{o.l}</option>)}
      </select>
    </label>
  )
}
