// Bloc FORMATION : choix de l'espace, tableau de bord formateur et apprenant
import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { GraduationCap, Presentation, Check, Gift, Plus, Eye, Users, ClipboardCheck, BookOpenCheck, CalendarDays, MapPin, Pencil, Copy, Pause, Play, Archive, Share2, Download, Phone, Search, CheckCircle2, X, Ticket, Heart, Loader2, UserCheck } from 'lucide-react'
import { WhatsAppIcon } from '../components/Icons'
import { reprendreSuite } from '../lib/compte'
import { Badge, Vide, Onglets, Modal, toast, dateCourte } from '../components/ui'
import ActionsPublication from '../components/ActionsPublication'
import { useDB, useMoi } from '../services/db'
import { BlocPartage } from '../components/Partage'
import { lienFormation, etatFormation, inscritsFormation, formationsVisibles, trouverFormation, STATUTS_INSCRIPTION, STATUTS_FORMATION } from '../services/selectors'
import { changerEspace, espaceComplet, changerStatutFormation, dupliquerFormation, repondreInscription, marquerPresence, annulerInscriptionFormation, majProfil, afficherTel, gratuiteDisponible, lancementGratuit } from '../services/api'
import { CarteFormation, PhotoFormation } from './Formations'
import { DOMAINES_FORMATION, NIVEAUX_ETUDES } from '../data/formations'
import { useMonnaie, formatMontant } from '../lib/monnaie'
import { waLink, telLink } from '../lib/utils'
import { TARIFS, SITE } from '../config'

const jourCourt = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })

// ---------- /espace/formation : 2 choix ----------
export function ChoixFormation() {
  const moi = useMoi()
  const db = useDB()
  const nav = useNavigate()
  const { double } = useMonnaie()
  if (!moi && !db.connexionEnCours) return <Navigate to="/bienvenue?suite=/espace/formation" replace />
  async function aller(type) {
    if (moi && espaceComplet(moi, type)) {
      await changerEspace(type)
      toast(type === 'apprenant' ? 'Tu es dans l’espace « Me former »' : 'Tu es dans l’espace formateur')
      return nav(reprendreSuite() || (type === 'apprenant' ? '/formations' : '/formations/publier'))
    }
    nav(`/espace/${type}`)
  }
  const Carte = ({ type, icon: Icon, titre, prix, periode, points, bouton, accent }) => (
    <div className={`card flex flex-col p-6 ${accent ? 'ring-2 ring-brand' : ''}`}>
      <div className="flex items-center gap-3"><span className={`grid h-11 w-11 place-items-center rounded-xl text-white ${accent ? 'bg-brand' : 'bg-night'}`}><Icon className="h-5 w-5" /></span><h2 className="text-lg font-extrabold">{titre}</h2></div>
      <p className="mt-4 text-2xl font-extrabold leading-tight">{prix} <span className="text-sm font-semibold text-slate-600">{periode}</span></p>
      <ul className="mt-4 flex-1 space-y-2">{points.map((p) => <li key={p} className="flex gap-2 text-[15px]"><Check className="mt-0.5 h-5 w-5 shrink-0 text-brand" />{p}</li>)}</ul>
      <button onClick={() => aller(type)} className={`mt-5 w-full !py-4 text-base ${accent ? 'btn bg-brand text-white hover:bg-brand-600' : 'btn-cta'}`}>{bouton}</button>
    </div>
  )
  return (
    <section className="min-h-[80vh] bg-slate-50 pb-12">
      <div className="bg-night pb-16 pt-8 text-white">
        <div className="container-x max-w-2xl">
          <p className="text-sm font-bold uppercase tracking-wider text-ciel">Formation</p>
          <h1 className="text-3xl font-extrabold tracking-tight">Tu veux apprendre ou former ?</h1>
          <p className="mt-2 text-slate-300">Les apprenants s'inscrivent gratuitement. Les centres de formation louent leur espace pour {double(TARIFS.formation, 'USD')} par formation.</p>
        </div>
      </div>
      <div className="container-x -mt-10 grid max-w-2xl gap-4 sm:grid-cols-2">
        <Carte type="apprenant" icon={GraduationCap} titre="Je veux me former" prix="Gratuit" periode="pour toujours" accent
          points={['Toutes les formations de la RDC', 'Programme, dates, adresse et places', 'Inscription en 1 minute', 'Alerte quand une formation de ton domaine arrive']}
          bouton="Voir les formations" />
        <Carte type="formateur" icon={Presentation} titre="Je propose une formation" prix={double(TARIFS.formation, 'USD')} periode="par formation"
          points={['Ta formation en ligne jusqu’à sa date de fin', 'Inscriptions reçues dans ton espace', 'Confirmer les places, appeler, présences', 'Page avec photos, programme et adresse']}
          bouton="Publier ma formation" />
      </div>
    </section>
  )
}

// ---------- Champs du formulaire d'inscription (dans FormulaireEspace) ----------
export function ChampsApprenant({ moi }) {
  const [interets, setInterets] = useState(moi?.apprenant?.interets || [])
  return (
    <>
      <Field2 label="Niveau d'études"><select name="niveauEtudes" defaultValue={moi?.apprenant?.niveau || ''} className="field"><option value="">—</option>{NIVEAUX_ETUDES.map((n) => <option key={n}>{n}</option>)}</select></Field2>
      <div>
        <span className="label">Ce que tu aimerais apprendre</span>
        <ChoixDomaines valeur={interets} onChange={setInterets} />
        {interets.map((d) => <input key={d} type="hidden" name="interets" value={d} />)}
        <p className="mt-1 text-xs text-slate-600">Tu recevras une alerte quand une formation de ces domaines est publiée.</p>
      </div>
    </>
  )
}
export function ChampsFormateur({ moi }) {
  const [domaines, setDomaines] = useState(moi?.formateur?.domaines || [])
  return (
    <>
      <Field2 label="Nom du centre de formation" hint="Ou ton nom si tu formes seul(e)"><input name="organisme" required defaultValue={moi?.formateur?.organisme || ''} className="field" placeholder="Ex : Centre Kimia Numérique" /></Field2>
      <Field2 label="Nom du responsable"><input name="nom" required minLength={3} defaultValue={moi?.nom || ''} className="field" autoComplete="name" /></Field2>
      <Field2 label="Présentation"><textarea name="description" required minLength={20} rows={3} defaultValue={moi?.description || ''} className="field resize-none" placeholder="Depuis quand vous formez, vos salles, votre matériel, vos formateurs…" /></Field2>
      <Field2 label="Années d'expérience"><input name="annees" type="number" min={0} max={60} defaultValue={moi?.formateur?.annees || ''} className="field" placeholder="5" /></Field2>
      <div>
        <span className="label">Domaines de formation</span>
        <ChoixDomaines valeur={domaines} onChange={setDomaines} />
        {domaines.map((d) => <input key={d} type="hidden" name="domainesFormation" value={d} />)}
      </div>
    </>
  )
}
function Field2({ label, hint, children }) {
  return <label className="block"><span className="label">{label}</span>{children}{hint && <span className="mt-1 block text-xs text-slate-600">{hint}</span>}</label>
}
function ChoixDomaines({ valeur, onChange }) {
  return (
    <div className="flex flex-wrap gap-2">
      {DOMAINES_FORMATION.filter((d) => d.nom !== 'Autre').map((d) => {
        const on = valeur.includes(d.nom)
        return <button type="button" key={d.nom} onClick={() => onChange(on ? valeur.filter((x) => x !== d.nom) : [...valeur, d.nom])} aria-pressed={on}
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold ring-1 ${on ? 'bg-night text-white ring-night' : 'bg-white text-slate-700 ring-slate-200'}`}><d.icon className="h-3.5 w-3.5" />{d.nom}</button>
      })}
    </div>
  )
}

function Stat({ icon: Icon, label, valeur, accent }) {
  return <div className="card p-4"><Icon className={`h-5 w-5 ${accent || 'text-cta'}`} /><p className="mt-2 text-2xl font-extrabold leading-none">{valeur}</p><p className="mt-1 text-xs font-semibold text-slate-600">{label}</p></div>
}

// ---------- Tableau de bord FORMATEUR ----------
export function BordFormateur({ onglet, setOnglet, Profil }) {
  const db = useDB()
  const moi = useMoi()
  const { double } = useMonnaie()
  const mes = (db.formations || []).filter((f) => f.formateurUserId === moi.id)
  const ids = new Set(mes.map((f) => f.id))
  const inscriptions = (db.inscriptionsFormation || []).filter((i) => ids.has(i.formationId))
  const aConfirmer = inscriptions.filter((i) => i.statut === 'inscrit').length
  const vues = mes.reduce((s, f) => s + (f.vues || 0) + (db.stats?.vuesFormation?.[f.id]?.total || 0), 0)
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat icon={BookOpenCheck} label="Formations en ligne" valeur={mes.filter((f) => f.statut === 'publiee').length} />
        <Stat icon={Users} label="Inscrits (via MokeeWork)" valeur={inscriptions.filter((i) => ['inscrit', 'confirme'].includes(i.statut)).length} />
        <Stat icon={ClipboardCheck} label="À confirmer" valeur={aConfirmer} accent="text-rouge" />
        <Stat icon={Eye} label="Vues de mes formations" valeur={vues} />
      </div>
      <Link to="/formations/publier" className="btn-cta w-full sm:w-auto"><Plus className="h-5 w-5" /> {gratuiteDisponible(moi, 'formation') ? (lancementGratuit() ? 'Publier une formation – gratuit' : 'Publier une formation – 1re offerte') : `Publier une formation – ${double(TARIFS.formation, 'USD')}`}</Link>
      <Onglets actif={onglet} onChange={setOnglet} items={[
        { id: 'formations', label: 'Mes formations' },
        { id: 'inscrits', label: 'Inscrits', n: aConfirmer },
        { id: 'profil', label: 'Mon centre' },
      ]} />
      {onglet === 'formations' && <MesFormations mes={mes} inscriptions={inscriptions} />}
      {onglet === 'inscrits' && <ListeInscrits mes={mes} inscriptions={inscriptions} />}
      {onglet === 'profil' && Profil}
    </div>
  )
}

function MesFormations({ mes, inscriptions }) {
  const db = useDB()
  const nav = useNavigate()
  if (!mes.length) return <Vide titre="Aucune formation publiée" texte="Publie ta première formation : les apprenants s'inscrivent gratuitement." action={{ to: '/formations/publier', label: 'Publier une formation' }} />
  async function faire(fn, msg) { try { await fn(); toast(msg) } catch (x) { toast(x.message, 'err') } }
  return (
    <ul className="space-y-3">
      {mes.map((f) => {
        const et = etatFormation(db, f)
        const n = inscriptions.filter((i) => i.formationId === f.id && ['inscrit', 'confirme'].includes(i.statut)).length
        const vues = (f.vues || 0) + (db.stats?.vuesFormation?.[f.id]?.total || 0)
        return (
          <li key={f.id} className="card overflow-hidden">
            <div className="flex gap-3 p-4">
              <PhotoFormation f={f} w={240} className="h-20 w-24 shrink-0 rounded-xl" />
              <div className="min-w-0 flex-1">
                <p className="font-extrabold leading-snug text-night">{f.titre}</p>
                <p className="mt-0.5 text-xs text-slate-600">Début {jourCourt(f.dateDebut)} · {f.commune || 'En ligne'}</p>
                <div className="mt-1.5 flex flex-wrap gap-1"><Badge s={f.statut} map={STATUTS_FORMATION} />{f.statut === 'publiee' && <span className={`chip ${et.cls}`}>{et.label}</span>}</div>
              </div>
            </div>
            <div className="grid grid-cols-3 border-y border-slate-100 text-center text-sm">
              <div className="p-2"><b className="block text-lg">{n}</b>inscrits</div>
              <div className="border-x border-slate-100 p-2"><b className="block text-lg">{et.restantes}</b>places libres</div>
              <div className="p-2"><b className="block text-lg">{vues}</b>vues</div>
            </div>
            <div className="flex flex-wrap gap-2 p-3">
              {f.statut === 'attente_paiement' && <Link to={`/paiement?objet=formation&ref=${f.id}`} className="btn-cta !px-3 !py-2 text-sm">Payer {formatMontant(TARIFS.formation, 'USD')} pour publier</Link>}
              <Link to={`/formation/${f.id}`} className="btn-ghost !px-3 !py-1.5 text-xs"><Eye className="h-3.5 w-3.5" /> Voir</Link>
              <ActionsPublication type="formation" item={f} />
              {f.statut !== 'retiree' && <Link to={`/formations/publier?modifier=${f.id}`} className="btn-ghost !px-3 !py-1.5 text-xs"><Pencil className="h-3.5 w-3.5" /> Modifier</Link>}
              <button onClick={async () => { try { const c = await dupliquerFormation(f.id); toast('Nouvelle session créée : modifie les dates puis paie la publication'); nav(`/formations/publier?modifier=${c.id}`) } catch (x) { toast(x.message, 'err') } }} className="btn-ghost !px-3 !py-1.5 text-xs"><Copy className="h-3.5 w-3.5" /> Nouvelle session</button>
              {f.statut === 'publiee' && <button onClick={() => faire(() => changerStatutFormation(f.id, 'pause'), 'Inscriptions mises en pause')} className="btn-ghost !px-3 !py-1.5 text-xs"><Pause className="h-3.5 w-3.5" /> Pause</button>}
              {f.statut === 'pause' && <button onClick={() => faire(() => changerStatutFormation(f.id, 'publiee'), 'Inscriptions rouvertes')} className="btn-ghost !px-3 !py-1.5 text-xs"><Play className="h-3.5 w-3.5" /> Reprendre</button>}
              {['publiee', 'pause'].includes(f.statut) && <button onClick={() => faire(() => changerStatutFormation(f.id, 'cloturee'), 'Formation clôturée')} className="btn-ghost !px-3 !py-1.5 text-xs"><Archive className="h-3.5 w-3.5" /> Clôturer</button>}
              {f.statut === 'publiee' && <a href={waLink('', `Formation : ${f.titre} – ${f.organisme}. Début le ${jourCourt(f.dateDebut)}. Inscription gratuite sur MokeeWork : https://${SITE.domaine}/formation/${f.id}`)} target="_blank" rel="noopener noreferrer" className="btn-ghost !px-3 !py-1.5 text-xs"><Share2 className="h-3.5 w-3.5" /> Partager</a>}
            </div>
            {['publiee', 'pause'].includes(f.statut) && (
              <div className="border-t border-slate-100 p-3">
                <BlocPartage compact titre="Lien de la formation" lien={lienFormation(f)} message={`🎓 Formation : ${f.titre} – ${f.organisme}. Début le ${jourCourt(f.dateDebut)}. Inscription gratuite sur MokeeWork :`} />
              </div>
            )}
            {f.statut === 'retiree' && <p className="m-3 mt-0 rounded-lg bg-rouge-50 p-2 text-xs font-semibold text-rouge-700">Formation retirée par MokeeWork (non conforme à la politique d'utilisation).</p>}
          </li>
        )
      })}
    </ul>
  )
}

function ListeInscrits({ mes, inscriptions }) {
  const [formation, setFormation] = useState('')
  const [statut, setStatut] = useState('')
  const [q, setQ] = useState('')
  const [refus, setRefus] = useState(null)
  const liste = inscriptions.filter((i) => (!formation || i.formationId === formation) && (!statut || i.statut === statut) && (!q || i.nom.toLowerCase().includes(q.toLowerCase())))
  function exporter() {
    const lignes = [['N° inscription', 'Nom', 'WhatsApp', 'Commune', 'Niveau', 'Formation', 'Statut', 'Présent', 'Date']]
    liste.forEach((i) => lignes.push([i.numero, i.nom, `+${i.telephone}`, i.commune, i.niveau, i.titre, STATUTS_INSCRIPTION[i.statut]?.label, i.present ? 'Oui' : '', new Date(i.at).toLocaleDateString('fr-FR')]))
    const csv = '﻿' + lignes.map((l) => l.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';')).join('\n')
    try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = `inscrits-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); toast('Liste téléchargée (s’ouvre avec Excel)') } catch { toast('Téléchargement impossible ici', 'err') }
  }
  if (!inscriptions.length) return <Vide titre="Pas encore d'inscrits" texte="Partage le lien de ta formation sur WhatsApp et Facebook pour recevoir des inscriptions." />
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
        <label className="col-span-2 flex items-center gap-2 rounded-xl bg-white px-3 ring-1 ring-slate-200 sm:col-span-1"><Search className="h-4 w-4 text-slate-400" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom" className="h-11 w-full bg-transparent outline-none" /></label>
        <select value={formation} onChange={(e) => setFormation(e.target.value)} className="field !h-11 !py-2 text-sm"><option value="">Toutes les formations</option>{mes.map((f) => <option key={f.id} value={f.id}>{f.titre}</option>)}</select>
        <select value={statut} onChange={(e) => setStatut(e.target.value)} className="field !h-11 !py-2 text-sm"><option value="">Tous les statuts</option>{Object.entries(STATUTS_INSCRIPTION).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
        <button onClick={exporter} className="btn-ghost col-span-2 !h-11 !py-2 text-sm sm:col-span-1"><Download className="h-4 w-4" /> Excel</button>
      </div>
      <ul className="space-y-2">
        {liste.map((i) => {
          const f = mes.find((x) => x.id === i.formationId)
          const enCours = f && Date.now() >= new Date(f.dateDebut + 'T00:00:00').getTime()
          return (
            <li key={i.id} className={`card p-4 ${i.statut === 'inscrit' ? 'ring-2 ring-amber-300' : ''}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0"><p className="font-bold">{i.nom}</p><p className="text-xs text-slate-600">{afficherTel(i.telephone)} · {i.commune || '—'} · {i.niveau || 'niveau ?'} · {dateCourte(i.at)}</p><p className="truncate text-xs font-semibold text-slate-700">{i.titre} · <span className="font-mono">{i.numero}</span></p></div>
                <Badge s={i.statut} map={STATUTS_INSCRIPTION} />
              </div>
              {i.motivation && <p className="mt-2 rounded-xl bg-slate-50 p-3 text-sm">« {i.motivation} »</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                {i.statut === 'inscrit' && <button onClick={async () => { await repondreInscription(i.id, 'confirme'); toast(`Place confirmée : ${i.nom.split(' ')[0]} est prévenu(e)`) }} className="btn bg-brand !px-3 !py-2 text-sm text-white"><CheckCircle2 className="h-4 w-4" /> Confirmer la place</button>}
                {['inscrit', 'confirme'].includes(i.statut) && <button onClick={() => setRefus(i)} className="btn-ghost !px-3 !py-2 text-sm"><X className="h-4 w-4" /> Refuser</button>}
                <a href={waLink(i.telephone, `Bonjour ${i.nom.split(' ')[0]}, ici ${f?.organisme || 'le centre'}. Merci pour votre inscription à « ${i.titre} » (n° ${i.numero}).`)} target="_blank" rel="noopener noreferrer" className="btn-wa !px-3 !py-2 text-sm"><WhatsAppIcon className="h-4 w-4" /> WhatsApp</a>
                <a href={telLink(i.telephone)} className="btn-ghost !px-3 !py-2 text-sm"><Phone className="h-4 w-4" /> Appeler</a>
                {enCours && i.statut === 'confirme' && <button onClick={() => marquerPresence(i.id, !i.present)} aria-pressed={Boolean(i.present)} className={`btn !px-3 !py-2 text-sm ${i.present ? 'bg-violet-600 text-white' : 'bg-violet-50 text-violet-700'}`}><UserCheck className="h-4 w-4" /> {i.present ? 'Présent(e) ✔' : 'Marquer présent(e)'}</button>}
              </div>
            </li>
          )
        })}
      </ul>
      {refus && <ModalRefus i={refus} onClose={() => setRefus(null)} />}
    </div>
  )
}
function ModalRefus({ i, onClose }) {
  const [msg, setMsg] = useState('')
  return (
    <Modal titre={`Refuser l'inscription de ${i.nom}`} onClose={onClose}>
      <div className="space-y-3">
        <textarea value={msg} onChange={(e) => setMsg(e.target.value)} rows={3} className="field resize-none" placeholder="Message (facultatif). Ex : La formation demande le Diplôme d'État." />
        <button onClick={async () => { await repondreInscription(i.id, 'refuse', msg); toast('Inscription refusée, la personne est prévenue'); onClose() }} className="btn w-full bg-rouge text-white">Refuser l'inscription</button>
      </div>
    </Modal>
  )
}

export function InfosFormateur() {
  const moi = useMoi()
  const [organisme, setOrganisme] = useState(moi.formateur?.organisme || '')
  const [annees, setAnnees] = useState(moi.formateur?.annees || '')
  const [domaines, setDomaines] = useState(moi.formateur?.domaines || [])
  const [envoi, setEnvoi] = useState(false)
  return (
    <div className="card space-y-3 p-5">
      <h2 className="text-lg font-extrabold">Mon centre de formation</h2>
      <Field2 label="Nom du centre"><input value={organisme} onChange={(e) => setOrganisme(e.target.value)} className="field" /></Field2>
      <Field2 label="Années d'expérience"><input type="number" min={0} value={annees} onChange={(e) => setAnnees(e.target.value)} className="field" /></Field2>
      <div><span className="label">Domaines</span><ChoixDomaines valeur={domaines} onChange={setDomaines} /></div>
      <button disabled={envoi} onClick={async () => {
        if (organisme.trim().length < 3) return toast('Écris le nom du centre.', 'err')
        setEnvoi(true); await majProfil({ formateur: { ...moi.formateur, organisme: organisme.trim(), annees: Number(annees) || 0, domaines } }); setEnvoi(false); toast('Centre mis à jour')
      }} className="btn-cta w-full">{envoi && <Loader2 className="h-5 w-5 animate-spin" />} Enregistrer</button>
    </div>
  )
}

// ---------- Tableau de bord APPRENANT ----------
export function BordApprenant({ onglet, setOnglet, Profil }) {
  const db = useDB()
  const moi = useMoi()
  const mes = (db.inscriptionsFormation || []).filter((i) => i.userId === moi.id)
  const actives = mes.filter((i) => ['inscrit', 'confirme'].includes(i.statut))
  const prochaine = actives.map((i) => trouverFormation(db, i.formationId)).filter((f) => f && etatFormation(db, f).ouverte).sort((a, b) => a.dateDebut.localeCompare(b.dateDebut))[0]
  const interets = moi.apprenant?.interets || []
  const pourMoi = formationsVisibles(db).filter((f) => etatFormation(db, f).ouverte && !mes.some((i) => i.formationId === f.id && i.statut !== 'annule'))
    .sort((a, b) => Number(interets.includes(b.domaine)) - Number(interets.includes(a.domaine)) || a.dateDebut.localeCompare(b.dateDebut))
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat icon={Ticket} label="Mes inscriptions" valeur={actives.length} />
        <Stat icon={CheckCircle2} label="Places confirmées" valeur={mes.filter((i) => i.statut === 'confirme').length} accent="text-brand" />
        <Stat icon={CalendarDays} label="Prochaine formation" valeur={prochaine ? jourCourt(prochaine.dateDebut) : '–'} />
        <Stat icon={Gift} label="Payé sur MokeeWork" valeur="0 $" accent="text-brand" />
      </div>
      <Link to="/formations" className="btn-cta w-full sm:w-auto"><Search className="h-5 w-5" /> Trouver une formation</Link>
      <Onglets actif={onglet} onChange={setOnglet} items={[
        { id: 'mesformations', label: 'Mes formations' },
        { id: 'pourmoi', label: 'Pour moi' },
        { id: 'interets', label: 'Mes centres d’intérêt' },
        { id: 'profil', label: 'Mon profil' },
      ]} />
      {onglet === 'mesformations' && (!mes.length ? <Vide titre="Aucune inscription" texte="Choisis une formation et inscris-toi gratuitement." action={{ to: '/formations', label: 'Voir les formations' }} /> : (
        <ul className="space-y-3">
          {mes.map((i) => {
            const f = trouverFormation(db, i.formationId)
            if (!f) return null
            const et = etatFormation(db, f)
            return (
              <li key={i.id} className={`card overflow-hidden ${i.statut === 'annule' ? 'opacity-60' : ''}`}>
                <Link to={`/formation/${f.id}`} className="flex gap-3 p-4">
                  <PhotoFormation f={f} w={240} className="h-20 w-24 shrink-0 rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <p className="font-extrabold leading-snug text-night">{f.titre}</p>
                    <p className="text-xs text-slate-600">{f.organisme}</p>
                    <div className="mt-1.5 flex flex-wrap gap-1"><Badge s={i.statut} map={STATUTS_INSCRIPTION} /><span className={`chip ${et.cls}`}>{et.label}</span></div>
                  </div>
                </Link>
                <div className="space-y-1 border-t border-slate-100 px-4 py-3 text-sm text-slate-700">
                  <p className="flex gap-2"><CalendarDays className="h-4 w-4 shrink-0 text-cta" /> {new Date(f.dateDebut + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} · {f.horaires}</p>
                  <p className="flex gap-2"><MapPin className="h-4 w-4 shrink-0 text-cta" /> {f.mode === 'en_ligne' ? 'En ligne' : `${f.adresse}, ${f.commune}, ${f.ville}`}</p>
                  <p className="font-mono text-xs text-slate-500">Inscription {i.numero}</p>
                </div>
                {['inscrit', 'confirme'].includes(i.statut) && (
                  <div className="flex flex-wrap gap-2 px-4 pb-4">
                    <a href={waLink(f.telephone, `Bonjour ${f.organisme}, je suis ${i.nom}, inscrit(e) à « ${f.titre} » (n° ${i.numero}).`)} target="_blank" rel="noopener noreferrer" className="btn-wa !px-3 !py-2 text-sm"><WhatsAppIcon className="h-4 w-4" /> Écrire au centre</a>
                    <button onClick={async () => { await annulerInscriptionFormation(i.id); toast('Inscription annulée') }} className="btn-ghost !px-3 !py-2 text-sm text-rouge">Annuler</button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      ))}
      {onglet === 'pourmoi' && (!pourMoi.length ? <Vide titre="Pas de nouvelle formation pour l'instant" texte="Ajoute des centres d'intérêt pour recevoir des alertes." /> : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{pourMoi.slice(0, 9).map((f) => <CarteFormation key={f.id} f={f} />)}</div>
      ))}
      {onglet === 'interets' && <Interets />}
      {onglet === 'profil' && Profil}
    </div>
  )
}
function Interets() {
  const moi = useMoi()
  const [interets, setInterets] = useState(moi.apprenant?.interets || [])
  const [niveau, setNiveau] = useState(moi.apprenant?.niveau || '')
  return (
    <div className="card space-y-4 p-5">
      <h2 className="flex items-center gap-2 text-lg font-extrabold"><Heart className="h-5 w-5 text-rouge" /> Ce que j'aimerais apprendre</h2>
      <ChoixDomaines valeur={interets} onChange={setInterets} />
      <Field2 label="Mon niveau d'études"><select value={niveau} onChange={(e) => setNiveau(e.target.value)} className="field"><option value="">—</option>{NIVEAUX_ETUDES.map((n) => <option key={n}>{n}</option>)}</select></Field2>
      <button onClick={async () => { await majProfil({ apprenant: { ...moi.apprenant, interets, niveau } }); toast('Enregistré : tu recevras une alerte pour ces domaines') }} className="btn-cta w-full">Enregistrer</button>
    </div>
  )
}
