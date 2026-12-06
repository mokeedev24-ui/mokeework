import { Link } from 'react-router-dom'
import { SearchX } from 'lucide-react'

export default function NotFound() {
  return (
    <section className="bg-slate-50 py-20">
      <div className="container-x max-w-md text-center">
        <SearchX className="mx-auto h-16 w-16 text-slate-300" />
        <h1 className="mt-4 text-3xl font-extrabold">Page introuvable</h1>
        <p className="mt-2 text-slate-600">Cette page n'existe pas ou a été déplacée.</p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <Link to="/artisans" className="btn-cta">Trouver un artisan</Link>
          <Link to="/emplois" className="btn-ghost">Trouver un emploi</Link>
        </div>
      </div>
    </section>
  )
}
