import { usePeutContacterMokeeWork } from '../lib/compte'
import { useMemo, useState, useEffect } from 'react'
import { useSearchParams, Link, useNavigate } from 'react-router-dom'
import { Search, X, SlidersHorizontal, SearchX, Bell, BellPlus } from 'lucide-react'
import { useDB, useMoi } from '../services/db'
import { emploisPublies } from '../services/selectors'
import { creerAlerte, sauverRecherche } from '../services/api'
import { toast } from '../components/ui'
import JobCard from '../components/JobCard'
import ApplyModal from '../components/ApplyModal'
import { Pastille, Select } from './Artisans'
import { DOMAINES, TYPES_CONTRAT, QUARTIERS, FOURCHETTES_SALAIRE, libelleFourchette } from '../data/referentiels'
import { useMonnaie, formatMontant } from '../lib/monnaie'
import { TARIFS } from '../config'
import { norm, waLink } from '../lib/utils'
import { WhatsAppIcon } from '../components/Icons'
import { SITE } from '../config'

// Pour comparer un salaire journalier à un salaire mensuel (26 jours travaillés)
const mensuelBrut = (e) => (e.periode === 'jour' ? e.salaire * 26 : e.salaire)

export default function Emplois() {
  const peutMW = usePeutContacterMokeeWork()
  const [params, setParams] = useSearchParams()
  const [job, setJob] = useState(null)
  const f = {
    q: params.get('q') || '',
    domaine: params.get('domaine') || '',
    type: params.get('type') || '',
    quartier: params.get('quartier') || '',
    salaire: params.get('salaire') || '',
    tri: params.get('tri') || '',
    smin: params.get('smin') || '',
    date: params.get('date') || '',
    exp: params.get('exp') || '',
  }
  const db = useDB()
  const moi = useMoi()
  const nav = useNavigate()
  const { fmt, enCDF, saisieVersCDF, devise } = useMonnaie()
  // salaire mensuel en CDF, quelle que soit la devise de l'offre
  const mensuel = (e) => enCDF(mensuelBrut(e), e.devise)
  // Recherche gardée quand on change de page
  useEffect(() => {
    if (!params.toString() && db.rechercheEmplois) setParams(new URLSearchParams(db.rechercheEmplois), { replace: true })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { sauverRecherche('emplois', params.toString()) }, [params])

  async function alerter() {
    if (!moi) return nav(`/bienvenue?suite=${encodeURIComponent('/emplois?' + params.toString())}`)
    const criteres = { q: f.q, domaine: f.domaine, type: f.type, quartier: f.quartier }
    if (!Object.values(criteres).some(Boolean)) return toast('Choisis d’abord un domaine, un type ou un quartier.', 'err')
    try { await creerAlerte(criteres); toast('Alerte créée : on te prévient dès qu’une offre correspond.') }
    catch (e) { toast(e.message, 'err') }
  }
  const set = (k, v) => {
    const p = new URLSearchParams(params)
    v ? p.set(k, v) : p.delete(k)
    setParams(p, { replace: true })
  }
  const reset = () => setParams({}, { replace: true })
  const actifs = ['q', 'domaine', 'type', 'quartier', 'salaire', 'smin', 'date', 'exp'].filter((k) => params.get(k)).length

  const resultats = useMemo(() => {
    const q = norm(f.q)
    const fourchette = FOURCHETTES_SALAIRE.find((x) => x.id === f.salaire)
    const liste = emploisPublies(db).filter((e) => {
      if (q) {
        const t = norm([e.titre, e.entreprise, e.domaine, e.description, e.lieu, ...e.competences].join(' '))
        if (!q.split(/\s+/).every((m) => t.includes(m))) return false
      }
      if (f.domaine && e.domaine !== f.domaine) return false
      if (f.type && e.type !== f.type) return false
      if (f.quartier && e.quartier !== f.quartier) return false
      if (fourchette && (mensuel(e) < fourchette.min || mensuel(e) > fourchette.max)) return false
      if (f.smin && mensuel(e) < saisieVersCDF(Number(f.smin))) return false
      if (f.date && e.joursDepuis > Number(f.date)) return false
      if (f.exp === 'sans' && e.experience > 0) return false
      if (f.exp === 'avec' && !(e.experience > 0)) return false
      return true
    })
    return liste.sort(f.tri === 'salaire' ? (a, b) => mensuel(b) - mensuel(a) : (a, b) => Number(Boolean(b.reel || b.vrai)) - Number(Boolean(a.reel || a.vrai)) || a.joursDepuis - b.joursDepuis)
  }, [f.q, f.domaine, f.type, f.quartier, f.salaire, f.tri, f.smin, f.date, f.exp, db, devise]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <section className="bg-night pb-6 pt-8 text-white sm:pt-10">
        <div className="container-x">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Offres d'emploi à Kinshasa</h1>
          <p className="mt-1 text-slate-300">Postule en 1 clic avec ton numéro WhatsApp et ton CV. C'est gratuit.</p>
          <label className="mt-6 flex items-center gap-3 rounded-xl bg-white px-4 text-night">
            <Search className="h-5 w-5 shrink-0 text-slate-400" />
            <span className="sr-only">Rechercher un poste</span>
            <input value={f.q} onChange={(e) => set('q', e.target.value)} placeholder="Poste, entreprise, compétence… (ex : comptable)" className="h-12 w-full bg-transparent outline-none placeholder:text-slate-400" />
            {f.q && <button onClick={() => set('q', '')} aria-label="Effacer" className="grid h-8 w-8 place-items-center rounded-lg hover:bg-slate-100"><X className="h-4 w-4" /></button>}
          </label>
          <div className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
            <Pastille actif={!f.type} onClick={() => set('type', '')}>Tous les contrats</Pastille>
            {TYPES_CONTRAT.map((t) => <Pastille key={t} actif={f.type === t} onClick={() => set('type', f.type === t ? '' : t)}>{t}</Pastille>)}
          </div>
        </div>
      </section>

      <section className="sticky top-16 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="container-x grid grid-cols-2 gap-2 py-3 md:grid-cols-4">
          <Select label="Domaine" value={f.domaine} onChange={(v) => set('domaine', v)} options={DOMAINES} vide="Tous les domaines" />
          <Select label="Commune" value={f.quartier} onChange={(v) => set('quartier', v)} options={QUARTIERS} vide="Toutes les communes" />
          <Select label="Salaire" value={f.salaire} onChange={(v) => set('salaire', v)} options={FOURCHETTES_SALAIRE.map((x) => ({ v: x.id, l: libelleFourchette(x, fmt) }))} vide="Tous les salaires" />
          <Select label="Trier" value={f.tri} onChange={(v) => set('tri', v)} options={[{ v: 'salaire', l: 'Meilleur salaire' }]} vide="Plus récentes" />
        </div>
      </section>

      <section className="border-b border-slate-200 bg-white">
        <div className="container-x grid grid-cols-2 gap-2 py-3 md:grid-cols-[repeat(3,minmax(0,1fr))_auto]">
          <label className="block"><span className="sr-only">Salaire minimum par mois</span>
            <input type="number" inputMode="decimal" min={0} step="any" value={f.smin} onChange={(e) => set('smin', e.target.value)} className="field !h-11 !py-2 text-sm" placeholder={`Salaire min. / mois (${devise === 'USD' ? '$' : 'CDF'})`} /></label>
          <Select label="Date de publication" value={f.date} onChange={(v) => set('date', v)} options={[{ v: '1', l: "Aujourd'hui / hier" }, { v: '3', l: 'Moins de 3 jours' }, { v: '7', l: 'Moins de 7 jours' }, { v: '30', l: 'Moins de 30 jours' }]} vide="Toutes les dates" />
          <Select label="Expérience" value={f.exp} onChange={(v) => set('exp', v)} options={[{ v: 'sans', l: 'Sans expérience' }, { v: 'avec', l: 'Avec expérience' }]} vide="Expérience : toutes" />
          <button onClick={alerter} className="btn-cta col-span-2 !h-11 !py-2 text-sm md:col-span-1"><BellPlus className="h-4 w-4" /> M'alerter pour ce type d'emploi</button>
        </div>
      </section>

      <section className="bg-slate-50 py-8">
        <div className="container-x">
          <div className="mb-5 flex items-center justify-between gap-3">
            <p className="text-sm text-slate-600" aria-live="polite">
              <b className="text-night">{resultats.length}</b> offre{resultats.length > 1 ? 's' : ''} disponible{resultats.length > 1 ? 's' : ''}
            </p>
            {actifs > 0 && <button onClick={reset} className="inline-flex items-center gap-1.5 text-sm font-bold text-cta"><SlidersHorizontal className="h-4 w-4" /> Effacer les filtres ({actifs})</button>}
          </div>

          {resultats.length ? (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {resultats.map((e) => <JobCard key={e.id} e={e} onApply={setJob} detailed />)}
            </div>
          ) : (
            <div className="card mx-auto max-w-md p-8 text-center">
              <SearchX className="mx-auto h-12 w-12 text-slate-300" />
              <p className="mt-3 text-lg font-bold">Aucune offre pour ces critères</p>
              <p className="mt-1 text-slate-600">Élargis ta recherche ou reviens demain : de nouvelles offres arrivent chaque jour.</p>
              <button onClick={reset} className="btn-cta mt-5">Voir toutes les offres</button>
            </div>
          )}

          <div className="mt-12 grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl bg-night p-6 text-white">
              <Bell className="h-7 w-7 text-brand" />
              <p className="mt-3 text-lg font-bold">Reçois les nouvelles offres sur WhatsApp</p>
              <p className="mt-1 text-slate-300">Envoie-nous ton domaine et ton quartier, on te prévient dès qu'une offre correspond.</p>
              {peutMW && <a href={waLink(SITE.whatsapp, "Bonjour MokeeWork, je veux recevoir les offres d'emploi. Mon domaine : ... Mon quartier : ...")} target="_blank" rel="noopener noreferrer" className="btn-wa mt-4"><WhatsAppIcon /> M'abonner aux alertes</a>}
            </div>
            <div className="rounded-2xl bg-white p-6 ring-1 ring-slate-200">
              <p className="text-lg font-bold">Tu recrutes ?</p>
              <p className="mt-1 text-slate-600">Publie ton offre et reçois les candidatures avec CV directement par e-mail et WhatsApp.</p>
              <Link to="/publier?onglet=entreprise" className="btn-cta mt-4">Publier une offre – {formatMontant(TARIFS.offreEmploi, 'USD')}</Link>
            </div>
          </div>
        </div>
      </section>
      {job && <ApplyModal job={job} onClose={() => setJob(null)} />}
    </>
  )
}
