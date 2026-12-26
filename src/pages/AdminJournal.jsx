import { useEffect, useState } from 'react'
import { Loader2, RefreshCw, Upload, AlertTriangle } from 'lucide-react'
import { Vide, dateHeure, toast } from '../components/ui'
import { journalRefus, publierParAdmin, synchroniserMaintenant, publicationsServeur, SYNC_ACTIF } from '../services/sync'

const NOMS = { artisansCustom: 'Métier d’artisan', emploisCustom: 'Offre d’emploi', produits: 'Produit / service', formations: 'Formation', paiements: 'Paiement', users: 'Compte', entreprises: 'Entreprise' }
const PUBLIABLES = ['artisansCustom', 'emploisCustom', 'produits', 'formations']

// Journal du serveur : ce qu'il a refusé et pourquoi ; l'admin peut mettre en ligne une publication bloquée
const EN_LIGNE = { artisansCustom: ['validee'], emploisCustom: ['publiee', 'pause', 'cloturee'], produits: ['publiee', 'pause'], formations: ['publiee', 'pause', 'terminee'] }
// Tout ce qui est réellement sur le serveur : en ligne ou bloqué, et les comptes qui n'ont encore rien envoyé
function PublicationsServeur() {
  const [r, setR] = useState(null)
  const charger = () => publicationsServeur().then(setR).catch((e) => setR({ erreur: e.message }))
  useEffect(() => { charger() }, [])
  async function publier(x) {
    try { await publierParAdmin(x.col, x.id); await synchroniserMaintenant(); toast('Publication en ligne ✔'); charger() } catch (e) { toast(e.message, 'err') }
  }
  if (!r) return <p className="text-sm text-slate-600"><Loader2 className="mr-2 inline h-4 w-4 animate-spin" />Lecture du serveur…</p>
  if (r.erreur) return <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{r.erreur}</p>
  const bloquees = r.publications.filter((x) => !(EN_LIGNE[x.col] || []).includes(x.statut))
  const sansRien = r.comptes.filter((c) => !Number(c.publications))
  return (
    <div className="card space-y-3 p-4">
      <p className="font-extrabold">Publications sur le serveur</p>
      <p className="text-sm text-slate-600">{r.publications.length - bloquees.length} en ligne · {bloquees.length} pas encore en ligne</p>
      {bloquees.map((x) => (
        <div key={x.col + x.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50 p-3">
          <div className="min-w-0"><p className="font-bold">{x.titre || NOMS[x.col]} · <span className="font-normal">{x.auteur || x.email}</span></p><p className="text-xs text-slate-600">{NOMS[x.col]} · statut : {x.statut || '—'} · {x.email}</p></div>
          {x.statut !== 'cassee' && <button onClick={() => publier(x)} className="btn-cta !px-3 !py-2 text-sm"><Upload className="h-4 w-4" /> Mettre en ligne</button>}
        </div>
      ))}
      {sansRien.length > 0 && (
        <details className="rounded-xl bg-slate-50 p-3 text-sm">
          <summary className="cursor-pointer font-bold">{sansRien.length} compte(s) sans aucune publication sur le serveur</summary>
          <p className="mt-1 text-slate-600">Leurs publications partiront toutes seules à leur prochaine ouverture de MokeeWork (connectés).</p>
          <ul className="mt-2 space-y-1">{sansRien.map((c) => <li key={c.uid}>{c.email} <span className="text-slate-500">· dernière visite {c.derniere_session ? dateHeure(c.derniere_session * 1000) : 'jamais'}</span></li>)}</ul>
        </details>
      )}
    </div>
  )
}

export default function AdminJournal() {
  const [liste, setListe] = useState(null)
  const [charge, setCharge] = useState(false)
  async function charger() {
    setCharge(true)
    try { setListe((await journalRefus()).refus || []) } catch (e) { toast(e.message, 'err'); setListe([]) }
    setCharge(false)
  }
  useEffect(() => { if (SYNC_ACTIF) charger(); else setListe([]) }, [])
  async function publier(r) {
    if (!window.confirm(`Mettre en ligne cette publication (${NOMS[r.col]}) ?`)) return
    try { await publierParAdmin(r.col, r.id); await synchroniserMaintenant(); toast('Publication en ligne ✔'); charger() } catch (e) { toast(e.message, 'err') }
  }
  if (!SYNC_ACTIF) return <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Le journal du serveur est visible sur mokeework.com.</p>
  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <p className="flex items-center gap-2 font-extrabold"><AlertTriangle className="h-5 w-5 text-amber-600" /> Journal du serveur</p>
          <p className="text-sm text-slate-600">Ce que la base de données a refusé, et pourquoi. Une publication bloquée peut être mise en ligne par toi.</p>
        </div>
        <button onClick={charger} className="btn-ghost !px-3 !py-2 text-sm">{charge ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Actualiser</button>
      </div>
      <PublicationsServeur />
      {!liste ? <p className="text-sm text-slate-600"><Loader2 className="mr-2 inline h-4 w-4 animate-spin" />Chargement…</p> : !liste.length ? <Vide titre="Aucun refus" texte="Tout ce que les utilisateurs publient est bien enregistré." /> : (
        <div className="grid gap-3 md:grid-cols-2">
          {liste.map((r) => (
            <div key={r.n} className="card p-4">
              <p className="text-xs font-bold uppercase text-slate-500">{NOMS[r.col] || r.col} · {dateHeure(r.at * 1000)}</p>
              <p className="mt-1 font-bold">{r.email || r.uid}</p>
              <p className="mt-1 text-sm text-rouge-700">{r.raison}</p>
              <p className="mt-1 text-xs text-slate-500">Sur le serveur : {r.statut_serveur || 'absent'} · id {r.id}</p>
              {PUBLIABLES.includes(r.col) && !['validee', 'publiee'].includes(r.statut_serveur) && (r.statut_serveur || r.a_donnees) && (
                <button onClick={() => publier(r)} className="btn-cta mt-3 w-full !py-2 text-sm"><Upload className="h-4 w-4" /> Mettre en ligne</button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
