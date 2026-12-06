// Petits éléments d'interface réutilisables (ajoutés pour les comptes, demandes, paiements…)
import { useEffect, useState } from 'react'
import { Navigate, useLocation, Link } from 'react-router-dom'
import { X, Crown, Inbox } from 'lucide-react'
import { useMoi } from '../services/db'

// ---------- Toast ----------
let pousser = null
export function toast(texte, type = 'ok') { pousser?.({ texte, type, id: Math.random() }) }
export function ToastHost() {
  const [items, setItems] = useState([])
  useEffect(() => {
    pousser = (t) => { setItems((l) => [...l, t]); setTimeout(() => setItems((l) => l.filter((x) => x.id !== t.id)), 3200) }
    return () => { pousser = null }
  }, [])
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[70] flex flex-col items-center gap-2 px-4" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={`pointer-events-auto max-w-sm rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-lg ${t.type === 'err' ? 'bg-rouge' : 'bg-night'}`}>{t.texte}</div>
      ))}
    </div>
  )
}

// ---------- Fenêtre (bottom-sheet sur téléphone) ----------
export function Modal({ titre, onClose, children, large }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', k)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = '' }
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-night-950/60 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose} role="dialog" aria-modal="true">
      <div className={`max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl sm:p-7 ${large ? 'sm:max-w-2xl' : 'sm:max-w-lg'}`} onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 className="text-lg font-extrabold leading-snug">{titre}</h2>
          <button onClick={onClose} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl hover:bg-slate-100" aria-label="Fermer"><X className="h-5 w-5" /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Badge({ s, map }) {
  const x = map[s] || { label: s, cls: 'bg-slate-100 text-slate-600' }
  return <span className={`chip ${x.cls}`}>{x.label}</span>
}

// Badge doré Premium
export function PremiumBadge({ className = '' }) {
  return (
    <span className={`chip bg-gradient-to-r from-amber-300 to-yellow-500 text-amber-950 shadow ${className}`}>
      <Crown className="h-3.5 w-3.5" /> Premium
    </span>
  )
}

export function Vide({ titre, texte, action }) {
  return (
    <div className="rounded-2xl bg-white p-8 text-center ring-1 ring-slate-200">
      <Inbox className="mx-auto h-10 w-10 text-slate-300" />
      <p className="mt-3 font-bold">{titre}</p>
      {texte && <p className="mt-1 text-sm text-slate-600">{texte}</p>}
      {action && <Link to={action.to} className="btn-cta mt-4">{action.label}</Link>}
    </div>
  )
}

// Protège une page : redirige vers /connexion puis revient
export function Protege({ children, roles }) {
  const moi = useMoi()
  const loc = useLocation()
  if (!moi) return <Navigate to={`/bienvenue?suite=${encodeURIComponent(loc.pathname + loc.search)}`} replace />
  if (roles && !roles.includes(moi.role)) return <Navigate to="/compte" replace />
  return children
}

export const dateHeure = (t) => new Date(t).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
export const dateCourte = (t) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
export const heure = (t) => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

export function Onglets({ items, actif, onChange }) {
  return (
    <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0" role="tablist">
      {items.map((t) => (
        <button key={t.id} role="tab" aria-selected={actif === t.id} onClick={() => onChange(t.id)}
          className={`relative shrink-0 rounded-full px-4 py-2 text-sm font-bold transition ${actif === t.id ? 'bg-night text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}>
          {t.label}
          {t.n > 0 && <span className="ml-1.5 rounded-full bg-rouge px-1.5 text-[11px] text-white">{t.n}</span>}
        </button>
      ))}
    </div>
  )
}

export function Avatar({ user, photo, nom, className = 'h-10 w-10 text-sm' }) {
  const p = photo ?? user?.photo
  const n = nom ?? user?.nom ?? '?'
  if (p) return <img src={p} alt="" className={`shrink-0 rounded-full object-cover ${className}`} />
  const ini = n.split(/\s+/).slice(0, 2).map((m) => m[0]).join('').toUpperCase()
  return <span className={`grid shrink-0 place-items-center rounded-full bg-night-700 font-bold text-white ${className}`}>{ini}</span>
}
