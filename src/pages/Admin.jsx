import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Lock, Users, Hammer, Building2, ClipboardList, Wallet, Flag, BadgeCheck, Ban, Check, X, Crown, Search, RotateCcw, Eye } from 'lucide-react'
import { Badge, Onglets, Modal, Vide, toast, dateHeure, PremiumBadge } from '../components/ui'
import Img from '../components/Img'
import { useDB, reinitialiser } from '../services/db'
import { tousLesArtisans, trouverArtisan, STATUTS_DEMANDE, STATUTS_PAIEMENT, METHODES } from '../services/selectors'
import { adminVerifierArtisan, adminBannirUtilisateur, adminTraiterSignalement, confirmerPaiement, refuserPaiement, afficherTel } from '../services/api'
import { norm } from '../lib/utils'
import { formatMontant, versCDF, taux as lireTaux } from '../lib/monnaie'
import { adminDefinirTaux, adminRetirerRealisation, adminVerifierEntreprise } from '../services/api'
import { ImageStockee } from '../components/Realisations'
import { ADMIN_PIN, DEMO_MODE } from '../config'

// Page cachée : aucun lien sur le site. Accès : mokeework.com/admin + code.
export default function Admin() {
  const [ok, setOk] = useState(() => { try { return sessionStorage.getItem('mw_admin') === '1' } catch { return false } })
  const [pin, setPin] = useState('')
  if (!ok) {
    return (
      <section className="min-h-[70vh] bg-night py-16">
        <form className="card mx-auto max-w-sm space-y-4 p-6" onSubmit={(e) => {
          e.preventDefault()
          if (pin === ADMIN_PIN) { try { sessionStorage.setItem('mw_admin', '1') } catch { /* */ } setOk(true) } else toast('Code incorrect', 'err')
        }}>
          <Lock className="h-8 w-8 text-night" />
          <h1 className="text-2xl font-extrabold">Administration</h1>
          <input value={pin} onChange={(e) => setPin(e.target.value)} type="password" inputMode="numeric" autoFocus className="field text-center text-2xl tracking-[.5em]" aria-label="Code admin" />
          <button className="btn-cta w-full">Entrer</button>
        </form>
      </section>
    )
  }
  return <Tableau />
}

function Tableau() {
  const db = useDB()
  const [onglet, setOnglet] = useState('artisans')
  const [q, setQ] = useState('')
  const [docs, setDocs] = useState(null)
  const artisans = tousLesArtisans(db)
  const users = db.users
  const payes = db.paiements.filter((p) => p.statut === 'confirme')
  const enAttenteVerif = artisans.filter((a) => a.documentsOk && !a.verifie && !a.banni)
  const paiementsAttente = db.paiements.filter((p) => p.statut === 'en_attente')
  const signalNouveaux = db.signalements.filter((s) => s.statut === 'nouveau')
  const filtre = (t) => !q || norm(t).includes(norm(q))

  const stats = [
    { icon: Hammer, label: 'Artisans', v: artisans.length, sous: `${artisans.filter((a) => a.premium).length} Premium · ${artisans.filter((a) => a.verifie).length} vérifiés` },
    { icon: Building2, label: 'Entreprises', v: users.filter((u) => u.role === 'entreprise').length, sous: `${users.filter((u) => u.role === 'client').length} clients` },
    { icon: ClipboardList, label: 'Commandes', v: db.demandes.length, sous: `${db.demandes.filter((d) => d.statut === 'terminee').length} terminées` },
    { icon: Wallet, label: 'Paiements', v: formatMontant(payes.reduce((s, p) => s + versCDF(p.montant, p.devise || 'CDF', lireTaux(db)), 0), 'CDF'), sous: `${payes.length} confirmés · ${paiementsAttente.length} en attente` },
  ]

  return (
    <section className="min-h-[70vh] bg-slate-50 pb-16">
      <div className="bg-night py-8 text-white">
        <div className="container-x flex flex-wrap items-center justify-between gap-3">
          <div><h1 className="text-3xl font-extrabold tracking-tight">Administration</h1><p className="text-slate-300">Tableau de contrôle MokeeWork</p></div>
          <button onClick={() => { try { sessionStorage.removeItem('mw_admin') } catch { /* */ } location.reload() }} className="btn !bg-white/10 text-white ring-1 ring-white/20">Quitter</button>
        </div>
      </div>
      <div className="container-x mt-6 space-y-5">
        {DEMO_MODE && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Données locales : cette page voit les comptes et paiements enregistrés dans ce navigateur. Avec l'API serveur, elle verra tout le monde.</p>}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="card p-4"><s.icon className="h-5 w-5 text-brand" /><p className="mt-2 text-2xl font-extrabold">{s.v}</p><p className="text-sm font-bold">{s.label}</p><p className="text-xs text-slate-600">{s.sous}</p></div>
          ))}
        </div>
        <Onglets actif={onglet} onChange={setOnglet} items={[
          { id: 'artisans', label: 'Artisans', n: enAttenteVerif.length },
          { id: 'paiements', label: 'Paiements', n: paiementsAttente.length },
          { id: 'signalements', label: 'Signalements', n: signalNouveaux.length },
          { id: 'users', label: 'Comptes' },
          { id: 'commandes', label: 'Commandes' },
          { id: 'reglages', label: 'Réglages' },
        ]} />
        {['artisans', 'users'].includes(onglet) && (
          <label className="flex items-center gap-2 rounded-xl bg-white px-3 ring-1 ring-slate-200 sm:max-w-sm"><Search className="h-4 w-4 text-slate-400" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom, métier, téléphone…" className="h-11 w-full bg-transparent outline-none" /></label>
        )}

        {onglet === 'artisans' && (
          <ul className="space-y-2">
            {artisans.filter((a) => filtre(`${a.nom} ${a.metier} ${a.quartier} ${a.telephone}`)).sort((x, y) => Number(y.documentsOk && !y.verifie) - Number(x.documentsOk && !x.verifie)).map((a) => (
              <li key={a.id} className={`card flex flex-wrap items-center gap-3 p-4 ${a.banni ? 'opacity-60' : ''}`}>
                <Img id={a.photo} src={a.photoData} alt="" w={100} fallbackText={a.nom} className="h-12 w-12 rounded-full" />
                <div className="min-w-0 flex-1">
                  <p className="font-bold"><Link to={`/artisan/${a.id}`} className="hover:underline">{a.nom}</Link></p>
                  <p className="text-xs text-slate-600">{a.metier} · {a.quartier} · {afficherTel(a.telephone)}</p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {a.premium ? <PremiumBadge /> : <span className="chip bg-slate-100 text-slate-600">Gratuit</span>}
                    {a.verifie ? <span className="chip bg-brand text-white"><BadgeCheck className="h-3 w-3" /> Vérifié</span> : <span className="chip bg-amber-50 text-amber-700">{a.documentsOk ? 'Documents reçus' : 'Documents manquants'}</span>}
                    {a.banni && <span className="chip bg-rouge text-white">Banni</span>}
                  </div>
                </div>
                <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                  <button onClick={() => setDocs(a)} className="btn-ghost !p-2.5" aria-label="Voir les documents et réalisations"><Eye className="h-4 w-4" /></button>
                  <button disabled={!a.documentsOk} onClick={() => { adminVerifierArtisan(a.id, !a.verifie); toast(a.verifie ? 'Badge retiré' : 'Artisan vérifié') }} className={`btn !px-3 !py-2 text-sm ${a.verifie ? 'bg-slate-100 text-slate-600' : 'bg-brand text-white'}`} title={a.documentsOk ? '' : 'Pièce d’identité + photo nécessaires'}>
                    <BadgeCheck className="h-4 w-4" /> {a.verifie ? 'Retirer' : 'Vérifier'}
                  </button>
                  {a.userId && <button onClick={() => { adminBannirUtilisateur(a.userId, !a.banni); toast(a.banni ? 'Compte réactivé' : 'Compte banni') }} className="btn-cta !px-3 !py-2 text-sm"><Ban className="h-4 w-4" /> {a.banni ? 'Réactiver' : 'Bannir'}</button>}
                </div>
              </li>
            ))}
          </ul>
        )}

        {onglet === 'paiements' && (!db.paiements.length ? <Vide titre="Aucun paiement" /> : (
          <ul className="space-y-2">
            {db.paiements.map((p) => (
              <li key={p.id} className="card flex flex-wrap items-center gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{formatMontant(p.montant, p.devise || 'CDF')} · {p.objet === 'abonnement' ? 'Premium artisan' : 'Offre d’emploi'}</p>
                  <p className="text-xs text-slate-600">{p.userNom} · {METHODES[p.methode]}{p.numero && ` (${afficherTel(p.numero)})`} · {p.reference} · {dateHeure(p.at)}</p>
                  <div className="mt-1"><Badge s={p.statut} map={STATUTS_PAIEMENT} /></div>
                </div>
                {p.statut === 'en_attente' && (
                  <div className="flex gap-2">
                    <button onClick={async () => { await confirmerPaiement(p.id); toast('Paiement confirmé, Premium/offre activé') }} className="btn bg-brand !px-3 !py-2 text-sm text-white"><Check className="h-4 w-4" /> Confirmer</button>
                    <button onClick={() => refuserPaiement(p.id)} className="btn-ghost !px-3 !py-2 text-sm"><X className="h-4 w-4" /> Refuser</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        ))}

        {onglet === 'signalements' && (!db.signalements.length ? <Vide titre="Aucun signalement" /> : (
          <ul className="space-y-2">
            {db.signalements.map((s) => {
              const a = s.cible === 'artisan' ? trouverArtisan(db, s.cibleId) : null
              return (
                <li key={s.id} className={`card p-4 ${s.statut === 'traite' ? 'opacity-60' : ''}`}>
                  <p className="font-bold"><Flag className="mr-1 inline h-4 w-4 text-rouge" />{s.raison}</p>
                  <p className="text-sm text-slate-600">Profil : {a ? <Link to={`/artisan/${a.id}`} className="font-semibold underline">{a.nom}</Link> : s.cibleId} · {dateHeure(s.at)}</p>
                  {s.details && <p className="mt-1 text-sm">« {s.details} »</p>}
                  <div className="mt-2 flex flex-wrap gap-2">
                    {s.statut === 'nouveau' && <button onClick={() => adminTraiterSignalement(s.id)} className="btn-ghost !py-2 text-sm"><Check className="h-4 w-4" /> Marquer traité</button>}
                    {a?.userId && !a.banni && <button onClick={() => { adminBannirUtilisateur(a.userId, true); adminTraiterSignalement(s.id); toast('Faux compte banni') }} className="btn-cta !py-2 text-sm"><Ban className="h-4 w-4" /> Bannir ce compte</button>}
                  </div>
                </li>
              )
            })}
          </ul>
        ))}

        {onglet === 'users' && (
          <ul className="card divide-y divide-slate-100">
            {users.filter((u) => filtre(`${u.nom} ${u.entreprise || ''} ${u.telephone} ${u.role}`)).map((u) => (
              <li key={u.id} className="flex items-center gap-3 p-3">
                <div className="min-w-0 flex-1"><p className="truncate font-semibold">{u.entreprise || u.nom} {u.banni && <span className="chip bg-rouge text-white">Banni</span>}</p><p className="text-xs text-slate-600">{u.role} · {afficherTel(u.telephone)} · {u.quartier}</p></div>
                {u.role === 'entreprise' && (
                  <button onClick={() => { adminVerifierEntreprise(u.id, !u.entrepriseVerifiee); toast(u.entrepriseVerifiee ? 'Badge retiré' : 'Entreprise vérifiée') }} disabled={!u.infosEntreprise?.rccm && !u.entrepriseVerifiee} title={u.infosEntreprise?.rccm ? `RCCM : ${u.infosEntreprise.rccm}` : 'RCCM non renseigné'}
                    className={`btn !px-3 !py-2 text-sm ${u.entrepriseVerifiee ? 'bg-slate-100' : 'bg-brand text-white'}`}><BadgeCheck className="h-4 w-4" /> {u.entrepriseVerifiee ? 'Retirer' : 'Vérifier'}</button>
                )}
                <button onClick={() => adminBannirUtilisateur(u.id, !u.banni)} className={`btn !px-3 !py-2 text-sm ${u.banni ? 'bg-slate-100' : 'bg-rouge-50 text-rouge-700'}`}>{u.banni ? 'Réactiver' : 'Bannir'}</button>
              </li>
            ))}
          </ul>
        )}

        {onglet === 'reglages' && <Reglages />}

        {onglet === 'commandes' && (!db.demandes.length ? <Vide titre="Aucune commande" /> : (
          <ul className="card divide-y divide-slate-100">
            {db.demandes.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-2 p-3">
                <div className="min-w-0 flex-1"><p className="truncate font-semibold">{d.numero} · {d.service}</p><p className="text-xs text-slate-600">{d.clientNom} → {d.artisanNom} · {dateHeure(d.createdAt)}</p></div>
                <Badge s={d.statut} map={STATUTS_DEMANDE} />
              </li>
            ))}
          </ul>
        ))}

        {DEMO_MODE && (
          <button onClick={() => { reinitialiser(); toast('Données de démonstration remises à zéro') }} className="btn-ghost"><RotateCcw className="h-4 w-4" /> Réinitialiser les données de démo</button>
        )}
      </div>
      {docs && (
        <Modal titre={`Documents de ${docs.nom}`} onClose={() => setDocs(null)}>
          <div className="grid grid-cols-2 gap-3">
            <div><p className="mb-1 text-sm font-bold">Photo</p>{docs.photoData ? <img src={docs.photoData} alt="" className="rounded-xl" /> : <p className="text-sm text-rouge">Manquante</p>}</div>
            <div><p className="mb-1 text-sm font-bold">Pièce d'identité</p>{docs.pieceIdentite ? <img src={docs.pieceIdentite} alt="" className="rounded-xl" /> : <p className="text-sm text-rouge">Manquante</p>}</div>
          </div>
          <p className="mt-3 text-sm text-slate-600">Vérifie que le visage correspond et que le nom sur la pièce est « {docs.nom} ».</p>
          <h3 className="mt-4 font-extrabold">Réalisations ({trouverArtisan(db, docs.id)?.realisations?.length || 0})</h3>
          <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {(trouverArtisan(db, docs.id)?.realisations || []).map((r) => (
              <li key={r.id} className="overflow-hidden rounded-xl ring-1 ring-slate-200">
                <ImageStockee cle={r.cle} unsplash={r.unsplash} alt={r.legende} className="aspect-square w-full" />
                <p className="truncate px-2 pt-1 text-xs font-semibold">{r.auTravail ? 'Au travail · ' : ''}{r.legende}</p>
                {!String(r.id).startsWith('g') && <button onClick={() => { adminRetirerRealisation(docs.id, r.id); toast('Photo retirée, l’artisan est prévenu') }} className="m-2 text-xs font-bold text-rouge">Retirer cette photo</button>}
              </li>
            ))}
          </ul>
        </Modal>
      )}
    </section>
  )
}

// Taux du dollar utilisé pour afficher les prix en CDF ou en USD
function Reglages() {
  const db = useDB()
  const [t, setT] = useState(String(lireTaux(db)))
  return (
    <form className="card max-w-md space-y-3 p-5" onSubmit={async (e) => {
      e.preventDefault()
      try { await adminDefinirTaux(t); toast('Taux enregistré : tous les prix sont recalculés.') } catch (x) { toast(x.message, 'err') }
    }}>
      <h2 className="text-lg font-extrabold">Taux du dollar</h2>
      <label className="block">
        <span className="label">1 $ (USD) = … CDF</span>
        <input value={t} onChange={(e) => setT(e.target.value)} inputMode="decimal" className="field text-lg font-bold" />
      </label>
      <p className="text-sm text-slate-600">Sert à convertir tous les prix, salaires et tarifs entre francs et dollars. Mets-le à jour régulièrement (taux indicatif de la BCC ou du marché).
        {db.parametres?.majLe && <> Dernière mise à jour : {dateHeure(db.parametres.majLe)}.</>}</p>
      <p className="text-sm">Tarifs actuels : Premium artisan {formatMontant(5, 'USD')} ≈ {formatMontant(Math.round(5 * lireTaux(db) / 50) * 50, 'CDF')} · Offre {formatMontant(10, 'USD')} ≈ {formatMontant(Math.round(10 * lireTaux(db) / 50) * 50, 'CDF')}</p>
      <button className="btn-cta w-full">Enregistrer le taux</button>
    </form>
  )
}
