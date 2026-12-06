import { useState, useEffect } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Menu, X, Plus, UserRound } from 'lucide-react'
import Logo from './Logo'
import NotificationBell from './NotificationBell'
import { Avatar } from './ui'
import { useMoi, useDB } from '../services/db'
import { messagesNonLus } from '../services/selectors'

const NAV = [
  { to: '/artisans', label: 'Artisans' },
  { to: '/emplois', label: 'Emplois' },
  { to: '/a-propos', label: 'À propos' },
  { to: '/contact', label: 'Contact' },
]

export default function Header() {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  useEffect(() => setOpen(false), [pathname])
  const moi = useMoi()
  const db = useDB()
  const nMsg = moi ? messagesNonLus(db, moi.id) : 0
  // Liens supplémentaires (compte, favoris, messages…)
  const PLUS = moi
    ? [{ to: '/compte', label: 'Mon tableau de bord' }, { to: '/messages', label: `Messages${nMsg ? ` (${nMsg})` : ''}` }, { to: '/favoris', label: 'Mes favoris' }, { to: '/paiements', label: 'Mes paiements' }, { to: '/notifications', label: 'Notifications' }, { to: '/securite', label: 'Éviter les arnaques' }]
    : [{ to: '/connexion', label: 'Connexion / Inscription' }, { to: '/favoris', label: 'Mes favoris' }, { to: '/securite', label: 'Éviter les arnaques' }]
  const compte = (
    <Link to={moi ? '/compte' : '/connexion'} className="relative grid h-11 w-9 place-items-center rounded-xl text-white hover:bg-white/10 sm:w-11" aria-label={moi ? 'Mon compte' : 'Connexion'}>
      {moi ? <Avatar user={moi} className="h-8 w-8 text-xs ring-2 ring-white/20" /> : <UserRound className="h-5 w-5" />}
      {nMsg > 0 && <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-rouge ring-2 ring-night" />}
    </Link>
  )

  return (
    <header className="sticky top-0 z-40 bg-night/95 backdrop-blur supports-[backdrop-filter]:bg-night/85">
      <div className="container-x flex h-16 items-center justify-between gap-2 sm:gap-4">
        <Link to="/" aria-label="MokeeWork, accueil"><Logo /></Link>
        <nav className="hidden items-center gap-1 md:flex">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} className={({ isActive }) => `rounded-lg px-3 py-2 text-sm font-semibold transition ${isActive ? 'bg-white/10 text-white' : 'text-slate-300 hover:text-white'}`}>
              {n.label}
            </NavLink>
          ))}
          <NotificationBell />
          {compte}
          <Link to="/publier" className="btn-cta ml-3 !py-2.5 text-sm"><Plus className="h-4 w-4" /> Publier</Link>
        </nav>
        <div className="flex items-center gap-0.5 md:hidden">
          <NotificationBell />
          {/* très petits écrans : le compte reste accessible dans le menu ☰ */}
          <span className="max-[379px]:hidden">{compte}</span>
          <Link to="/publier" className="btn-cta ml-1 !px-3 !py-2 text-sm">Publier</Link>
          <button onClick={() => setOpen(!open)} className="grid h-11 w-10 place-items-center rounded-xl text-white hover:bg-white/10" aria-label={open ? 'Fermer le menu' : 'Ouvrir le menu'} aria-expanded={open}>
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      {open && (
        <nav className="border-t border-white/10 bg-night md:hidden">
          <div className="container-x flex flex-col py-2">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} className={({ isActive }) => `rounded-lg px-3 py-3 text-base font-semibold ${isActive ? 'text-white' : 'text-slate-300'}`}>
                {n.label}
              </NavLink>
            ))}
            <div className="my-1 border-t border-white/10" />
            {PLUS.map((n) => (
              <NavLink key={n.to} to={n.to} className={({ isActive }) => `rounded-lg px-3 py-3 text-base font-semibold ${isActive ? 'text-white' : 'text-slate-300'}`}>
                {n.label}
              </NavLink>
            ))}
          </div>
        </nav>
      )}
    </header>
  )
}
