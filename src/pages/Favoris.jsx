import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import ArtisanCard from '../components/ArtisanCard'
import JobCard from '../components/JobCard'
import ApplyModal from '../components/ApplyModal'
import { Onglets, Vide } from '../components/ui'
import { useDB, useMoi } from '../services/db'
import { artisansVisibles, emploisPublies, cleFavoris } from '../services/selectors'

export default function Favoris() {
  const db = useDB()
  const moi = useMoi()
  const [params] = useSearchParams()
  const [onglet, setOnglet] = useState(params.get('onglet') === 'emplois' || moi?.role === 'candidat' ? 'emplois' : 'artisans')
  const [job, setJob] = useState(null)
  const k = cleFavoris(moi)
  const idsA = (db.favoris[k] || []).map(String)
  const idsE = (db.favorisEmplois[k] || []).map(String)
  const artisans = artisansVisibles(db, moi?.id).filter((a) => idsA.includes(String(a.id)))
  const emplois = emploisPublies(db).filter((e) => idsE.includes(String(e.id)))
  return (
    <section className="min-h-[60vh] bg-slate-50 pb-16">
      <div className="bg-night py-8 text-white"><div className="container-x"><h1 className="text-3xl font-extrabold tracking-tight">Mes favoris</h1><p className="text-slate-300">Les artisans et offres que tu as gardés avec le cœur ♥</p></div></div>
      <div className="container-x mt-6 space-y-5">
        {!moi && <p className="rounded-xl bg-sky-50 p-3 text-sm text-sky-800">Tes favoris sont gardés sur ce téléphone. <Link to="/bienvenue?suite=/favoris" className="font-bold underline">Connecte-toi</Link> pour les retrouver partout.</p>}
        <Onglets actif={onglet} onChange={setOnglet} items={[{ id: 'artisans', label: `Artisans (${artisans.length})` }, { id: 'emplois', label: `Offres d'emploi (${emplois.length})` }]} />
        {onglet === 'artisans' && (artisans.length ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{artisans.map((a) => <ArtisanCard key={a.id} a={a} full />)}</div>
        ) : <Vide titre="Aucun artisan en favori" texte="Touche le cœur sur un profil pour le garder ici." action={{ to: '/artisans', label: 'Voir les artisans' }} />)}
        {onglet === 'emplois' && (emplois.length ? (
          <div className="grid gap-5 md:grid-cols-2">{emplois.map((e) => <JobCard key={e.id} e={e} onApply={setJob} detailed />)}</div>
        ) : <Vide titre="Aucune offre sauvegardée" texte="Touche le cœur sur une offre pour la retrouver ici." action={{ to: '/emplois', label: 'Voir les offres' }} />)}
      </div>
      {job && <ApplyModal job={job} onClose={() => setJob(null)} />}
    </section>
  )
}
