import { useEffect, useState } from 'react'
import { Loader2, RefreshCw, Upload, AlertTriangle } from 'lucide-react'
import { Vide, dateHeure, toast } from '../components/ui'
import { journalRefus, publierParAdmin, synchroniserMaintenant, SYNC_ACTIF } from '../services/sync'

const NOMS = { artisansCustom: 'Métier d’artisan', emploisCustom: 'Offre d’emploi', produits: 'Produit / service', formations: 'Formation', paiements: 'Paiement', users: 'Compte', entreprises: 'Entreprise' }
const PUBLIABLES = ['artisansCustom', 'emploisCustom', 'produits', 'formations']

// Journal du serveur : ce qu'il a refusé et pourquoi ; l'admin peut mettre en ligne une publication bloquée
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
