import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, ClipboardList, MessageCircle, Briefcase, CreditCard, Star, BadgeCheck, BellRing } from 'lucide-react'
import { useDB, useMoi } from '../services/db'
import { notifsNonLues } from '../services/selectors'
import { marquerNotifsLues, marquerNotifLue } from '../services/api'
import { dateHeure } from './ui'

const ICONES = { demande: ClipboardList, message: MessageCircle, candidature: Briefcase, paiement: CreditCard, avis: Star, verification: BadgeCheck, alerte: BellRing }

export function ListeNotifs({ onClic }) {
  const db = useDB()
  const moi = useMoi()
  const nav = useNavigate()
  const liste = db.notifications.filter((n) => n.userId === moi?.id).slice(0, 40)
  if (!liste.length) return <p className="p-6 text-center text-sm text-slate-600">Aucune notification pour le moment.</p>
  return (
    <ul className="divide-y divide-slate-100">
      {liste.map((n) => {
        const Icon = ICONES[n.type] || Bell
        return (
          <li key={n.id}>
            <button onClick={() => { marquerNotifLue(n.id); onClic?.(); if (n.lien) nav(n.lien) }}
              className={`flex w-full gap-3 p-3 text-left hover:bg-slate-50 ${n.lu ? '' : 'bg-brand-50/60'}`}>
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-night/5 text-night"><Icon className="h-4 w-4" /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold">{n.titre}</span>
                <span className="block text-sm text-slate-600">{n.texte}</span>
                <span className="text-xs text-slate-400">{dateHeure(n.at)}</span>
              </span>
              {!n.lu && <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-rouge" />}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

export default function NotificationBell() {
  const db = useDB()
  const moi = useMoi()
  const [ouvert, setOuvert] = useState(false)
  const ref = useRef(null)
  const n = moi ? notifsNonLues(db, moi.id) : 0
  useEffect(() => {
    if (!ouvert) return
    const f = (e) => !ref.current?.contains(e.target) && setOuvert(false)
    document.addEventListener('pointerdown', f)
    return () => document.removeEventListener('pointerdown', f)
  }, [ouvert])
  if (!moi) return null
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOuvert(!ouvert)} className="relative grid h-11 w-9 place-items-center rounded-xl text-white hover:bg-white/10 sm:w-11" aria-label={`Notifications${n ? ` (${n} nouvelles)` : ''}`}>
        <Bell className="h-5 w-5" />
        {n > 0 && <span className="absolute right-0 top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-rouge px-1 text-[11px] font-bold">{n > 9 ? '9+' : n}</span>}
      </button>
      {ouvert && (
        <div className="fixed inset-x-2 top-16 z-50 overflow-hidden rounded-2xl bg-white text-night shadow-2xl ring-1 ring-slate-200 sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-96">
          <div className="flex items-center justify-between border-b border-slate-100 p-3">
            <p className="font-extrabold">Notifications</p>
            {n > 0 && <button onClick={marquerNotifsLues} className="text-sm font-semibold text-night-600">Tout marquer lu</button>}
          </div>
          <div className="max-h-[70vh] overflow-y-auto"><ListeNotifs onClic={() => setOuvert(false)} /></div>
        </div>
      )}
    </div>
  )
}
