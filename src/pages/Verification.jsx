import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ShieldCheck, Lock, Upload, X, Loader2, RefreshCw, Phone, BadgeCheck, Camera, FileText, AlertTriangle, CheckCircle2, ArrowLeft, Building2, Hammer, GraduationCap } from 'lucide-react'
import { Field, ErrorBox } from '../components/FormBits'
import { WhatsAppIcon } from '../components/Icons'
import { Vide, dateHeure, toast } from '../components/ui'
import { useDB, useMoi } from '../services/db'
import { METIERS, QUARTIERS } from '../data/referentiels'
import { compresserImage } from '../lib/image'
import { DOMAINES, NOMS_DOMAINES, FONCTIONS_ENTREPRISE, FONCTIONS_CENTRE, NIVEAUX_ETUDES, AUTRE } from '../data/domaines'
import { waLink } from '../lib/utils'
import {
  envoyerVerification, actualiserMesVerifications, maVerification, derniereDemande, typeDeCle, STATUTS_VERIF, LIBELLES_TYPE,
  etatVerification, dispense, APERCU, enAttenteApprobation,
} from '../lib/verification'

export const PROVINCES_RDC = ['Kinshasa', 'Kongo-Central', 'Kwango', 'Kwilu', 'Maï-Ndombe', 'Kasaï', 'Kasaï-Central', 'Kasaï-Oriental', 'Lomami', 'Sankuru',
  'Maniema', 'Sud-Kivu', 'Nord-Kivu', 'Ituri', 'Haut-Uele', 'Tshopo', 'Bas-Uele', 'Nord-Ubangi', 'Mongala', 'Sud-Ubangi', 'Équateur', 'Tshuapa',
  'Tanganyika', 'Haut-Lomami', 'Lualaba', 'Haut-Katanga']
const FORMES = ['Établissement (Ets)', 'SARL', 'SARLU', 'SA', 'SAS', 'ASBL', 'Coopérative', 'Entreprise individuelle', 'Autre']
const ICONES = { artisan: Hammer, entreprise: Building2, formation: GraduationCap }

// Documents demandés selon le type de compte
function documentsPour(type) {
  const base = [
    { k: 'carte_recto', label: 'Carte d’électeur – recto (face avant)', hint: 'Ou passeport / permis de conduire', photo: true, oblig: true },
    { k: 'carte_verso', label: 'Carte d’électeur – verso (face arrière)', photo: true, oblig: true },
    { k: 'selfie', label: 'Selfie en tenant ta carte à côté de ton visage', hint: 'Ton visage et la carte doivent être bien visibles', photo: true, oblig: true, selfie: true },
  ]
  if (type === 'artisan') return [...base,
    { k: 'cv', label: 'CV (parcours, expériences)', hint: 'PDF, Word ou photo', oblig: true },
    { k: 'diplome', label: 'Diplôme, brevet ou attestation de formation', hint: 'Facultatif, mais rassure les clients' }]
  return [...base,
    { k: 'statuts', label: type === 'formation' ? 'Statuts du centre' : 'Statuts de l’entreprise', hint: 'Même non encore validés par le Guichet unique', oblig: true },
    { k: 'rccm_doc', label: 'Document RCCM', oblig: true },
    { k: 'idnat_doc', label: 'Document Id. Nat.', oblig: true },
    { k: 'nif_doc', label: 'Numéro d’impôt (NIF) / attestation fiscale', oblig: true },
    ...(type === 'formation' ? [{ k: 'agrement_doc', label: 'Agrément ou autorisation du ministère', hint: 'Facultatif' }] : [])]
}
const CLE_BROUILLON = (cle) => `mw_brouillon_verif_${cle}`

// ================= Page /verification =================
export default function Verification() {
  const [params] = useSearchParams()
  const moi = useMoi()
  const db = useDB()
  const cle = params.get('cle') || ''
  const formulaire = params.get('form') === '1'
  const nav = useNavigate()
  useEffect(() => { actualiserMesVerifications() }, [])
  // Page d'attente : on vérifie toutes les 30 secondes ; dès l'approbation, direction l'accueil
  const attente = enAttenteApprobation(moi)
  useEffect(() => { if (!attente) return undefined; const t = setInterval(() => actualiserMesVerifications(), 30000); return () => clearInterval(t) }, [attente])
  const etait = useRef(attente)
  useEffect(() => {
    if (etait.current && !attente && moi) { toast('Ton compte est approuvé ✔ Bienvenue sur MokeeWork !'); nav('/', { replace: true }) }
    etait.current = attente
  }, [attente]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!moi) return <section className="bg-slate-50 py-12"><div className="container-x max-w-md"><Vide titre="Connecte-toi" texte="La vérification se fait depuis ton compte." action={<Link to="/bienvenue" className="btn-cta">Se connecter</Link>} /></div></section>
  // Vérifications utiles pour ce compte
  const cles = new Set(Object.keys(moi.verifications || {}))
  if (moi.role === 'artisan') cles.add('artisan')
  if (moi.role === 'formateur') cles.add('formation')
  if (moi.role === 'entreprise') { cles.add('entreprise:principale'); (db.entreprises || []).filter((e) => e.proprietaireId === moi.id).forEach((e) => cles.add(`entreprise:${e.id}`)) }
  if (cle) cles.add(cle)
  const v = maVerification(moi, cle)
  const montrerForm = cle && formulaire && (!v || ['complement', 'refusee'].includes(v.statut) || dispense(moi))

  return (
    <section className="bg-slate-50 pb-16">
      <div className="bg-night py-8 text-white">
        <div className="container-x">
          <p className="chip bg-white/10 text-white"><ShieldCheck className="h-4 w-4" /> Sécurité MokeeWork</p>
          <h1 className="mt-3 text-2xl font-extrabold sm:text-3xl">{attente && !montrerForm && maVerification(moi, cle || '')?.statut === 'en_attente' ? 'Ton compte est en attente d’approbation' : 'Vérification de ton compte'}</h1>
          {attente && <p className="mt-2 max-w-2xl rounded-xl bg-white/10 p-3 text-sm text-white">Tu pourras entrer dans le site dès que l’administrateur de MokeeWork aura approuvé ta demande. Cette page se met à jour toute seule.</p>}
          <p className="mt-1 max-w-2xl text-slate-300">Pour protéger les chercheurs d’emploi, les clients et les apprenants, chaque entreprise, artisan et centre de formation est vérifié par MokeeWork avant de publier.</p>
        </div>
      </div>
      <div className="container-x mt-6 max-w-3xl space-y-5">
        {montrerForm ? (
          <Formulaire cle={cle} moi={moi} />
        ) : (
          <>
            {dispense(moi) && <p className="rounded-xl bg-violet-50 p-3 text-sm text-violet-900">{moi.compteTest ? 'Compte TEST : tu peux publier sans vérification. Tu peux quand même essayer le formulaire.' : 'Administrateur : pas de vérification nécessaire.'}</p>}
            {[...cles].map((k) => <CarteStatut key={k} cle={k} v={maVerification(moi, k)} db={db} />)}
            {!cles.size && <Vide titre="Aucune vérification nécessaire" texte="Les vérifications concernent les entreprises, les artisans et les centres de formation." />}
          </>
        )}
      </div>
    </section>
  )
}

function nomCle(cle, db) {
  const t = typeDeCle(cle)
  if (t !== 'entreprise') return LIBELLES_TYPE[t]
  const id = cle.split(':')[1]
  const e = (db.entreprises || []).find((x) => x.id === id)
  return e ? `Entreprise « ${e.nom} »` : 'Entreprise (compte principal)'
}

function CarteStatut({ cle, v, db }) {
  const nav = useNavigate()
  const [wa, setWa] = useState('')
  const [charge, setCharge] = useState(false)
  useEffect(() => { if (v?.statut === 'en_attente' && !APERCU) etatVerification().then((r) => setWa(r.whatsapp || '')).catch(() => {}) }, [v?.statut])
  const Icone = ICONES[typeDeCle(cle)] || ShieldCheck
  const st = STATUTS_VERIF[v?.statut] || null
  const ouvrir = () => nav(`/verification?cle=${encodeURIComponent(cle)}&form=1`)
  return (
    <div className="card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-night text-white"><Icone className="h-5 w-5" /></span>
          <div><p className="font-extrabold">{nomCle(cle, db)}</p>{v && <p className="text-xs text-slate-500">Envoyée le {dateHeure(v.at)}</p>}</div>
        </div>
        {st ? <span className={`chip ${st.cls}`}>{v.statut === 'approuvee' && <BadgeCheck className="h-3.5 w-3.5" />}{st.label}</span> : <span className="chip bg-slate-100 text-slate-700">Pas encore vérifié</span>}
      </div>
      {!v && (
        <div className="mt-4">
          <p className="text-[15px] text-slate-700">Remplis le formulaire de vérification. Sans vérification, tu ne peux pas publier.</p>
          <button onClick={ouvrir} className="btn-cta mt-3 w-full sm:w-auto"><ShieldCheck className="h-5 w-5" /> Remplir le formulaire</button>
        </div>
      )}
      {v?.statut === 'en_attente' && (
        <div className="mt-4 space-y-3">
          <p className="text-[15px] text-slate-700">MokeeWork étudie ta demande. Tu recevras une notification dès qu’elle est approuvée (en général sous 48 h).</p>
          <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200">
            <p className="text-sm font-bold">Ton code de vérification du téléphone</p>
            <p className="mt-1 font-mono text-3xl font-extrabold tracking-[.3em] text-night">{v.code}</p>
            <p className="mt-2 text-sm text-slate-600"><Phone className="mr-1 inline h-4 w-4" />MokeeWork peut t’appeler pour un contrôle : on te demandera ce code.</p>
            {wa && <a href={waLink(wa, `MokeeWork – vérification de mon compte. Mon code : ${v.code}`)} target="_blank" rel="noreferrer" className="btn-wa mt-3 w-full sm:w-auto"><WhatsAppIcon className="h-5 w-5" /> Envoyer le code sur WhatsApp</a>}
          </div>
          <button disabled={charge} onClick={async () => { setCharge(true); await actualiserMesVerifications(); setCharge(false) }} className="btn-ghost w-full sm:w-auto">{charge ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Actualiser</button>
        </div>
      )}
      {v?.statut === 'approuvee' && <p className="mt-4 flex items-center gap-2 rounded-xl bg-brand-50 p-3 text-[15px] font-semibold text-brand-700"><CheckCircle2 className="h-5 w-5" /> Compte vérifié : tu peux publier. Le badge vert « Vérifié » s’affiche sur ton profil.</p>}
      {['complement', 'refusee'].includes(v?.statut) && (
        <div className="mt-4">
          {v.message && <p className="rounded-xl bg-sky-50 p-3 text-[15px] text-sky-900"><b>Message de MokeeWork :</b> {v.message}</p>}
          <button onClick={ouvrir} className="btn-cta mt-3 w-full sm:w-auto">Corriger et renvoyer ma demande</button>
        </div>
      )}
    </div>
  )
}

// ================= Formulaire =================
function Formulaire({ cle, moi }) {
  const db = useDB()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const type = typeDeCle(cle)
  const entId = type === 'entreprise' ? cle.split(':')[1] : null
  const ent = entId && entId !== 'principale' ? (db.entreprises || []).find((e) => e.id === entId) : null
  const DOCS = useMemo(() => documentsPour(type), [type])
  // Brouillon (sans les fichiers) : rien n'est perdu si la page se ferme
  const [f, setF] = useState(() => {
    let b = null
    try { b = JSON.parse(localStorage.getItem(CLE_BROUILLON(cle)) || 'null') } catch { /* ignore */ }
    if (!b) { const autre = derniereDemande(moi); try { b = autre ? JSON.parse(localStorage.getItem(CLE_BROUILLON(autre.cle)) || 'null') : null } catch { /* ignore */ } if (b) b = { identite: b.identite, adresse: b.adresse } }
    const [prenom, ...reste] = String(moi.nom || '').split(' ')
    return {
      identite: { prenom: prenom || '', nom: reste.join(' '), postnom: '', sexe: '', naissance: '', nationalite: 'Congolaise', telephone: moi.telephone || '', whatsapp: '', email: moi.email || '', ...(b?.identite || {}) },
      adresse: { province: 'Kinshasa', ville: 'Kinshasa', commune: moi.quartier || '', quartier: '', avenue: '', repere: '', ...(b?.adresse || {}) },
      pro: { raisonSociale: ent?.nom || (type === 'formation' ? moi.formateur?.organisme : type === 'entreprise' ? moi.entreprise : '') || '', rccm: ent?.rccm || '', ...(b?.pro || {}) },
    }
  })
  const [fichiers, setFichiers] = useState({})
  const [photos, setPhotos] = useState([])
  const [absents, setAbsents] = useState({})
  const [engagement, setEngagement] = useState(false)
  const [erreur, setErreur] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const set = (groupe, k) => (e) => setF((x) => ({ ...x, [groupe]: { ...x[groupe], [k]: e.target.value } }))
  const setVal = (groupe, k, v) => setF((x) => ({ ...x, [groupe]: { ...x[groupe], [k]: v } }))
  useEffect(() => { try { localStorage.setItem(CLE_BROUILLON(cle), JSON.stringify(f)) } catch { /* plein */ } }, [f, cle])

  async function choisirFichier(k, file, photo) {
    if (!file) return
    try {
      if (file.type.startsWith('image/')) {
        const url = await compresserImage(file, 1600, 0.82)
        const blob = await (await fetch(url)).blob()
        setFichiers((x) => ({ ...x, [k]: new File([blob], `${k}.jpg`, { type: 'image/jpeg' }) }))
      } else {
        if (photo) throw new Error('Envoie une photo (JPG ou PNG).')
        if (file.size > 8 * 1024 * 1024) throw new Error('Fichier trop lourd : 8 Mo maximum.')
        setFichiers((x) => ({ ...x, [k]: file }))
      }
      setAbsents((x) => ({ ...x, [k]: undefined }))
    } catch (e) { toast(e.message, 'err') }
  }
  async function ajouterPhotos(liste) {
    const nouveaux = []
    for (const file of [...liste].slice(0, 8 - photos.length)) {
      try { const url = await compresserImage(file, 1400, 0.8); nouveaux.push({ url, file: new File([await (await fetch(url)).blob()], 'photo.jpg', { type: 'image/jpeg' }) }) } catch (e) { toast(e.message, 'err') }
    }
    setPhotos((p) => [...p, ...nouveaux].slice(0, 8))
  }

  async function envoyer(e) {
    e.preventDefault()
    setErreur('')
    const I = f.identite, A = f.adresse, P = f.pro
    const requis = [
      [I.nom, 'ton nom'], [I.prenom, 'ton prénom'], [I.telephone, 'ton téléphone'], [I.niveau, 'ton niveau d’études'], [I.domaine, 'ton domaine'], [I.profession, 'ta profession'],
      [A.commune, 'la commune'], [A.quartier, 'le quartier'], [A.avenue, 'l’avenue et le numéro'], [P.experience, 'les années d’expérience'], [P.parcours, 'le parcours'], [P.presentation, 'la présentation publique'],
      ...(type === 'artisan' ? [[P.metier, 'ton métier']] : [[I.fonction, 'qui tu es dans la structure'], [P.raisonSociale, 'le nom de la structure'], [P.forme, 'la forme juridique'], [type === 'formation' ? P.domaines : P.secteur, 'le domaine']]),
    ]
    const vide = requis.find(([v]) => !String(v || '').trim())
    if (vide) return setErreur(`Indique ${vide[1]}.`)
    const manque = DOCS.filter((d) => d.oblig && !fichiers[d.k] && !(absents[d.k] !== undefined && absents[d.k].trim().length >= 15))
    if (manque.length) return setErreur(`Ajoute « ${manque[0].label} » ou coche « Je n’ai pas ce document » et explique pourquoi (au moins 15 caractères).`)
    if (photos.length < 2) return setErreur('Ajoute au moins 2 photos.')
    if (!engagement) return setErreur('Coche la déclaration sur l’honneur.')
    setEnvoi(true)
    try {
      const abs = {}
      Object.entries(absents).forEach(([k, raison]) => { if (raison !== undefined && !fichiers[k]) abs[k] = raison })
      const fs = { ...fichiers }
      photos.forEach((p, i) => { fs[`photo_${i}`] = p.file })
      await envoyerVerification({ cle, donnees: { ...f, absents: abs, engagement: true, resume: type === 'artisan' ? f.pro.metier : f.pro.raisonSociale }, fichiers: fs })
      toast('Demande envoyée ✔ MokeeWork va la vérifier.')
      const retour = params.get('retour')
      nav(retour && retour.startsWith('/') ? retour : `/verification?cle=${encodeURIComponent(cle)}`, { replace: true })
    } catch (err) { setErreur(err.message) } finally { setEnvoi(false) }
  }

  const titrePhotos = type === 'artisan' ? 'Photos de tes réalisations et de ton atelier' : type === 'formation' ? 'Photos de la salle de formation, du matériel et de l’enseigne' : 'Photos de vos locaux, de l’enseigne et de l’endroit où la personne va travailler'
  return (
    <form onSubmit={envoyer} className="space-y-5" noValidate>
      <button type="button" onClick={() => nav(-1)} className="inline-flex items-center gap-1 text-sm font-semibold text-slate-600"><ArrowLeft className="h-4 w-4" /> Retour</button>
      <div className="card p-5">
        <p className="text-lg font-extrabold">Formulaire de vérification – {nomCle(cle, db)}</p>
        <p className="mt-1 text-sm text-slate-600">Tous les champs sont importants. Si un document te manque, envoie quand même ta demande en expliquant pourquoi : l’administrateur étudie chaque dossier.</p>
      </div>

      <Section titre={type === 'artisan' ? '1. Qui es-tu ?' : '1. Le responsable'}>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Nom *"><input className="field" required value={f.identite.nom} onChange={set('identite', 'nom')} /></Field>
          <Field label="Postnom"><input className="field" value={f.identite.postnom} onChange={set('identite', 'postnom')} /></Field>
          <Field label="Prénom *"><input className="field" required value={f.identite.prenom} onChange={set('identite', 'prenom')} /></Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Sexe"><select className="field" value={f.identite.sexe} onChange={set('identite', 'sexe')}><option value="">—</option><option>Homme</option><option>Femme</option></select></Field>
          <Field label="Date de naissance"><input type="date" className="field" value={f.identite.naissance} onChange={set('identite', 'naissance')} /></Field>
          <Field label="Nationalité"><input className="field" value={f.identite.nationalite} onChange={set('identite', 'nationalite')} /></Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Téléphone *" hint="MokeeWork t’appellera sur ce numéro"><input className="field" inputMode="tel" required placeholder="+243 …" value={f.identite.telephone} onChange={set('identite', 'telephone')} /></Field>
          <Field label="WhatsApp (si différent)"><input className="field" inputMode="tel" value={f.identite.whatsapp} onChange={set('identite', 'whatsapp')} /></Field>
          <Field label="E-mail"><input type="email" className="field" value={f.identite.email} onChange={set('identite', 'email')} /></Field>
        </div>
        {type !== 'artisan' && <ChoixAvecAutre label={type === 'formation' ? 'Qui es-tu dans le centre ? *' : 'Qui es-tu dans l’entreprise ? *'} options={type === 'formation' ? FONCTIONS_CENTRE.filter((x) => x !== 'Autre') : FONCTIONS_ENTREPRISE.filter((x) => x !== 'Autre')} value={f.identite.fonction || ''} onChange={(v) => setVal('identite', 'fonction', v)} />}
        <div className="grid gap-3 sm:grid-cols-3">
          <ChoixAvecAutre label="Niveau d’études *" options={NIVEAUX_ETUDES.filter((x) => x !== 'Autre')} value={f.identite.niveau || ''} onChange={(v) => setVal('identite', 'niveau', v)} />
          <ChoixAvecAutre label="Ton domaine *" hint="Ex. Construction et BTP" options={NOMS_DOMAINES} value={f.identite.domaine || ''} onChange={(v) => setF((x) => ({ ...x, identite: { ...x.identite, domaine: v, profession: '' } }))} />
          <ChoixAvecAutre label="Ta profession *" hint="Ex. ingénieur, architecte, maçon…" options={DOMAINES[f.identite.domaine] || []} value={f.identite.profession || ''} onChange={(v) => setVal('identite', 'profession', v)} />
        </div>
      </Section>

      <Section titre={`2. Adresse ${type === 'artisan' ? '(atelier ou domicile)' : 'du siège / des locaux'}`}>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Province *"><select className="field" value={f.adresse.province} onChange={set('adresse', 'province')}>{PROVINCES_RDC.map((p) => <option key={p}>{p}</option>)}</select></Field>
          <Field label="Ville / territoire *"><input className="field" value={f.adresse.ville} onChange={set('adresse', 'ville')} /></Field>
          <Field label="Commune *">{f.adresse.province === 'Kinshasa' ? <select className="field" value={f.adresse.commune} onChange={set('adresse', 'commune')}><option value="">—</option>{QUARTIERS.map((q) => <option key={q}>{q}</option>)}</select> : <input className="field" value={f.adresse.commune} onChange={set('adresse', 'commune')} />}</Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Quartier *"><input className="field" value={f.adresse.quartier} onChange={set('adresse', 'quartier')} /></Field>
          <Field label="Avenue et numéro *"><input className="field" placeholder="Ex. Av. Kasa-Vubu n° 12" value={f.adresse.avenue} onChange={set('adresse', 'avenue')} /></Field>
          <Field label="Point de repère"><input className="field" placeholder="Ex. en face de l’église…" value={f.adresse.repere} onChange={set('adresse', 'repere')} /></Field>
        </div>
      </Section>

      <Section titre={type === 'artisan' ? '3. Ton métier et ton parcours' : type === 'formation' ? '3. Le centre de formation' : '3. L’entreprise'}>
        {type === 'artisan' ? (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Métier principal *"><select className="field" value={f.pro.metier || ''} onChange={set('pro', 'metier')}><option value="">—</option>{METIERS.map((m) => <option key={m}>{m}</option>)}</select></Field>
              <Field label="Années d’expérience *"><input type="number" min="0" max="60" className="field" value={f.pro.experience || ''} onChange={set('pro', 'experience')} /></Field>
              <Field label="Langues parlées"><input className="field" placeholder="Français, Lingala…" value={f.pro.langues || ''} onChange={set('pro', 'langues')} /></Field>
            </div>
            <Field label="Spécialités"><input className="field" placeholder="Ex. installation électrique, dépannage…" value={f.pro.specialites || ''} onChange={set('pro', 'specialites')} /></Field>
            <Field label="Ton parcours *" hint="Où as-tu appris ? Où as-tu travaillé ? Depuis quand ?"><textarea rows={4} className="field" value={f.pro.parcours || ''} onChange={set('pro', 'parcours')} /></Field>
            <Field label="Références (anciens clients ou patrons)" hint="Nom et téléphone : MokeeWork peut les appeler"><textarea rows={2} className="field" value={f.pro.references || ''} onChange={set('pro', 'references')} /></Field>
          </>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={type === 'formation' ? 'Nom du centre *' : 'Raison sociale *'}><input className="field" value={f.pro.raisonSociale || ''} onChange={set('pro', 'raisonSociale')} /></Field>
              <Field label="Forme juridique"><select className="field" value={f.pro.forme || ''} onChange={set('pro', 'forme')}><option value="">—</option>{FORMES.map((x) => <option key={x}>{x}</option>)}</select></Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <ChoixAvecAutre label={type === 'formation' ? 'Domaine de formation *' : 'Domaine de l’entreprise *'} options={NOMS_DOMAINES} value={(type === 'formation' ? f.pro.domaines : f.pro.secteur) || ''} onChange={(v) => setVal('pro', type === 'formation' ? 'domaines' : 'secteur', v)} />
              <Field label="Date de création"><input type="date" className="field" value={f.pro.creation || ''} onChange={set('pro', 'creation')} /></Field>
              <Field label="Années d’expérience *"><input type="number" min="0" max="100" className="field" value={f.pro.experience || ''} onChange={set('pro', 'experience')} /></Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="N° RCCM"><input className="field" placeholder="CD/KNG/RCCM/…" value={f.pro.rccm || ''} onChange={set('pro', 'rccm')} /></Field>
              <Field label="N° Id. Nat."><input className="field" value={f.pro.idnat || ''} onChange={set('pro', 'idnat')} /></Field>
              <Field label="N° impôt (NIF)"><input className="field" value={f.pro.nif || ''} onChange={set('pro', 'nif')} /></Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label={type === 'formation' ? 'Nombre de formateurs' : 'Nombre d’employés'}><input type="number" min="0" className="field" value={f.pro.employes || ''} onChange={set('pro', 'employes')} /></Field>
              {type === 'formation' && <Field label="Places dans la salle"><input type="number" min="0" className="field" value={f.pro.capacite || ''} onChange={set('pro', 'capacite')} /></Field>}
              <Field label="E-mail pro" hint={type === 'entreprise' ? 'Pour recevoir les candidatures' : ''}><input type="email" className="field" value={f.pro.emailPro || ''} onChange={set('pro', 'emailPro')} /></Field>
              <Field label="Site web / page Facebook"><input className="field" value={f.pro.site || ''} onChange={set('pro', 'site')} /></Field>
            </div>
            <Field label={type === 'formation' ? 'Parcours du centre *' : 'Parcours de l’entreprise *'} hint="Depuis quand ? Quelles réalisations ? Quels clients ?"><textarea rows={4} className="field" value={f.pro.parcours || ''} onChange={set('pro', 'parcours')} /></Field>
          </>
        )}
        <Field label="Présentation publique *" hint="Visible par les visiteurs sur ton profil"><textarea rows={3} className="field" value={f.pro.presentation || ''} onChange={set('pro', 'presentation')} /></Field>
        <Field label="Numéro à montrer au public" hint="Laisse vide pour utiliser ton téléphone"><input className="field" inputMode="tel" value={f.pro.telephonePublic || ''} onChange={set('pro', 'telephonePublic')} /></Field>
      </Section>

      <Section titre="4. Documents">
        <div className="flex gap-3 rounded-xl bg-brand-50 p-4 text-[15px] text-brand-800 ring-1 ring-brand/20">
          <Lock className="mt-0.5 h-5 w-5 shrink-0" />
          <p><b>N’aie pas peur : tes documents sont confidentiels.</b> Ta carte, ton selfie, ton CV et tes papiers vont directement dans la base de données sécurisée de MokeeWork. Seul l’administrateur les voit, uniquement pour vérifier ton compte. Ils ne sont jamais publiés ni partagés.</p>
        </div>
        {DOCS.map((d) => (
          <ChampDocument key={d.k} d={d} fichier={fichiers[d.k]} absent={absents[d.k]}
            onFichier={(file) => choisirFichier(d.k, file, d.photo)} onRetirer={() => setFichiers((x) => ({ ...x, [d.k]: undefined }))}
            onAbsent={(val) => setAbsents((x) => ({ ...x, [d.k]: val }))} />
        ))}
      </Section>

      <Section titre={`5. ${titrePhotos}`}>
        <p className="text-sm text-slate-600">Au moins 2 photos, 8 au maximum. Ces photos s’afficheront sur ton profil public une fois vérifié.</p>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {photos.map((p, i) => (
            <div key={i} className="relative aspect-square overflow-hidden rounded-xl bg-slate-100">
              <img src={p.url} alt="" className="h-full w-full object-cover" />
              <button type="button" onClick={() => setPhotos((x) => x.filter((_, j) => j !== i))} className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full bg-black/60 text-white" aria-label="Retirer"><X className="h-4 w-4" /></button>
            </div>
          ))}
          {photos.length < 8 && (
            <label className="grid aspect-square cursor-pointer place-items-center rounded-xl border-2 border-dashed border-slate-300 bg-white text-center text-xs font-semibold text-slate-600">
              <span><Camera className="mx-auto mb-1 h-6 w-6" />Ajouter</span>
              <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { ajouterPhotos(e.target.files); e.target.value = '' }} />
            </label>
          )}
        </div>
      </Section>

      <div className="card space-y-4 p-5">
        <label className="flex items-start gap-3 text-[15px]">
          <input type="checkbox" checked={engagement} onChange={(e) => setEngagement(e.target.checked)} className="mt-1 h-5 w-5 accent-cta" />
          <span>Je déclare sur l’honneur que ces informations sont vraies. Je sais qu’une fausse déclaration ou une offre mensongère entraîne la suppression de mon compte.</span>
        </label>
        <ErrorBox message={erreur} />
        <button disabled={envoi} className="btn-cta w-full">{envoi ? <><Loader2 className="h-5 w-5 animate-spin" /> Envoi en cours…</> : <><ShieldCheck className="h-5 w-5" /> Envoyer ma demande de vérification</>}</button>
        <p className="text-center text-xs text-slate-500">Après l’envoi, l’administrateur de MokeeWork étudie ton dossier et peut t’appeler.</p>
      </div>
    </form>
  )
}

function Section({ titre, children }) {
  return <div className="card space-y-3 p-5"><p className="text-lg font-extrabold">{titre}</p>{children}</div>
}

function ChampDocument({ d, fichier, absent, onFichier, onRetirer, onAbsent }) {
  const aucun = absent !== undefined
  return (
    <div className="rounded-xl p-3 ring-1 ring-slate-200">
      <p className="text-sm font-bold">{d.label} {d.oblig && <span className="text-rouge">*</span>}</p>
      {d.hint && <p className="text-xs text-slate-500">{d.hint}</p>}
      {!aucun && (fichier ? (
        <div className="mt-2 flex items-center gap-2 rounded-lg bg-brand-50 px-3 py-2 text-sm font-semibold text-brand-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" /><span className="min-w-0 flex-1 truncate">{fichier.name}</span>
          <button type="button" onClick={onRetirer} className="text-slate-500" aria-label="Retirer"><X className="h-4 w-4" /></button>
        </div>
      ) : (
        <label className="mt-2 flex cursor-pointer items-center gap-3 rounded-lg border-2 border-dashed border-slate-200 bg-slate-50 px-3 py-3 text-sm font-semibold">
          {d.photo ? <Camera className="h-5 w-5 text-night" /> : <Upload className="h-5 w-5 text-night" />} {d.photo ? 'Prendre ou choisir une photo' : 'Choisir le fichier'}
          <input type="file" className="sr-only" accept={d.photo ? 'image/*' : '.pdf,.doc,.docx,image/*'} {...(d.selfie ? { capture: 'user' } : {})} onChange={(e) => { onFichier(e.target.files?.[0]); e.target.value = '' }} />
        </label>
      ))}
      {!fichier && (
        <label className="mt-2 flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={aucun} onChange={(e) => onAbsent(e.target.checked ? '' : undefined)} className="h-4 w-4" /> Je n’ai pas ce document
        </label>
      )}
      {aucun && (
        <textarea rows={2} className="field mt-2" placeholder="Explique pourquoi (ex. RCCM en cours au Guichet unique depuis mars…)" value={absent} onChange={(e) => onAbsent(e.target.value)} />
      )}
    </div>
  )
}

// ================= Bloc affiché à la place du paiement tant que le compte n'est pas vérifié =================
export function BlocVerification({ cle, retour }) {
  const moi = useMoi()
  const db = useDB()
  const v = maVerification(moi, cle)
  useEffect(() => { actualiserMesVerifications() }, [])
  const st = STATUTS_VERIF[v?.statut]
  return (
    <div className="card overflow-hidden">
      <div className="flex items-center gap-3 bg-night p-5 text-white">
        <ShieldCheck className="h-8 w-8 shrink-0 text-emerald-300" />
        <div><p className="text-lg font-extrabold">Vérification obligatoire avant de publier</p><p className="text-sm text-slate-300">{nomCle(cle, db)}</p></div>
      </div>
      <div className="space-y-3 p-5 text-[15px]">
        {!v && <p>Pour protéger les utilisateurs contre les fausses offres et les arnaques, MokeeWork vérifie chaque compte pro. Remplis le formulaire (identité, adresse, documents, photos). Après l’approbation, tu pourras payer et publier.</p>}
        {v && st && <p><span className={`chip ${st.cls}`}>{st.label}</span></p>}
        {v?.statut === 'en_attente' && <p>Ta demande est en cours d’étude. Tu pourras publier dès qu’elle est approuvée. Ton brouillon reste enregistré.</p>}
        {v?.message && <p className="rounded-xl bg-sky-50 p-3 text-sky-900"><b>Message de MokeeWork :</b> {v.message}</p>}
        {(!v || ['complement', 'refusee'].includes(v.statut)) && <Link to={`/verification?cle=${encodeURIComponent(cle)}&form=1${retour ? `&retour=${encodeURIComponent(retour)}` : ''}`} className="btn-cta w-full"><ShieldCheck className="h-5 w-5" /> {v ? 'Corriger ma demande' : 'Remplir le formulaire de vérification'}</Link>}
        {v?.statut === 'en_attente' && <Link to={`/verification?cle=${encodeURIComponent(cle)}`} className="btn-ghost w-full">Voir ma demande</Link>}
        <p className="flex items-center gap-2 text-xs text-slate-500"><AlertTriangle className="h-4 w-4" /> Tes documents restent confidentiels : seul l’administrateur les voit.</p>
      </div>
    </div>
  )
}

// Liste déroulante avec « Autre » : un champ apparaît pour écrire soi-même
function ChoixAvecAutre({ label, hint, options, value, onChange }) {
  const [libre, setLibre] = useState(Boolean(value) && !options.includes(value))
  const autre = libre || (Boolean(value) && !options.includes(value))
  return (
    <Field label={label} hint={hint}>
      <select className="field" value={autre ? AUTRE : value} onChange={(e) => { if (e.target.value === AUTRE) { setLibre(true); onChange('') } else { setLibre(false); onChange(e.target.value) } }}>
        <option value="">— Choisir —</option>
        {options.map((o) => <option key={o}>{o}</option>)}
        <option>{AUTRE}</option>
      </select>
      {autre && <input className="field mt-2" autoFocus placeholder="Écris ici" value={value} onChange={(e) => onChange(e.target.value)} />}
    </Field>
  )
}
