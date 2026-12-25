import { Trash2, UserX, Check, X } from 'lucide-react'
import { useDB } from '../services/db'
import { Vide, dateHeure, toast } from '../components/ui'
import { adminDeciderSuppressionPublication, adminDeciderSuppressionCompte, LIBELLES_PUBLICATION } from '../services/api'

const COLS = { offre: 'emploisCustom', formation: 'formations', produit: 'produits', metier: 'artisansCustom' }

// Demandes de suppression (comptes et publications) : rien n'est supprimé sans l'accord de l'administrateur
export default function AdminSuppressions() {
  const db = useDB()
  const comptes = db.users.filter((u) => u.suppressionDemandee)
  const pubs = Object.entries(COLS).flatMap(([type, col]) => (db[col] || []).filter((x) => x.suppressionDemandee).map((x) => ({ type, x })))
  const agir = async (fn, msg) => { if (!window.confirm(msg.question)) return; try { await fn(); toast(msg.ok) } catch (e) { toast(e.message, 'err') } }
  if (!comptes.length && !pubs.length) return <Vide titre="Aucune demande de suppression" texte="Les comptes et les publications ne peuvent pas être supprimés sans ton accord." />
  return (
    <div className="space-y-6">
      {comptes.length > 0 && (
        <div>
          <h2 className="mb-3 flex items-center gap-2 text-lg font-extrabold"><UserX className="h-5 w-5" /> Comptes ({comptes.length})</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {comptes.map((u) => (
              <div key={u.id} className="card p-4">
                <p className="font-bold">{u.nom} <span className="text-sm font-normal text-slate-500">· {u.role} · {u.email || u.telephone}</span></p>
                <p className="text-xs text-slate-500">Demandé le {dateHeure(u.suppressionDemandee.at)}</p>
                {u.suppressionDemandee.raison && <p className="mt-2 text-sm text-slate-700">« {u.suppressionDemandee.raison} »</p>}
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button onClick={() => agir(() => adminDeciderSuppressionCompte(u.id, true), { question: `Supprimer définitivement le compte de ${u.nom} et toutes ses publications ?`, ok: 'Compte supprimé' })} className="btn bg-rouge text-white"><Check className="h-4 w-4" /> Supprimer</button>
                  <button onClick={() => agir(() => adminDeciderSuppressionCompte(u.id, false), { question: `Refuser et garder le compte de ${u.nom} ?`, ok: 'Demande refusée' })} className="btn-ghost"><X className="h-4 w-4" /> Garder</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {pubs.length > 0 && (
        <div>
          <h2 className="mb-3 flex items-center gap-2 text-lg font-extrabold"><Trash2 className="h-5 w-5" /> Publications ({pubs.length})</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {pubs.map(({ type, x }) => (
              <div key={`${type}-${x.id}`} className="card p-4">
                <p className="text-xs font-bold uppercase text-slate-500">{LIBELLES_PUBLICATION[type]}</p>
                <p className="font-bold">{x.titre || x.metier}</p>
                <p className="text-xs text-slate-500">Par {x.suppressionDemandee.userNom || '—'} · le {dateHeure(x.suppressionDemandee.at)} · statut : {x.statut}</p>
                {x.suppressionDemandee.raison && <p className="mt-2 text-sm text-slate-700">« {x.suppressionDemandee.raison} »</p>}
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button onClick={() => agir(() => adminDeciderSuppressionPublication(type, x.id, true), { question: 'Supprimer définitivement cette publication ?', ok: 'Publication supprimée' })} className="btn bg-rouge text-white"><Check className="h-4 w-4" /> Supprimer</button>
                  <button onClick={() => agir(() => adminDeciderSuppressionPublication(type, x.id, false), { question: 'Refuser la suppression ?', ok: 'Demande refusée' })} className="btn-ghost"><X className="h-4 w-4" /> Refuser</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
