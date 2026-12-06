import { ListeNotifs } from '../components/NotificationBell'
import { marquerNotifsLues } from '../services/api'

export default function Notifications() {
  return (
    <section className="min-h-[60vh] bg-slate-50 pb-16">
      <div className="bg-night py-8 text-white"><div className="container-x max-w-2xl"><h1 className="text-3xl font-extrabold tracking-tight">Notifications</h1></div></div>
      <div className="container-x mt-6 max-w-2xl">
        <div className="mb-3 text-right"><button onClick={marquerNotifsLues} className="text-sm font-semibold text-night-600">Tout marquer comme lu</button></div>
        <div className="card overflow-hidden"><ListeNotifs /></div>
      </div>
    </section>
  )
}
