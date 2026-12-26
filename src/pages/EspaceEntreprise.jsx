// Outils de l'espace entreprise (ajoutés au tableau de bord existant)
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Eye, Users, Clock, TrendingUp, Search, Star, Pencil, Copy, Pause, Play, Archive, CalendarPlus, Download, QrCode, Printer, Share2, MessageSquareText, Lightbulb, Loader2, Camera, CheckCircle2 } from 'lucide-react'
import QRCode from 'qrcode'
import { Field, ErrorBox } from '../components/FormBits'
import { WhatsAppIcon } from '../components/Icons'
import { Modal, Avatar, Vide, toast, dateCourte } from '../components/ui'
import ActionsPublication from '../components/ActionsPublication'
import PartagerPublication from '../components/PartagerPublication'
import { lienPartage } from './LienPartage'
import { EditeurPhotosEntreprise } from '../components/Realisations'
import { useDB, useMoi } from '../services/db'
import { STATUTS_CANDIDATURE, MESSAGES_PARTAGE } from '../services/selectors'
import { modifierOffre, changerStatutOffre, dupliquerOffre, majProfil } from '../services/api'
import { useMonnaie } from '../lib/monnaie'
import { waLink } from '../lib/utils'
import { TYPES_PHOTOS_ENTREPRISE } from '../data/entreprises'
import { DOMAINES, TYPES_CONTRAT, QUARTIERS } from '../data/referentiels'
import { SITE } from '../config'

const JOUR = 86400000
const vues = (db, id) => db.stats?.vuesOffre?.[id]?.total || 0

// ---------- Tableau de bord ----------
export function TableauEntreprise({ offres, candidatures, ouvrir }) {
  const db = useDB()
  const now = Date.now()
  const totalVues = offres.reduce((s, e) => s + vues(db, e.id), 0)
  const semaine = candidatures.filter((c) => c.at > now - 7 * JOUR).length
  const traitees = candidatures.filter((c) => c.statut !== 'en_attente')
  const delais = traitees.map((c) => (c.historique?.[1]?.at || c.at) - c.at).filter((x) => x > 0)
  const delaiMoyen = delais.length ? delais.reduce((a, b) => a + b, 0) / delais.length : null
  const jours = Array.from({ length: 14 }, (_, i) => {
    const debut = new Date(now - (13 - i) * JOUR); debut.setHours(0, 0, 0, 0)
    const n = candidatures.filter((c) => c.at >= debut.getTime() && c.at < debut.getTime() + JOUR).length
    return { label: debut.toLocaleDateString('fr-FR', { day: 'numeric' }), n }
  })
  const max = Math.max(1, ...jours.map((j) => j.n))
  const entretiens = candidatures.filter((c) => c.statut === 'entretien' && c.entretien && new Date(c.entretien.date) >= new Date(new Date().toDateString())).sort((a, b) => new Date(a.entretien.date) - new Date(b.entretien.date))
  const nonVues = candidatures.filter((c) => !c.vueLe)
  const top = [...offres].map((e) => ({ e, n: candidatures.filter((c) => String(c.emploiId) === String(e.id)).length })).sort((a, b) => b.n - a.n).slice(0, 3)

  const carte = (Icon, label, valeur, aide) => (
    <div className="card p-4"><Icon className="h-5 w-5 text-cta" /><p className="mt-2 text-2xl font-extrabold leading-none">{valeur}</p><p className="mt-1 text-xs font-semibold text-slate-600">{label}</p>{aide && <p className="text-[11px] text-slate-500">{aide}</p>}</div>
  )
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {carte(Eye, 'Vues de mes offres', totalVues, 'sur cet appareil')}
        {carte(Users, 'Candidatures (7 jours)', semaine)}
        {carte(TrendingUp, 'Taux de réponse', candidatures.length ? `${Math.round((traitees.length / candidatures.length) * 100)} %` : '–')}
        {carte(Clock, 'Délai de réponse', delaiMoyen == null ? '–' : delaiMoyen < JOUR ? `${Math.max(1, Math.round(delaiMoyen / 3600000))} h` : `${Math.round(delaiMoyen / JOUR)} j`)}
      </div>
      <div className="card p-5">
        <p className="font-extrabold">Candidatures des 14 derniers jours</p>
        <div className="mt-4 flex h-32 items-end gap-1">
          {jours.map((j, i) => (
            <div key={i} className="flex flex-1 flex-col items-center gap-1">
              <span className="text-[10px] font-bold text-slate-600">{j.n || ''}</span>
              <div className="w-full rounded-t bg-cta/80" style={{ height: `${(j.n / max) * 88 + (j.n ? 4 : 1)}px` }} />
              <span className="text-[10px] text-slate-500">{j.label}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="card p-5">
          <p className="font-extrabold">À faire</p>
          <ul className="mt-2 space-y-2 text-[15px]">
            <li><button onClick={() => ouvrir('suivi')} className="flex w-full items-center justify-between gap-2 rounded-xl bg-slate-50 p-3 text-left"><span>Dossiers pas encore ouverts</span><b className="rounded-full bg-rouge px-2 text-sm text-white">{nonVues.length}</b></button></li>
            {entretiens.slice(0, 3).map((c) => (
              <li key={c.id}><Link to={`/candidature/${c.id}`} className="flex items-center justify-between gap-2 rounded-xl bg-violet-50 p-3"><span><b>{c.nom}</b><span className="block text-xs text-violet-800">Entretien {dateCourte(c.entretien.date)} à {c.entretien.heure}</span></span><CalendarPlus className="h-4 w-4 text-violet-700" /></Link></li>
            ))}
            {!entretiens.length && <li className="text-sm text-slate-600">Aucun entretien prévu.</li>}
          </ul>
        </div>
        <div className="card p-5">
          <p className="font-extrabold">Offres les plus demandées</p>
          <ul className="mt-2 space-y-2">
            {top.map(({ e, n }) => <li key={e.id} className="flex items-center justify-between gap-2 text-[15px]"><span className="min-w-0 truncate">{e.titre}</span><b className="shrink-0">{n} candidat{n > 1 ? 's' : ''} · {vues(db, e.id)} vues</b></li>)}
            {!top.length && <li className="text-sm text-slate-600">Publie ta première offre pour voir les chiffres.</li>}
          </ul>
        </div>
      </div>
    </div>
  )
}

// ---------- Suivi des candidats par étapes ----------
const COLONNES = [['en_attente', 'Reçues'], ['acceptee', 'Retenues'], ['entretien', 'Entretien'], ['engage', 'Engagées'], ['refusee', 'Refusées']]
export function SuiviCandidats({ offres, candidatures }) {
  const [offre, setOffre] = useState('')
  const [q, setQ] = useState('')
  const [favoris, setFavoris] = useState(false)
  const liste = candidatures.filter((c) => (!offre || String(c.emploiId) === offre) && (!q || c.nom.toLowerCase().includes(q.toLowerCase())) && (!favoris || c.prive?.favori))
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <label className="col-span-2 flex items-center gap-2 rounded-xl bg-white px-3 ring-1 ring-slate-200 sm:col-span-1"><Search className="h-4 w-4 text-slate-400" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom du candidat" className="h-11 w-full bg-transparent outline-none" /></label>
        <select value={offre} onChange={(e) => setOffre(e.target.value)} className="field !h-11 !py-2 text-sm"><option value="">Toutes les offres</option>{offres.map((e) => <option key={e.id} value={String(e.id)}>{e.titre}</option>)}</select>
        <button onClick={() => setFavoris(!favoris)} aria-pressed={favoris} className={`btn !h-11 !py-2 text-sm ${favoris ? 'bg-amber-400 text-amber-950' : 'btn-ghost'}`}><Star className="h-4 w-4" /> Favoris</button>
      </div>
      <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2">
        {COLONNES.map(([statut, titre]) => {
          const cartes = liste.filter((c) => c.statut === statut)
          return (
            <div key={statut} className="w-[78%] max-w-[290px] shrink-0 snap-start rounded-2xl bg-slate-100 p-2 sm:w-64">
              <p className="flex items-center justify-between px-2 py-1.5 text-sm font-extrabold">{titre}<span className="rounded-full bg-white px-2 text-xs">{cartes.length}</span></p>
              <ul className="space-y-2">
                {cartes.map((c) => (
                  <li key={c.id}>
                    <Link to={`/candidature/${c.id}`} className={`block rounded-xl bg-white p-3 shadow-sm ring-1 ${!c.vueLe ? 'ring-rouge/50' : 'ring-slate-200'}`}>
                      <p className="flex items-center gap-1 font-bold">{c.prive?.favori && <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />}{c.nom}</p>
                      <p className="truncate text-xs text-slate-600">{c.titre}</p>
                      {c.entretien && statut === 'entretien' && <p className="mt-1 text-xs font-semibold text-violet-700">{dateCourte(c.entretien.date)} · {c.entretien.heure}</p>}
                      {c.prive?.etiquettes?.length > 0 && <p className="mt-1 flex flex-wrap gap-1">{c.prive.etiquettes.map((t) => <span key={t} className="chip bg-night/5 !px-2 !py-0.5 text-[11px] text-night">{t}</span>)}</p>}
                    </Link>
                  </li>
                ))}
                {!cartes.length && <li className="px-2 py-3 text-center text-xs text-slate-500">Vide</li>}
              </ul>
            </div>
          )
        })}
      </div>
      <p className="text-xs text-slate-600">Ouvre un candidat pour le retenir, planifier un entretien, l'engager, ajouter des notes privées ou des étiquettes.</p>
    </div>
  )
}

// ---------- Outils sur chaque offre ----------
export function OutilsOffre({ e, nCandidats }) {
  const db = useDB()
  const nav = useNavigate()
  const [edition, setEdition] = useState(false)
  async function faire(fn, msg) { try { await fn(); toast(msg) } catch (x) { toast(x.message, 'err') } }
  return (
    <>
      <p className="mt-2 text-xs text-slate-600">{vues(db, e.id)} vue{vues(db, e.id) > 1 ? 's' : ''} · {nCandidats} candidat{nCandidats > 1 ? 's' : ''}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button onClick={() => setEdition(true)} className="btn-ghost !px-3 !py-1.5 text-xs"><Pencil className="h-3.5 w-3.5" /> Modifier</button>
        <button onClick={async () => { try { const c = await dupliquerOffre(e.id); toast('Offre dupliquée : paie la publication pour la mettre en ligne'); nav(`/paiement?objet=offre&ref=${c.id}`) } catch (x) { toast(x.message, 'err') } }} className="btn-ghost !px-3 !py-1.5 text-xs"><Copy className="h-3.5 w-3.5" /> Dupliquer</button>
        {e.statut === 'publiee' && <button onClick={() => faire(() => changerStatutOffre(e.id, 'pause'), 'Offre mise en pause : elle n’est plus visible')} className="btn-ghost !px-3 !py-1.5 text-xs"><Pause className="h-3.5 w-3.5" /> Pause</button>}
        {e.statut === 'pause' && <button onClick={() => faire(() => changerStatutOffre(e.id, 'publiee'), 'Offre de nouveau en ligne')} className="btn-ghost !px-3 !py-1.5 text-xs"><Play className="h-3.5 w-3.5" /> Reprendre</button>}
        {['publiee', 'pause'].includes(e.statut) && <button onClick={() => faire(() => changerStatutOffre(e.id, 'cloturee'), 'Offre clôturée')} className="btn-ghost !px-3 !py-1.5 text-xs"><Archive className="h-3.5 w-3.5" /> Clôturer</button>}
        {e.statut === 'publiee' && <Link to={`/offre/${e.id}`} className="btn-ghost !px-3 !py-1.5 text-xs"><Eye className="h-3.5 w-3.5" /> Voir</Link>}
        {e.statut === 'publiee' && <PartagerPublication type="offre" id={e.id} message={`${MESSAGES_PARTAGE.entreprise} – nous recrutons : ${e.titre}`} />}
        <ActionsPublication type="offre" item={e} />
        <a href={waLink('', `Nous recrutons : ${e.titre} chez ${e.entreprise}. Postulez sur MokeeWork : ${lienPartage('offre', e.id)}`)} target="_blank" rel="noopener noreferrer" className="btn-ghost !px-3 !py-1.5 text-xs"><Share2 className="h-3.5 w-3.5" /> Partager</a>
      </div>
      {edition && <ModalOffre e={e} onClose={() => setEdition(false)} />}
    </>
  )
}

function ModalOffre({ e, onClose }) {
  const [erreur, setErreur] = useState('')
  const [envoi, setEnvoi] = useState(false)
  async function sauver(ev) {
    ev.preventDefault()
    const f = Object.fromEntries(new FormData(ev.currentTarget))
    setErreur(''); setEnvoi(true)
    try {
      await modifierOffre(e.id, { ...f, experience: Number(f.experience) || 0, competences: f.competences.split(',').map((x) => x.trim()).filter(Boolean) })
      toast('Offre modifiée'); onClose()
    } catch (x) { setErreur(x.message) }
    setEnvoi(false)
  }
  return (
    <Modal titre="Modifier l'offre" onClose={onClose} large>
      <form onSubmit={sauver} className="space-y-3">
        <Field label="Poste"><input name="titre" defaultValue={e.titre} required className="field" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Salaire"><input name="salaire" type="number" step="any" min={1} defaultValue={e.salaire} required className="field" /></Field>
          <Field label="Devise"><select name="devise" defaultValue={e.devise || 'CDF'} className="field"><option value="CDF">CDF</option><option value="USD">USD ($)</option></select></Field>
          <Field label="Type"><select name="type" defaultValue={e.type} className="field">{TYPES_CONTRAT.map((t) => <option key={t}>{t}</option>)}</select></Field>
          <Field label="Domaine"><select name="domaine" defaultValue={e.domaine} className="field">{[...DOMAINES, 'Autre'].map((t) => <option key={t}>{t}</option>)}</select></Field>
          <Field label="Commune"><select name="quartier" defaultValue={e.quartier} className="field">{QUARTIERS.map((q) => <option key={q}>{q}</option>)}</select></Field>
          <Field label="Expérience (ans)"><input name="experience" type="number" min={0} defaultValue={e.experience || 0} className="field" /></Field>
        </div>
        <Field label="Lieu précis"><input name="lieu" defaultValue={e.lieu || ''} className="field" /></Field>
        <Field label="Compétences" hint="Séparées par des virgules"><input name="competences" defaultValue={(e.competences || []).join(', ')} className="field" /></Field>
        <Field label="Description"><textarea name="description" defaultValue={e.description} rows={5} required className="field resize-none" /></Field>
        <ErrorBox message={erreur} />
        <button disabled={envoi} className="btn-cta w-full">{envoi && <Loader2 className="h-5 w-5 animate-spin" />} Enregistrer</button>
      </form>
    </Modal>
  )
}

// ---------- Recherche de talents ----------
export function Talents({ offres }) {
  const db = useDB()
  const moi = useMoi()
  const [q, setQ] = useState('')
  const talents = db.users.filter((u) => u.role === 'candidat' && !u.banni && u.parcours?.visibleRecruteurs)
    .filter((u) => !q || [u.nom, u.parcours?.etudes, u.parcours?.filiere, ...(u.parcours?.competences || [])].join(' ').toLowerCase().includes(q.toLowerCase()))
  const offre = offres.find((e) => e.statut === 'publiee')
  return (
    <div className="space-y-3">
      <p className="rounded-xl bg-sky-50 p-3 text-sm text-sky-900">Ces candidats ont accepté d'être visibles par les recruteurs. Contacte-les pour leur proposer une offre.</p>
      <label className="flex items-center gap-2 rounded-xl bg-white px-3 ring-1 ring-slate-200"><Search className="h-4 w-4 text-slate-400" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Compétence, diplôme, nom…" className="h-11 w-full bg-transparent outline-none" /></label>
      {!talents.length ? <Vide titre="Aucun talent pour cette recherche" texte="Les candidats choisissent eux-mêmes d'apparaître ici." /> : (
        <ul className="space-y-2">
          {talents.map((u) => (
            <li key={u.id} className="card p-4">
              <div className="flex items-start gap-3">
                <Avatar user={u} />
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{u.nom}</p>
                  <p className="text-sm text-slate-600">{[u.parcours?.etudes, u.parcours?.filiere, u.quartier].filter(Boolean).join(' · ')}</p>
                  {u.parcours?.competences?.length > 0 && <p className="mt-1 flex flex-wrap gap-1">{u.parcours.competences.slice(0, 5).map((c) => <span key={c} className="chip bg-night/5 text-night">{c}</span>)}</p>}
                </div>
              </div>
              <a href={waLink(u.telephone, `Bonjour ${u.nom.split(' ')[0]}, ici ${moi.entreprise}. Nous avons vu votre profil sur MokeeWork.${offre ? ` Notre offre « ${offre.titre} » pourrait vous intéresser : https://${SITE.domaine}/offre/${offre.id}` : ''}`)} target="_blank" rel="noopener noreferrer" className="btn-wa mt-3 w-full !py-2 text-sm"><WhatsAppIcon className="h-4 w-4" /> Proposer une offre</a>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// ---------- Outils : modèles, export, page entreprise, photos, conseils ----------
const MODELES = (ent) => [
  ['Accusé de réception', `Bonjour [Prénom], ici ${ent}. Nous avons bien reçu votre candidature sur MokeeWork. Nous revenons vers vous très vite.`],
  ['Convocation à un entretien', `Bonjour [Prénom], ici ${ent}. Votre profil nous intéresse. Pouvez-vous venir pour un entretien le [date] à [heure], à [adresse] ? Merci de confirmer.`],
  ['Réponse positive', `Bonjour [Prénom], bonne nouvelle : ${ent} a le plaisir de vous engager. Vous recevez les détails du contrat sur MokeeWork.`],
  ['Réponse négative', `Bonjour [Prénom], merci pour votre candidature chez ${ent}. Nous avons retenu un autre profil cette fois-ci. Nous vous souhaitons bonne chance.`],
]

export function OutilsEntreprise({ candidatures }) {
  const moi = useMoi()
  const [qr, setQr] = useState('')
  const [photos, setPhotos] = useState(moi.photosEntreprise || {})
  const lien = `https://${SITE.domaine}/entreprise/${moi.id}`
  useEffect(() => { QRCode.toDataURL(lien, { width: 360, margin: 1, color: { dark: '#0B2545' } }).then(setQr).catch(() => {}) }, [lien])

  function exporter() {
    const lignes = [['Nom', 'Téléphone', 'Offre', 'Statut', 'Commune', 'Expérience', 'Date']]
    candidatures.forEach((c) => lignes.push([c.nom, `+${c.telephone}`, c.titre, STATUTS_CANDIDATURE[c.statut]?.label || c.statut, c.quartier || '', c.experience || '', new Date(c.at).toLocaleDateString('fr-FR')]))
    const csv = '﻿' + lignes.map((l) => l.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n')
    try {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
      a.download = `candidatures-${new Date().toISOString().slice(0, 10)}.csv`
      a.click()
      toast('Fichier téléchargé (s’ouvre avec Excel)')
    } catch { toast('Téléchargement impossible ici', 'err') }
  }
  async function sauverPhotos() {
    if (TYPES_PHOTOS_ENTREPRISE.some((t) => !photos[t.cle])) return toast('Les 4 photos sont obligatoires.', 'err')
    try { await majProfil({ photosEntreprise: photos }); toast('Photos enregistrées') } catch (x) { toast(x.message, 'err') }
  }

  return (
    <div className="space-y-4">
      <div className="card space-y-3 p-5">
        <h2 className="flex items-center gap-2 text-lg font-extrabold"><QrCode className="h-5 w-5" /> Ma page entreprise</h2>
        <div id="carte-qr" className="imprimable flex items-center gap-4 rounded-xl bg-slate-50 p-4">
          {qr && <img src={qr} alt="QR code de ma page" className="h-28 w-28 rounded-lg bg-white p-1" />}
          <div className="min-w-0 text-sm"><b className="block text-base">{moi.entreprise}</b><span className="block text-slate-600">Nos offres d'emploi sur MokeeWork</span><span className="mt-1 block break-all font-mono text-xs text-slate-500">{lien}</span></div>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Link to={`/entreprise/${moi.id}`} className="btn-ghost !py-2 text-sm"><Eye className="h-4 w-4" /> Voir</Link>
          <button onClick={async () => { try { await navigator.clipboard.writeText(lien); toast('Lien copié') } catch { toast('Copie impossible', 'err') } }} className="btn-ghost !py-2 text-sm"><Copy className="h-4 w-4" /> Copier</button>
          <a href={waLink('', `Découvrez ${moi.entreprise} et nos offres d'emploi sur MokeeWork : ${lien}`)} target="_blank" rel="noopener noreferrer" className="btn-wa !py-2 text-sm"><Share2 className="h-4 w-4" /> Partager</a>
          <button onClick={() => { try { window.print() } catch { /* */ } }} className="btn-ghost !py-2 text-sm"><Printer className="h-4 w-4" /> Imprimer</button>
        </div>
      </div>

      <div className="card space-y-3 p-5">
        <h2 className="flex items-center gap-2 text-lg font-extrabold"><Camera className="h-5 w-5" /> Photos de l'entreprise</h2>
        <EditeurPhotosEntreprise valeur={photos} onChange={setPhotos} types={TYPES_PHOTOS_ENTREPRISE} />
        <button onClick={sauverPhotos} className="btn-cta w-full">Enregistrer les photos</button>
      </div>

      <div className="card space-y-3 p-5">
        <h2 className="flex items-center gap-2 text-lg font-extrabold"><MessageSquareText className="h-5 w-5" /> Modèles de messages</h2>
        {MODELES(moi.entreprise).map(([titre, texte]) => (
          <div key={titre} className="rounded-xl bg-slate-50 p-3">
            <p className="font-bold">{titre}</p>
            <p className="mt-1 text-sm text-slate-700">{texte}</p>
            <div className="mt-2 flex gap-2">
              <button onClick={async () => { try { await navigator.clipboard.writeText(texte); toast('Message copié') } catch { toast('Copie impossible', 'err') } }} className="btn-ghost !px-3 !py-1.5 text-xs"><Copy className="h-3.5 w-3.5" /> Copier</button>
              <a href={waLink('', texte)} target="_blank" rel="noopener noreferrer" className="btn-wa !px-3 !py-1.5 text-xs"><WhatsAppIcon className="h-3.5 w-3.5" /> WhatsApp</a>
            </div>
          </div>
        ))}
      </div>

      <div className="card space-y-2 p-5">
        <h2 className="flex items-center gap-2 text-lg font-extrabold"><Download className="h-5 w-5" /> Exporter mes candidatures</h2>
        <p className="text-sm text-slate-600">Un fichier qui s'ouvre avec Excel : nom, téléphone, offre, statut, date ({candidatures.length} candidature{candidatures.length > 1 ? 's' : ''}).</p>
        <button onClick={exporter} disabled={!candidatures.length} className="btn-ghost w-full"><Download className="h-5 w-5" /> Télécharger le fichier</button>
      </div>

      <div className="card space-y-2 p-5">
        <h2 className="flex items-center gap-2 text-lg font-extrabold"><Lightbulb className="h-5 w-5" /> Conseils pour bien recruter</h2>
        <ul className="space-y-1.5 text-[15px] text-slate-700">
          {['Indique un salaire clair : les offres avec salaire reçoivent plus de candidatures.', 'Réponds à chaque candidat, même pour dire non : ta réputation en dépend.', 'Ajoute de vraies photos de ton entreprise et demande le badge « Entreprise vérifiée ».', 'Planifie les entretiens dans MokeeWork : le candidat reçoit l’heure et le lieu.', 'Ne demande jamais d’argent à un candidat : c’est interdit sur MokeeWork.'].map((t) => (
            <li key={t} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand" />{t}</li>
          ))}
        </ul>
      </div>
    </div>
  )
}

