// Les blocs de suivi de l'espace administrateur
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, Building2, Hammer, GraduationCap, Users, ClipboardList, BadgeCheck, Ban, Trash2, Eye, ChevronDown, ChevronUp, UserPlus, KeyRound, Loader2, Phone, Mail, ShieldAlert } from 'lucide-react'
import { Badge, Modal, Vide, toast, dateHeure, dateCourte } from '../components/ui'
import { useDB } from '../services/db'
import { entreprisesDe, STATUTS_CANDIDATURE, tousLesEmplois, entreprisePublique, etatFormation, STATUTS_FORMATION, STATUTS_INSCRIPTION } from '../services/selectors'
import { afficherTel, adminBannirUtilisateur, adminSupprimerUtilisateur, adminVerifierEntreprise, adminRetirerOffre, adminSupprimerCandidature, adminActiverAdmin, estEmailAdmin, adminRetirerFormation, adminSupprimerInscription } from '../services/api'
import { norm } from '../lib/utils'
import { BlocPartage, copierTexte } from '../components/Partage'
import { etatMokeePay, installerMokeePay, URL_WEBHOOK_MOKEEPAY } from '../lib/mokeepay'
import { useEffect } from 'react'
import { ADMINS } from '../config'

const JOUR = 86400000
const ROLES = { client: 'Cherche un artisan', candidat: 'Candidat', artisan: 'Artisan', entreprise: 'Entreprise', apprenant: 'Apprenant', formateur: 'Formateur', admin: 'Administrateur' }
const COULEURS_ROLE = { client: 'bg-sky-50 text-sky-700', candidat: 'bg-violet-50 text-violet-700', artisan: 'bg-amber-50 text-amber-800', entreprise: 'bg-night/5 text-night', apprenant: 'bg-pink-50 text-pink-700', formateur: 'bg-teal-50 text-teal-700', admin: 'bg-brand-50 text-brand-600' }

function Recherche({ q, setQ, placeholder }) {
  return <label className="flex items-center gap-2 rounded-xl bg-white px-3 ring-1 ring-slate-200 sm:max-w-sm"><Search className="h-4 w-4 text-slate-400" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} className="h-11 w-full bg-transparent outline-none" /></label>
}
const RoleChip = ({ role }) => <span className={`chip ${COULEURS_ROLE[role] || 'bg-slate-100 text-slate-600'}`}>{ROLES[role] || 'Sans espace'}</span>
const Contact = ({ u }) => (
  <p className="flex flex-wrap gap-x-3 text-xs text-slate-600">
    {u.telephone && <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" />{afficherTel(u.telephone)}</span>}
    {u.email && <span className="inline-flex items-center gap-1 break-all"><Mail className="h-3 w-3" />{u.email}</span>}
    {u.quartier && <span>{u.quartier}</span>}
    {u.createdAt && <span>Inscrit le {dateCourte(u.createdAt)}</span>}
  </p>
)

// ---------- Suspendre / supprimer ----------
export function BoutonSuspendre({ u }) {
  if (estEmailAdmin(u.email) || u.role === 'admin') return null
  return (
    <button onClick={async () => { try { await adminBannirUtilisateur(u.id, !u.banni); toast(u.banni ? 'Compte réactivé' : 'Compte suspendu : il ne peut plus se connecter') } catch (x) { toast(x.message, 'err') } }}
      className={`btn !px-3 !py-2 text-sm ${u.banni ? 'bg-slate-100 text-slate-700' : 'bg-rouge-50 text-rouge-700'}`}><Ban className="h-4 w-4" /> {u.banni ? 'Réactiver' : 'Suspendre'}</button>
  )
}
export function BoutonSupprimer({ userId, nom }) {
  const db = useDB()
  const [ouvert, setOuvert] = useState(false)
  const [mot, setMot] = useState('')
  const u = db.users.find((x) => x.id === userId)
  if (!u || estEmailAdmin(u.email) || u.role === 'admin') return null
  return (
    <>
      <button onClick={() => setOuvert(true)} className="btn bg-rouge !px-3 !py-2 text-sm text-white hover:bg-rouge-700"><Trash2 className="h-4 w-4" /> Supprimer</button>
      {ouvert && (
        <Modal titre="Supprimer ce compte" onClose={() => setOuvert(false)}>
          <div className="space-y-3">
            <p className="flex gap-2 rounded-xl bg-rouge-50 p-3 text-sm text-rouge-700"><ShieldAlert className="h-5 w-5 shrink-0" />Le compte de <b>{nom || u.entreprise || u.nom}</b> sera effacé définitivement, avec son profil, ses offres et ses candidatures. Cette action est irréversible.</p>
            <p className="text-sm text-slate-600">Pour un doute, préfère <b>Suspendre</b> : le compte est bloqué mais peut être réactivé.</p>
            <label className="block"><span className="label">Écris SUPPRIMER pour confirmer</span><input value={mot} onChange={(e) => setMot(e.target.value)} className="field" autoFocus /></label>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => setOuvert(false)} className="btn-ghost">Annuler</button>
              <button disabled={mot.trim().toUpperCase() !== 'SUPPRIMER'} onClick={async () => { try { await adminSupprimerUtilisateur(userId); toast('Compte supprimé'); setOuvert(false) } catch (x) { toast(x.message, 'err') } }} className="btn bg-rouge text-white disabled:opacity-40"><Trash2 className="h-4 w-4" /> Supprimer</button>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}

// ---------- Vue générale : inscriptions ----------
export function Inscriptions({ ouvrir }) {
  const db = useDB()
  const now = Date.now()
  const vrais = db.users.filter((u) => u.role !== 'admin')
  const recents = [...vrais].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
  const semaine = vrais.filter((u) => (u.createdAt || 0) > now - 7 * JOUR && !u.demo)
  const offres = tousLesEmplois(db)
  const blocs = [
    { id: 'entreprises', icon: Building2, label: 'Entreprises', v: vrais.filter((u) => u.role === 'entreprise').length, sous: `${offres.filter((e) => e.statut === 'publiee').length} offres en ligne` },
    { id: 'artisans', icon: Hammer, label: 'Artisans', v: vrais.filter((u) => u.role === 'artisan').length, sous: `${db.demandes.length} demandes de travaux` },
    { id: 'candidats', icon: GraduationCap, label: 'Candidats', v: vrais.filter((u) => u.role === 'candidat').length, sous: 'cherchent un emploi' },
    { id: 'formations', icon: GraduationCap, label: 'Formations', v: (db.formations || []).filter((f) => f.statut === 'publiee').length, sous: `${vrais.filter((u) => u.role === 'formateur').length} formateurs · ${(db.inscriptionsFormation || []).length} inscrits` },
    { id: 'candidatures', icon: ClipboardList, label: 'Candidatures', v: db.candidatures.length, sous: `${db.candidatures.filter((c) => c.statut === 'engage').length} engagés` },
    { id: 'users', icon: Users, label: 'Utilisateurs', v: vrais.length, sous: `${vrais.filter((u) => u.banni).length} suspendus` },
  ]
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {blocs.map((b) => (
          <button key={b.id} onClick={() => ouvrir(b.id)} className="card p-4 text-left transition hover:ring-2 hover:ring-cta/40">
            <b.icon className="h-5 w-5 text-cta" /><p className="mt-2 text-2xl font-extrabold">{b.v}</p><p className="text-sm font-bold">{b.label}</p><p className="text-xs text-slate-600">{b.sous}</p>
          </button>
        ))}
      </div>
      <div className="card p-5">
        <p className="flex items-center gap-2 font-extrabold"><UserPlus className="h-5 w-5 text-brand" /> Dernières inscriptions <span className="chip bg-brand-50 text-brand-600">{semaine.length} cette semaine</span></p>
        <ul className="mt-3 divide-y divide-slate-100">
          {recents.slice(0, 15).map((u) => (
            <li key={u.id} className="flex flex-wrap items-center gap-2 py-2.5">
              <div className="min-w-0 flex-1"><p className="truncate font-semibold">{u.entreprise || u.nom || '(nom non renseigné)'} {u.banni && <span className="chip bg-rouge text-white">Suspendu</span>}</p><Contact u={u} /></div>
              <RoleChip role={u.role} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

// ---------- 1. Suivre les entreprises ----------
export function BlocEntreprises() {
  const db = useDB()
  const [q, setQ] = useState('')
  const [ouvert, setOuvert] = useState(null)
  const toutes = tousLesEmplois(db)
  const liste = db.users.filter((u) => u.role === 'entreprise' && (!q || norm(`${u.entreprise} ${u.nom} ${u.telephone} ${u.email} ${u.quartier}`).includes(norm(q))))
  if (!liste.length && !q) return <Vide titre="Aucune entreprise inscrite" />
  return (
    <div className="space-y-3">
      <Recherche q={q} setQ={setQ} placeholder="Nom, téléphone, e-mail, commune…" />
      <ul className="space-y-2">
        {liste.map((u) => {
          const ent = entreprisePublique(db, u.id)
          const offres = toutes.filter((e) => e.entrepriseUserId === u.id)
          const nCand = db.candidatures.filter((c) => offres.some((e) => String(e.id) === String(c.emploiId))).length
          const plus = ouvert === u.id
          return (
            <li key={u.id} className={`card p-4 ${u.banni ? 'opacity-70' : ''}`}>
              <div className="flex items-start gap-3">
                {u.photo ? <img src={u.photo} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover ring-1 ring-slate-200" /> : <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-night text-white"><Building2 className="h-5 w-5" /></span>}
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{u.entreprise} {u.entrepriseVerifiee && <BadgeCheck className="inline h-4 w-4 text-brand" />} {u.banni && <span className="chip bg-rouge text-white">Suspendue</span>}</p>
                  <p className="text-sm text-slate-600">Responsable : {u.nom} · {ent?.secteur || 'secteur ?'}{u.infosEntreprise?.rccm && ` · RCCM ${u.infosEntreprise.rccm}`}</p>
                  <Contact u={u} />
                  {entreprisesDe(db, u.id).filter((x) => !x.principale).length > 0 && (
                    <p className="mt-1 text-xs text-slate-700"><b>Autres entreprises :</b> {entreprisesDe(db, u.id).filter((x) => !x.principale).map((x) => `${x.nom} (${x.statut === 'validee' ? 'validée' : 'en attente'})`).join(', ')}</p>
                  )}
                  <p className="mt-1 text-xs font-semibold text-slate-700">{offres.filter((e) => e.statut === 'publiee').length} offre(s) en ligne · {offres.length} au total · {nCand} candidature(s) reçue(s) · {Object.keys(ent?.photos || {}).length}/4 photos</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link to={`/entreprise/${u.id}`} className="btn-ghost !px-3 !py-2 text-sm"><Eye className="h-4 w-4" /> Page</Link>
                <button onClick={() => setOuvert(plus ? null : u.id)} className="btn-ghost !px-3 !py-2 text-sm">{plus ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />} Offres</button>
                <button onClick={() => { adminVerifierEntreprise(u.id, !u.entrepriseVerifiee); toast(u.entrepriseVerifiee ? 'Badge retiré' : 'Entreprise vérifiée') }} className={`btn !px-3 !py-2 text-sm ${u.entrepriseVerifiee ? 'bg-slate-100' : 'bg-brand text-white'}`}><BadgeCheck className="h-4 w-4" /> {u.entrepriseVerifiee ? 'Retirer le badge' : 'Vérifier'}</button>
                <BoutonSuspendre u={u} />
                <BoutonSupprimer userId={u.id} nom={u.entreprise} />
              </div>
              {plus && (
                <ul className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                  {!offres.length && <li className="text-sm text-slate-500">Aucune offre.</li>}
                  {offres.map((e) => (
                    <li key={e.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-3">
                      <div className="min-w-0 flex-1"><p className="truncate font-semibold">{e.titre}</p><p className="text-xs text-slate-600">{e.quartier} · statut : {e.statut}</p></div>
                      {e.statut === 'retiree'
                        ? <button onClick={async () => { await adminRetirerOffre(e.id, false); toast('Offre remise en ligne') }} className="btn-ghost !px-3 !py-1.5 text-xs">Remettre</button>
                        : <button onClick={async () => { await adminRetirerOffre(e.id, true); toast('Offre retirée, l’entreprise est prévenue') }} className="btn bg-rouge-50 !px-3 !py-1.5 text-xs text-rouge-700"><Ban className="h-3.5 w-3.5" /> Retirer l'offre</button>}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

// ---------- 3. Suivre les candidats ----------
export function BlocCandidats() {
  const db = useDB()
  const [q, setQ] = useState('')
  const liste = db.users.filter((u) => u.role === 'candidat' && (!q || norm(`${u.nom} ${u.telephone} ${u.email} ${u.quartier} ${u.parcours?.etudes || ''}`).includes(norm(q))))
  if (!liste.length && !q) return <Vide titre="Aucun candidat inscrit" texte="Les personnes qui choisissent « Trouver un emploi » apparaîtront ici." />
  return (
    <div className="space-y-3">
      <Recherche q={q} setQ={setQ} placeholder="Nom, téléphone, e-mail, diplôme…" />
      <ul className="space-y-2">
        {liste.map((u) => {
          const cands = db.candidatures.filter((c) => c.userId === u.id)
          return (
            <li key={u.id} className={`card p-4 ${u.banni ? 'opacity-70' : ''}`}>
              <p className="font-bold">{u.nom} {u.banni && <span className="chip bg-rouge text-white">Suspendu</span>} {u.parcours?.visibleRecruteurs && <span className="chip bg-brand-50 text-brand-600">Visible recruteurs</span>}</p>
              <Contact u={u} />
              {u.parcours && <p className="mt-1 text-sm text-slate-700">{[u.parcours.etudes, u.parcours.filiere, u.parcours.cvNom && `CV : ${u.parcours.cvNom}`].filter(Boolean).join(' · ')}</p>}
              <p className="mt-1 text-xs font-semibold text-slate-700">{cands.length} candidature(s){cands.length > 0 && ' : '}{cands.slice(0, 3).map((c) => `${c.titre} (${STATUTS_CANDIDATURE[c.statut]?.label || c.statut})`).join(', ')}</p>
              <div className="mt-3 flex flex-wrap gap-2"><BoutonSuspendre u={u} /><BoutonSupprimer userId={u.id} nom={u.nom} /></div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

// ---------- 4. Voir les candidatures ----------
export function BlocCandidatures() {
  const db = useDB()
  const [q, setQ] = useState('')
  const [statut, setStatut] = useState('')
  const liste = db.candidatures.filter((c) => (!statut || c.statut === statut) && (!q || norm(`${c.nom} ${c.titre} ${c.entreprise} ${c.telephone}`).includes(norm(q))))
  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Recherche q={q} setQ={setQ} placeholder="Candidat, poste, entreprise…" />
        <select value={statut} onChange={(e) => setStatut(e.target.value)} className="field !h-11 !py-2 text-sm sm:max-w-[220px]"><option value="">Tous les statuts</option>{Object.entries(STATUTS_CANDIDATURE).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
      </div>
      {!liste.length ? <Vide titre="Aucune candidature" /> : (
        <ul className="card divide-y divide-slate-100">
          {liste.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-2 p-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{c.nom} → {c.entreprise}</p>
                <p className="text-xs text-slate-600">{c.titre} · {afficherTel(c.telephone)} · {dateHeure(c.at)}</p>
              </div>
              <Badge s={c.statut} map={STATUTS_CANDIDATURE} />
              <button onClick={async () => { try { await adminSupprimerCandidature(c.id); toast('Candidature supprimée') } catch (x) { toast(x.message, 'err') } }} className="grid h-9 w-9 place-items-center rounded-lg text-rouge hover:bg-rouge-50" aria-label="Supprimer la candidature"><Trash2 className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// ---------- 5. Gérer les utilisateurs ----------
export function BlocUtilisateurs() {
  const db = useDB()
  const [q, setQ] = useState('')
  const [role, setRole] = useState('')
  const [suspendus, setSuspendus] = useState(false)
  const liste = [...db.users].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
    .filter((u) => (!role || u.role === role) && (!suspendus || u.banni) && (!q || norm(`${u.nom} ${u.entreprise || ''} ${u.telephone} ${u.email || ''}`).includes(norm(q))))
  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Recherche q={q} setQ={setQ} placeholder="Nom, téléphone, e-mail…" />
        <select value={role} onChange={(e) => setRole(e.target.value)} className="field !h-11 !py-2 text-sm sm:max-w-[220px]"><option value="">Tous les espaces</option>{Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <button onClick={() => setSuspendus(!suspendus)} aria-pressed={suspendus} className={`btn !h-11 !py-2 text-sm ${suspendus ? 'bg-rouge text-white' : 'btn-ghost'}`}><Ban className="h-4 w-4" /> Suspendus</button>
      </div>
      <p className="text-sm text-slate-600">{liste.length} compte(s)</p>
      <ul className="space-y-2">
        {liste.map((u) => (
          <li key={u.id} className={`card p-4 ${u.banni ? 'opacity-70' : ''}`}>
            <div className="flex flex-wrap items-center gap-2">
              <p className="min-w-0 flex-1 truncate font-bold">{u.entreprise || u.nom || '(nom non renseigné)'} {u.banni && <span className="chip bg-rouge text-white">Suspendu</span>}</p>
              <RoleChip role={u.role} />
            </div>
            <Contact u={u} />
            <p className="text-xs text-slate-500">Connexion : {u.googleSub ? 'Google' : (u.mdpHash || u.motDePasse) ? 'e-mail + mot de passe' : u.demo ? 'compte d’exemple' : '—'}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {u.artisanId && <Link to={`/artisan/${u.artisanId}`} className="btn-ghost !px-3 !py-2 text-sm"><Eye className="h-4 w-4" /> Profil</Link>}
              {u.role === 'entreprise' && <Link to={`/entreprise/${u.id}`} className="btn-ghost !px-3 !py-2 text-sm"><Eye className="h-4 w-4" /> Page</Link>}
              <BoutonSuspendre u={u} />
              <BoutonSupprimer userId={u.id} nom={u.entreprise || u.nom} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

// ---------- Activer un administrateur par e-mail + mot de passe ----------
export function ActivationAdmin() {
  const db = useDB()
  const [email, setEmail] = useState(ADMINS.find((e) => !e.endsWith('@gmail.com')) || ADMINS[0])
  const [mdp, setMdp] = useState('')
  const [mdp2, setMdp2] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const actif = (e) => db.users.some((u) => u.email?.toLowerCase() === e && (u.mdpHash || u.motDePasse))
  async function activer(ev) {
    ev.preventDefault()
    if (mdp !== mdp2) return toast('Les deux mots de passe ne sont pas identiques.', 'err')
    setEnvoi(true)
    try { await adminActiverAdmin(email, mdp); toast(`Connexion activée pour ${email}`); setMdp(''); setMdp2('') } catch (x) { toast(x.message, 'err') }
    setEnvoi(false)
  }
  return (
    <form onSubmit={activer} className="card mt-4 max-w-md space-y-3 p-5">
      <h2 className="flex items-center gap-2 text-lg font-extrabold"><KeyRound className="h-5 w-5" /> Administrateurs</h2>
      <ul className="space-y-1 text-sm">
        {ADMINS.map((e) => <li key={e} className="flex items-center justify-between gap-2"><span className="break-all font-mono">{e}</span><span className={`chip ${e.endsWith('@gmail.com') || actif(e) ? 'bg-brand-50 text-brand-600' : 'bg-amber-50 text-amber-700'}`}>{e.endsWith('@gmail.com') ? 'Google' : actif(e) ? 'Mot de passe actif' : 'À activer'}</span></li>)}
      </ul>
      <label className="block"><span className="label">Adresse</span><select value={email} onChange={(e) => setEmail(e.target.value)} className="field">{ADMINS.map((e) => <option key={e}>{e}</option>)}</select></label>
      <label className="block"><span className="label">Nouveau mot de passe (10 caractères minimum)</span><input value={mdp} onChange={(e) => setMdp(e.target.value)} type="password" autoComplete="new-password" className="field" /></label>
      <label className="block"><span className="label">Confirme le mot de passe</span><input value={mdp2} onChange={(e) => setMdp2(e.target.value)} type="password" autoComplete="new-password" className="field" /></label>
      <button disabled={envoi} className="btn-cta w-full">{envoi && <Loader2 className="h-5 w-5 animate-spin" />} Activer la connexion</button>
      <p className="text-xs text-slate-500">Ensuite, connecte-toi avec cette adresse et ce mot de passe sur la page de connexion, onglet « E-mail ».</p>
    </form>
  )
}

// ---------- 6. Suivre les formations ----------
export function BlocFormations() {
  const db = useDB()
  const [vue, setVue] = useState('formations')
  const [q, setQ] = useState('')
  const formations = (db.formations || []).filter((f) => !q || norm(`${f.titre} ${f.organisme} ${f.domaine} ${f.commune} ${f.ville}`).includes(norm(q)))
  const formateurs = db.users.filter((u) => u.role === 'formateur' && (!q || norm(`${u.nom} ${u.formateur?.organisme || ''} ${u.telephone} ${u.email}`).includes(norm(q))))
  const inscriptions = (db.inscriptionsFormation || []).filter((i) => !q || norm(`${i.nom} ${i.titre} ${i.organisme} ${i.telephone}`).includes(norm(q)))
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-white p-1.5 ring-1 ring-slate-200">
        {[['formations', `Formations (${(db.formations || []).length})`], ['formateurs', `Formateurs (${db.users.filter((u) => u.role === 'formateur').length})`], ['inscrits', `Inscriptions (${(db.inscriptionsFormation || []).length})`]].map(([k, l]) => (
          <button key={k} onClick={() => setVue(k)} className={`rounded-xl px-2 py-2 text-xs font-bold sm:text-sm ${vue === k ? 'bg-night text-white' : 'text-slate-600'}`}>{l}</button>
        ))}
      </div>
      <Recherche q={q} setQ={setQ} placeholder="Titre, centre, nom, commune…" />
      {vue === 'formations' && (!formations.length ? <Vide titre="Aucune formation" /> : (
        <ul className="space-y-2">
          {formations.map((f) => {
            const et = etatFormation(db, f)
            const n = (db.inscriptionsFormation || []).filter((i) => i.formationId === f.id && ['inscrit', 'confirme'].includes(i.statut)).length
            return (
              <li key={f.id} className={`card p-4 ${f.statut === 'retiree' ? 'opacity-70' : ''}`}>
                <p className="font-bold">{f.titre}</p>
                <p className="text-sm text-slate-600">{f.organisme} · {f.domaine} · {f.mode === 'en_ligne' ? 'En ligne' : `${f.commune}, ${f.ville}`}</p>
                <p className="text-xs text-slate-600">Début {dateCourte(f.dateDebut)} · {f.places} places · {n} inscrit(s) MokeeWork · {et.restantes} libre(s)</p>
                <div className="mt-1 flex flex-wrap gap-1"><Badge s={f.statut} map={STATUTS_FORMATION} /><span className={`chip ${et.cls}`}>{et.label}</span>{f.demo && <span className="chip bg-slate-100 text-slate-500">Exemple</span>}</div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link to={`/formation/${f.id}`} className="btn-ghost !px-3 !py-2 text-sm"><Eye className="h-4 w-4" /> Voir</Link>
                  {f.statut === 'retiree'
                    ? <button onClick={async () => { await adminRetirerFormation(f.id, false); toast('Formation remise en ligne') }} className="btn-ghost !px-3 !py-2 text-sm">Remettre en ligne</button>
                    : <button onClick={async () => { await adminRetirerFormation(f.id, true); toast('Formation retirée, le formateur est prévenu') }} className="btn bg-rouge-50 !px-3 !py-2 text-sm text-rouge-700"><Ban className="h-4 w-4" /> Retirer</button>}
                </div>
              </li>
            )
          })}
        </ul>
      ))}
      {vue === 'formateurs' && (!formateurs.length ? <Vide titre="Aucun formateur inscrit" /> : (
        <ul className="space-y-2">
          {formateurs.map((u) => {
            const leurs = (db.formations || []).filter((f) => f.formateurUserId === u.id)
            return (
              <li key={u.id} className={`card p-4 ${u.banni ? 'opacity-70' : ''}`}>
                <p className="font-bold">{u.formateur?.organisme} {u.banni && <span className="chip bg-rouge text-white">Suspendu</span>}</p>
                <p className="text-sm text-slate-600">Responsable : {u.nom} · {(u.formateur?.domaines || []).join(', ') || 'domaines ?'}</p>
                <Contact u={u} />
                <p className="mt-1 text-xs font-semibold text-slate-700">{leurs.filter((f) => f.statut === 'publiee').length} formation(s) en ligne · {leurs.length} au total</p>
                <div className="mt-3 flex flex-wrap gap-2"><BoutonSuspendre u={u} /><BoutonSupprimer userId={u.id} nom={u.formateur?.organisme} /></div>
              </li>
            )
          })}
        </ul>
      ))}
      {vue === 'inscrits' && (!inscriptions.length ? <Vide titre="Aucune inscription" texte="Les inscriptions des apprenants apparaîtront ici." /> : (
        <ul className="card divide-y divide-slate-100">
          {inscriptions.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center gap-2 p-3">
              <div className="min-w-0 flex-1"><p className="truncate font-semibold">{i.nom} → {i.organisme}</p><p className="text-xs text-slate-600">{i.titre} · {afficherTel(i.telephone)} · {dateHeure(i.at)} · {i.numero}</p></div>
              <Badge s={i.statut} map={STATUTS_INSCRIPTION} />
              <button onClick={async () => { await adminSupprimerInscription(i.id); toast('Inscription supprimée') }} className="grid h-9 w-9 place-items-center rounded-lg text-rouge hover:bg-rouge-50" aria-label="Supprimer l'inscription"><Trash2 className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
      ))}
    </div>
  )
}

// ---------- Lien général du bloc Formation (à publier sur les réseaux) ----------
export function LienGeneralFormation() {
  return (
    <BlocPartage qr nomFichier="mokeework-formations" titre="Lien général du bloc Formation"
      aide="À publier sur Facebook, TikTok, Instagram, WhatsApp… Les gens arrivent directement sur toutes les formations disponibles, choisissent et s’inscrivent."
      lien="https://mokeework.com/formation"
      message="🎓 Apprends un métier gratuitement ! Informatique, couture, mécanique, solaire, coiffure… Découvre toutes les formations en RDC et inscris-toi en 1 minute sur MokeeWork :" />
  )
}

// ---------- Boîte secrète : brancher MokeePay ----------
export function BrancherMokeePay() {
  const [etat, setEtat] = useState(null) // null = chargement, { configure, mode } ou { erreur }
  const [cle, setCle] = useState('')
  const [secret, setSecret] = useState('')
  const [ancienne, setAncienne] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const [msg, setMsg] = useState('')
  const charger = () => etatMokeePay().then(setEtat).catch((x) => setEtat({ erreur: x.message }))
  useEffect(() => { charger() }, [])
  async function enregistrer(ev) {
    ev.preventDefault(); setMsg(''); setEnvoi(true)
    try {
      const r = await installerMokeePay({ api_key: cle.trim(), webhook_secret: secret.trim(), ancienne_cle: ancienne.trim() || undefined })
      setCle(''); setSecret(''); setAncienne('')
      toast(`MokeePay est branché (mode ${r.mode === 'live' ? 'réel' : 'TEST'})`)
      charger()
    } catch (x) { setMsg(x.message) }
    setEnvoi(false)
  }
  const branche = etat?.configure
  return (
    <div className="card mt-4 max-w-xl space-y-4 p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-extrabold"><KeyRound className="h-5 w-5" /> Brancher MokeePay</h2>
        {etat === null ? <Loader2 className="h-4 w-4 animate-spin" /> : etat.erreur ? <span className="chip bg-slate-100 text-slate-600">Indisponible ici</span>
          : branche ? <span className="chip bg-brand-50 text-brand-600">Branché · {etat.mode === 'live' ? 'réel' : 'TEST'}</span> : <span className="chip bg-amber-50 text-amber-700">Pas encore branché</span>}
      </div>
      {etat?.erreur && <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">Cette boîte marche sur mokeework.com (pas dans l'aperçu Claude).</p>}
      {etat && !etat.erreur && (
        <p className={`rounded-xl p-3 text-sm ${etat.payant ? 'bg-brand-50 text-brand-800' : 'bg-violet-50 text-violet-900'}`}>
          {etat.payant
            ? <><b>MokeeWork est payant</b> : MokeePay a annoncé son passage en mode réel{etat.payant_depuis ? ` le ${new Date(etat.payant_depuis * 1000).toLocaleDateString('fr-FR')}` : ''}.{etat.mode !== 'live' && ' Installe ici la clé mk_live_ si MokeePay t’en a donné une nouvelle.'}</>
            : <><b>Lancement : publications gratuites et illimitées.</b> MokeeWork deviendra payant tout seul dès que MokeePay annoncera son passage en mode réel.</>}
        </p>
      )}
      <ol className="list-decimal space-y-1.5 pl-5 text-sm text-slate-700">
        <li>Sur <b>mokeepay.shop</b>, ouvre <b>Développeurs</b> et crée une application nommée <b>MokeeWork</b>.</li>
        <li>Comme adresse du webhook, colle :
          <span className="mt-1 flex items-center gap-2 rounded-lg bg-slate-50 p-2"><code className="min-w-0 flex-1 truncate text-xs">{URL_WEBHOOK_MOKEEPAY}</code><button type="button" onClick={async () => { (await copierTexte(URL_WEBHOOK_MOKEEPAY)) ? toast('Adresse copiée') : toast('Copie impossible', 'err') }} className="btn-ghost !px-2 !py-1 text-xs">Copier</button></span>
        </li>
        <li>MokeePay affiche une seule fois la <b>clé API</b> (mk_test_…) et le <b>secret</b> (whsec_…) : colle-les ci-dessous.</li>
      </ol>
      <form onSubmit={enregistrer} className="space-y-3">
        <label className="block"><span className="label">Clé API MokeePay</span><input value={cle} onChange={(e) => setCle(e.target.value)} type="password" autoComplete="off" spellCheck={false} placeholder="mk_test_…" className="field font-mono" required /></label>
        <label className="block"><span className="label">Secret du webhook</span><input value={secret} onChange={(e) => setSecret(e.target.value)} type="password" autoComplete="off" spellCheck={false} placeholder="whsec_…" className="field font-mono" required /></label>
        {branche && <label className="block"><span className="label">Ancienne clé API (pour remplacer les clés)</span><input value={ancienne} onChange={(e) => setAncienne(e.target.value)} type="password" autoComplete="off" spellCheck={false} placeholder="mk_test_…" className="field font-mono" /></label>}
        {msg && <p role="alert" className="rounded-xl bg-rouge-50 p-3 text-sm font-semibold text-rouge-700">{msg}</p>}
        <button disabled={envoi || etat?.erreur} className="btn-cta w-full">{envoi && <Loader2 className="h-5 w-5 animate-spin" />} {branche ? 'Remplacer les clés' : 'Brancher MokeePay'}</button>
      </form>
      <p className="text-xs text-slate-500">Les clés sont envoyées directement à ton serveur Hostinger et rangées hors du site public. Elles ne passent ni par GitHub, ni par Claude, et ne sont plus jamais affichées.</p>
    </div>
  )
}
