import { useEffect, useState } from 'react'
import { ShieldCheck, Lock, Loader2, RefreshCw, Phone, FileText, ExternalLink, AlertTriangle, CheckCircle2, XCircle, MessageSquare, Flag, Eye, EyeOff, Trash2, KeyRound } from 'lucide-react'
import { Modal, Vide, dateHeure, toast } from '../components/ui'
import { WhatsAppIcon } from '../components/Icons'
import { waLink, telLink } from '../lib/utils'
import {
  etatVerification, installerCodeAdmin, listeDemandes, detailDemande, deciderDemande, listeSignalements, traiterSignalement,
  reglerWhatsApp, fichierDemande, codeAdmin, retenirCodeAdmin, STATUTS_VERIF, LIBELLES_TYPE, APERCU, renvoyerDecision, lireModeles, enregistrerModeles,
} from '../lib/verification'

const NOMS_DOCS = {
  carte_recto: 'Carte d’électeur – recto', carte_verso: 'Carte d’électeur – verso', selfie: 'Selfie avec la carte', cv: 'CV', diplome: 'Diplôme / attestation',
  statuts: 'Statuts', rccm_doc: 'RCCM', idnat_doc: 'Id. Nat.', nif_doc: 'Numéro d’impôt (NIF)', agrement_doc: 'Agrément',
}
const CHAMPS = {
  nom: 'Nom', postnom: 'Postnom', prenom: 'Prénom', sexe: 'Sexe', naissance: 'Date de naissance', nationalite: 'Nationalité', telephone: 'Téléphone', whatsapp: 'WhatsApp',
  email: 'E-mail', fonction: 'Fonction dans la structure', niveau: 'Niveau d’études', domaine: 'Domaine', profession: 'Profession', province: 'Province', ville: 'Ville / territoire', commune: 'Commune', quartier: 'Quartier', avenue: 'Avenue et numéro',
  repere: 'Point de repère', metier: 'Métier', experience: 'Années d’expérience', langues: 'Langues', specialites: 'Spécialités', parcours: 'Parcours', references: 'Références',
  raisonSociale: 'Raison sociale / nom', forme: 'Forme juridique', secteur: 'Secteur', domaines: 'Domaines de formation', creation: 'Date de création', rccm: 'N° RCCM',
  idnat: 'N° Id. Nat.', nif: 'N° impôt (NIF)', employes: 'Employés / formateurs', capacite: 'Places dans la salle', emailPro: 'E-mail pro', site: 'Site / Facebook',
  presentation: 'Présentation publique', telephonePublic: 'Numéro public',
}

// ================= Onglet « Vérifications » de l'administration =================
export default function AdminVerifications() {
  const [etat, setEtat] = useState(null)
  const [code, setCode] = useState(codeAdmin())
  const [erreur, setErreur] = useState('')
  useEffect(() => { if (!APERCU) etatVerification().then(setEtat).catch((e) => setErreur(e.message)) }, [])

  if (APERCU) return <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Aperçu Claude : les demandes de vérification se trouvent sur le serveur mokeework.com. Ouvre l’administration sur mokeework.com pour les voir.</p>
  if (erreur) return <p className="rounded-xl bg-rouge-50 p-4 text-sm text-rouge-700">{erreur}</p>
  if (!etat) return <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="h-4 w-4 animate-spin" /> Chargement…</p>
  if (!etat.admin_installe) return <CreerCode onFait={(c) => { retenirCodeAdmin(c); setCode(c); setEtat({ ...etat, admin_installe: true }) }} />
  if (!code) return <EntrerCode onOk={(c) => { retenirCodeAdmin(c); setCode(c) }} />
  return <Tableau code={code} etat={etat} onSortir={() => { retenirCodeAdmin(''); setCode('') }} />
}

function CreerCode({ onFait }) {
  const [a, setA] = useState(''); const [b, setB] = useState(''); const [charge, setCharge] = useState(false); const [err, setErr] = useState('')
  return (
    <form className="card max-w-lg space-y-3 p-5" onSubmit={async (e) => {
      e.preventDefault(); setErr('')
      if (a.length < 8) return setErr('8 caractères au minimum.')
      if (a !== b) return setErr('Les deux codes ne sont pas identiques.')
      setCharge(true)
      try { await installerCodeAdmin(a); toast('Code créé ✔'); onFait(a) } catch (x) { setErr(x.message) } finally { setCharge(false) }
    }}>
      <p className="flex items-center gap-2 text-lg font-extrabold"><KeyRound className="h-5 w-5" /> Crée ton code d’accès aux vérifications</p>
      <p className="text-sm text-slate-600">Ce code protège les documents des utilisateurs (cartes, CV, statuts). Il est gardé chiffré sur le serveur. Choisis un code que toi seul connais et <b>ne le donne à personne</b>, même pas dans un chat.</p>
      <input type="password" className="field" placeholder="Nouveau code (8 caractères ou plus)" value={a} onChange={(e) => setA(e.target.value)} autoComplete="new-password" />
      <input type="password" className="field" placeholder="Retape le code" value={b} onChange={(e) => setB(e.target.value)} autoComplete="new-password" />
      {err && <p className="text-sm font-semibold text-rouge-700">{err}</p>}
      <button disabled={charge} className="btn-cta w-full">{charge && <Loader2 className="h-4 w-4 animate-spin" />} Créer le code</button>
    </form>
  )
}

function EntrerCode({ onOk }) {
  const [c, setC] = useState(''); const [charge, setCharge] = useState(false); const [err, setErr] = useState('')
  return (
    <form className="card max-w-lg space-y-3 p-5" onSubmit={async (e) => {
      e.preventDefault(); setErr(''); setCharge(true)
      try { await listeDemandes(c); onOk(c) } catch (x) { setErr(x.message) } finally { setCharge(false) }
    }}>
      <p className="flex items-center gap-2 text-lg font-extrabold"><Lock className="h-5 w-5" /> Code d’accès aux vérifications</p>
      <input type="password" className="field" placeholder="Ton code" value={c} onChange={(e) => setC(e.target.value)} autoComplete="current-password" />
      {err && <p className="text-sm font-semibold text-rouge-700">{err}</p>}
      <button disabled={charge || !c} className="btn-cta w-full">{charge && <Loader2 className="h-4 w-4 animate-spin" />} Ouvrir</button>
    </form>
  )
}

function Tableau({ code, etat, onSortir }) {
  const [demandes, setDemandes] = useState(null)
  const [signal, setSignal] = useState([])
  const [filtre, setFiltre] = useState('en_attente')
  const [ouverte, setOuverte] = useState(null)
  const [charge, setCharge] = useState(false)
  async function charger() {
    setCharge(true)
    try {
      const [l, s] = await Promise.all([listeDemandes(code), listeSignalements(code)])
      setDemandes(l.demandes || []); setSignal(s.signalements || [])
    } catch (e) { toast(e.message, 'err'); if (e.status === 401) onSortir() }
    setCharge(false)
  }
  useEffect(() => { charger() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const n = (s) => (demandes || []).filter((d) => d.statut === s).length
  const liste = (demandes || []).filter((d) => filtre === 'toutes' ? d.statut !== 'remplacee' : d.statut === filtre)
  const FILTRES = [['en_attente', 'En attente'], ['complement', 'Complément demandé'], ['approuvee', 'Approuvées'], ['refusee', 'Refusées'], ['toutes', 'Toutes']]

  return (
    <div className="space-y-5">
      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <p className="flex items-center gap-2 font-extrabold"><ShieldCheck className="h-5 w-5 text-brand" /> Demandes de vérification</p>
        <div className="flex gap-2">
          <button onClick={charger} className="btn-ghost !px-3 !py-2 text-sm">{charge ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Actualiser</button>
          <button onClick={onSortir} className="btn-ghost !px-3 !py-2 text-sm"><Lock className="h-4 w-4" /> Verrouiller</button>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {FILTRES.map(([k, l]) => (
          <button key={k} onClick={() => setFiltre(k)} className={`chip !px-3 !py-1.5 text-sm ${filtre === k ? 'bg-night text-white' : 'bg-white text-night ring-1 ring-slate-200'}`}>{l}{k !== 'toutes' && ` (${n(k)})`}</button>
        ))}
      </div>
      {!demandes ? <p className="text-sm text-slate-600"><Loader2 className="mr-2 inline h-4 w-4 animate-spin" />Chargement…</p> : !liste.length ? <Vide titre="Aucune demande ici" /> : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {liste.map((d) => (
            <button key={d.id} onClick={() => setOuverte(d.id)} className="card p-4 text-left transition hover:shadow-lg">
              <div className="flex items-start justify-between gap-2">
                <span className="chip bg-night text-white">{LIBELLES_TYPE[d.type]}</span>
                <span className={`chip ${STATUTS_VERIF[d.statut]?.cls}`}>{STATUTS_VERIF[d.statut]?.label}</span>
              </div>
              <p className="mt-2 font-extrabold">{d.titre || '—'}</p>
              <p className="text-sm text-slate-600">{d.nom} · +{d.telephone}</p>
              <p className="mt-1 text-xs text-slate-500">{dateHeure(d.at * 1000)}</p>
              {d.manquants > 0 && <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-1 text-xs font-bold text-amber-800"><AlertTriangle className="h-3.5 w-3.5" /> {d.manquants} document(s) manquant(s) expliqué(s)</p>}
            </button>
          ))}
        </div>
      )}

      <Signalements code={code} liste={signal} onMaj={charger} />
      <ModelesApprobation code={code} />
      <ReglagesVerif code={code} etat={etat} />
      {ouverte && <Detail code={code} id={ouverte} onClose={() => setOuverte(null)} onDecide={() => { setOuverte(null); charger() }} />}
    </div>
  )
}

// Image ou PDF lu avec le code admin (jamais accessible par une simple adresse)
function Piece({ code, id, f, mime, titre }) {
  const [url, setUrl] = useState('')
  const [err, setErr] = useState(false)
  useEffect(() => {
    let u = ''
    fichierDemande(code, id, f).then((x) => { u = x; setUrl(x) }).catch(() => setErr(true))
    return () => { if (u) URL.revokeObjectURL(u) }
  }, [code, id, f])
  const image = mime?.startsWith('image/')
  return (
    <div className="overflow-hidden rounded-xl ring-1 ring-slate-200">
      <p className="bg-slate-50 px-3 py-2 text-xs font-bold">{titre}</p>
      {err ? <p className="p-3 text-sm text-rouge-700">Fichier illisible</p> : !url ? <div className="h-40 animate-pulse bg-slate-100" /> : image ? (
        <a href={url} target="_blank" rel="noreferrer"><img src={url} alt={titre} className="max-h-72 w-full bg-slate-900 object-contain" /></a>
      ) : (
        <a href={url} target="_blank" rel="noreferrer" className="flex items-center gap-2 p-4 text-sm font-bold text-cta"><FileText className="h-5 w-5" /> Ouvrir le document <ExternalLink className="h-4 w-4" /></a>
      )}
    </div>
  )
}

function Infos({ titre, objet }) {
  const lignes = Object.entries(objet || {}).filter(([, v]) => v !== '' && v !== null && v !== undefined && typeof v !== 'object')
  if (!lignes.length) return null
  return (
    <div className="rounded-xl ring-1 ring-slate-200">
      <p className="bg-slate-50 px-3 py-2 text-sm font-extrabold">{titre}</p>
      <dl className="divide-y divide-slate-100 text-sm">
        {lignes.map(([k, v]) => <div key={k} className="grid grid-cols-3 gap-2 px-3 py-2"><dt className="text-slate-500">{CHAMPS[k] || k}</dt><dd className="col-span-2 whitespace-pre-line break-words font-medium">{String(v)}</dd></div>)}
      </dl>
    </div>
  )
}

function Detail({ code, id, onClose, onDecide }) {
  const [d, setD] = useState(null)
  const [appel, setAppel] = useState(false)
  const [wa, setWa] = useState(false)
  const [note, setNote] = useState('')
  const [message, setMessage] = useState('')
  const [charge, setCharge] = useState(false)
  const [modele, setModele] = useState('')
  useEffect(() => {
    lireModeles(code).then((r) => setModele(r.modeles || {})).catch(() => {})
    detailDemande(code, id).then((r) => {
      setD(r.demande); setAppel(Boolean(r.demande.controle?.appel)); setWa(Boolean(r.demande.controle?.whatsapp)); setNote(r.demande.controle?.note || ''); setMessage(r.demande.message || '')
    }).catch((e) => { toast(e.message, 'err'); onClose() })
  }, [code, id]) // eslint-disable-line react-hooks/exhaustive-deps

  async function decider(decision) {
    if (decision === 'approuvee' && !appel && !window.confirm('Tu n’as pas coché « Appel de contrôle effectué ». Approuver quand même ?')) return
    if (['refusee', 'complement'].includes(decision) && !message.trim()) return toast('Écris un message pour expliquer ta décision.', 'err')
    setCharge(true)
    try {
      await deciderDemande(code, { id, decision, message, controle: { appel, whatsapp: wa, note } })
      toast({ approuvee: 'Demande approuvée ✔ Le profil est en ligne.', refusee: 'Demande refusée.', complement: 'Complément demandé.' }[decision])
      onDecide()
    } catch (e) { toast(e.message, 'err') } finally { setCharge(false) }
  }

  return (
    <Modal titre="Dossier de vérification" onClose={onClose} large>
      {!d ? <p className="p-4 text-sm"><Loader2 className="mr-2 inline h-4 w-4 animate-spin" />Chargement…</p> : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="chip bg-night text-white">{LIBELLES_TYPE[d.type]}</span>
            <span className={`chip ${STATUTS_VERIF[d.statut]?.cls}`}>{STATUTS_VERIF[d.statut]?.label}</span>
            <span className="text-xs text-slate-500">Reçue le {dateHeure(d.at * 1000)} · compte {d.compte?.email || d.compte?.nom}</span>
          </div>
          <p className="text-xl font-extrabold">{d.resume?.titre} <span className="text-base font-semibold text-slate-500">– {d.resume?.nom}</span></p>

          <div className="rounded-xl bg-night p-4 text-white">
            <p className="text-sm text-slate-300">Code de vérification du téléphone</p>
            <p className="font-mono text-3xl font-extrabold tracking-[.3em]">{d.code}</p>
            <p className="mt-1 text-sm text-slate-300">Appelle la personne et demande-lui ce code (il s’affiche sur son écran). Ou vérifie qu’elle te l’a envoyé sur WhatsApp depuis son numéro.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <a href={telLink(d.resume?.telephone)} className="btn !bg-white !py-2 text-night"><Phone className="h-4 w-4" /> Appeler +{d.resume?.telephone}</a>
              <a href={waLink(d.resume?.telephone, `Bonjour, ici MokeeWork. Nous vérifions votre demande (${d.resume?.titre}).`)} target="_blank" rel="noreferrer" className="btn-wa !py-2"><WhatsAppIcon className="h-4 w-4" /> WhatsApp</a>
            </div>
          </div>

          <div className="grid gap-3 lg:grid-cols-2">
            <Infos titre="Identité" objet={d.donnees?.identite} />
            <Infos titre="Adresse" objet={d.donnees?.adresse} />
          </div>
          <Infos titre={d.type === 'artisan' ? 'Métier et parcours' : 'Structure'} objet={d.donnees?.pro} />

          <p className="text-lg font-extrabold">Documents (confidentiels)</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Object.entries(d.documents || {}).map(([k, x]) => x.absent ? (
              <div key={k} className="rounded-xl bg-amber-50 p-3 ring-1 ring-amber-200">
                <p className="text-xs font-bold text-amber-900">{NOMS_DOCS[k] || k} : non fourni</p>
                <p className="mt-1 whitespace-pre-line text-sm text-amber-900"><b>Raison :</b> {x.raison}</p>
              </div>
            ) : <Piece key={k} code={code} id={d.id} f={x.fichier} mime={x.mime} titre={NOMS_DOCS[k] || k} />)}
          </div>
          <p className="text-lg font-extrabold">Photos (seront publiques après approbation)</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {(d.photos || []).map((p, i) => <Piece key={p.fichier} code={code} id={d.id} f={p.fichier} mime={p.mime} titre={`Photo ${i + 1}`} />)}
          </div>

          <div className="space-y-3 rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200">
            <p className="font-extrabold">Contrôles</p>
            <label className="flex items-start gap-2 text-[15px]"><input type="checkbox" className="mt-1 h-5 w-5" checked={appel} onChange={(e) => setAppel(e.target.checked)} /> Appel de contrôle effectué : la personne m’a donné le bon code</label>
            <label className="flex items-start gap-2 text-[15px]"><input type="checkbox" className="mt-1 h-5 w-5" checked={wa} onChange={(e) => setWa(e.target.checked)} /> Code reçu sur WhatsApp depuis son numéro</label>
            <textarea rows={2} className="field" placeholder="Note privée (visible seulement par l’admin)" value={note} onChange={(e) => setNote(e.target.value)} />
            <div className="rounded-xl bg-white p-3 ring-1 ring-slate-200">
              <p className="text-sm font-bold">Message envoyé automatiquement si tu approuves ({LIBELLES_TYPE[d.type]})</p>
              <p className="mt-1 max-h-40 overflow-y-auto whitespace-pre-line text-xs text-slate-600">{modele?.[d.type] || 'Chargement…'}</p>
            </div>
            <textarea rows={2} className="field" placeholder="Message en plus (facultatif pour approuver, obligatoire pour refuser ou demander un complément)" value={message} onChange={(e) => setMessage(e.target.value)} />
            <div className="grid gap-2 sm:grid-cols-3">
              <button disabled={charge} onClick={() => decider('approuvee')} className="btn bg-brand text-white"><CheckCircle2 className="h-5 w-5" /> Approuver</button>
              <button disabled={charge} onClick={() => decider('complement')} className="btn-ghost"><MessageSquare className="h-5 w-5" /> Demander un complément</button>
              <button disabled={charge} onClick={() => decider('refusee')} className="btn bg-rouge text-white"><XCircle className="h-5 w-5" /> Refuser</button>
            </div>
            {d.statut === 'approuvee' && <p className="text-xs text-slate-500">Refuser une demande déjà approuvée retire aussi son profil, ses offres et ses formations du site.</p>}
            {['approuvee', 'refusee', 'complement'].includes(d.statut) && (
              <button disabled={charge} onClick={async () => { setCharge(true); try { await renvoyerDecision(code, d.id); toast('E-mail renvoyé ✔') } catch (e) { toast(e.message, 'err') } setCharge(false) }} className="btn-ghost w-full text-sm">
                <MessageSquare className="h-4 w-4" /> Renvoyer l’e-mail de décision à {d.compte?.email || 'la personne'}
              </button>
            )}
          </div>
        </div>
      )}
    </Modal>
  )
}

function Signalements({ code, liste, onMaj }) {
  if (!liste.length) return null
  const agir = async (cible, choix) => { try { await traiterSignalement(code, cible, choix); toast('Fait ✔'); onMaj() } catch (e) { toast(e.message, 'err') } }
  return (
    <div className="card p-5">
      <p className="flex items-center gap-2 font-extrabold"><Flag className="h-5 w-5 text-rouge" /> Signalements des visiteurs (tous appareils)</p>
      <p className="text-sm text-slate-600">Après 3 signalements, l’élément est caché automatiquement jusqu’à ta décision.</p>
      <div className="mt-3 space-y-3">
        {liste.map((s) => (
          <div key={s.cible} className="rounded-xl p-3 ring-1 ring-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold">{s.raisons?.[s.raisons.length - 1]?.titre || s.cible} <span className="text-xs text-slate-500">({s.cible})</span></p>
              <span className={`chip ${s.masque ? 'bg-rouge text-white' : 'bg-amber-50 text-amber-800'}`}>{s.n} signalement(s){s.masque ? ' · caché' : ''}</span>
            </div>
            <ul className="mt-2 space-y-1 text-sm text-slate-700">{(s.raisons || []).slice(-4).map((r, i) => <li key={i}>• <b>{r.raison}</b> {r.details && `– ${r.details}`}</li>)}</ul>
            <div className="mt-2 flex flex-wrap gap-2">
              {s.masque ? <button onClick={() => agir(s.cible, 'retablir')} className="btn-ghost !px-3 !py-1.5 text-sm"><Eye className="h-4 w-4" /> Rétablir</button>
                : <button onClick={() => agir(s.cible, 'masquer')} className="btn-ghost !px-3 !py-1.5 text-sm"><EyeOff className="h-4 w-4" /> Cacher</button>}
              <button onClick={() => agir(s.cible, 'effacer')} className="btn-ghost !px-3 !py-1.5 text-sm"><Trash2 className="h-4 w-4" /> Effacer le signalement</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function ModelesApprobation({ code }) {
  const [m, setM] = useState(null)
  useEffect(() => { lireModeles(code).then((r) => setM(r.modeles)).catch(() => {}) }, [code])
  if (!m) return null
  return (
    <form className="card space-y-3 p-5" onSubmit={async (e) => { e.preventDefault(); try { const r = await enregistrerModeles(code, m); setM(r.modeles); toast('Messages enregistrés ✔') } catch (x) { toast(x.message, 'err') } }}>
      <p className="font-extrabold">Messages automatiques d’approbation</p>
      <p className="text-sm text-slate-600">Envoyés tout seuls par e-mail quand tu approuves une demande, selon le type de compte. Tu n’as rien à coller.</p>
      {[['artisan', 'Artisan'], ['entreprise', 'Entreprise'], ['formation', 'Centre de formation']].map(([k, l]) => (
        <label key={k} className="block"><span className="text-sm font-bold">{l}</span>
          <textarea rows={7} className="field mt-1 text-sm" value={m[k] || ''} onChange={(e) => setM((x) => ({ ...x, [k]: e.target.value }))} />
        </label>
      ))}
      <button className="btn-cta w-full">Enregistrer les messages</button>
    </form>
  )
}

function ReglagesVerif({ code, etat }) {
  const [wa, setWa] = useState(etat.whatsapp || '')
  const [ancien, setAncien] = useState(''); const [nouveau, setNouveau] = useState('')
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <form className="card space-y-2 p-5" onSubmit={async (e) => { e.preventDefault(); try { await reglerWhatsApp(code, wa); toast('Numéro enregistré ✔') } catch (x) { toast(x.message, 'err') } }}>
        <p className="font-extrabold">Numéro WhatsApp de MokeeWork</p>
        <p className="text-sm text-slate-600">Les personnes t’envoient leur code de vérification sur ce numéro.</p>
        <input className="field" inputMode="tel" placeholder="243…" value={wa} onChange={(e) => setWa(e.target.value)} />
        <button className="btn-cta w-full">Enregistrer</button>
      </form>
      <form className="card space-y-2 p-5" onSubmit={async (e) => {
        e.preventDefault()
        try { await installerCodeAdmin(nouveau, ancien); retenirCodeAdmin(nouveau); toast('Code changé ✔'); setAncien(''); setNouveau('') } catch (x) { toast(x.message, 'err') }
      }}>
        <p className="font-extrabold">Changer le code d’accès</p>
        <input type="password" className="field" placeholder="Code actuel" value={ancien} onChange={(e) => setAncien(e.target.value)} autoComplete="current-password" />
        <input type="password" className="field" placeholder="Nouveau code (8 caractères ou plus)" value={nouveau} onChange={(e) => setNouveau(e.target.value)} autoComplete="new-password" />
        <button className="btn-ghost w-full">Changer</button>
      </form>
    </div>
  )
}
