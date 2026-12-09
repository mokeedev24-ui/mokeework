// Blocs ajoutés au profil (rien n'est retiré de l'existant) :
// progression du profil, coordonnées, profil public artisan, réalisations,
// parcours du candidat, infos entreprise
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Circle, Loader2, Plus, Trash2, Share2, Copy, FileText, Upload, BadgeCheck, Save, MapPin, Mail, Phone } from 'lucide-react'
import { Field, ErrorBox } from '../components/FormBits'
import { toast } from '../components/ui'
import { EditeurRealisations, problemeRealisations } from '../components/Realisations'
import { useMoi } from '../services/db'
import { majProfil, afficherTel } from '../services/api'
import { saveFichier, lireFichier, cleCvProfil, cvAccepte, FORMATS_CV } from '../services/fichiers'
import { useMonnaie } from '../lib/monnaie'
import { waLink } from '../lib/utils'
import { QUARTIERS } from '../data/referentiels'
import { SITE } from '../config'

export const LANGUES = ['Français', 'Lingala', 'Swahili', 'Kikongo', 'Tshiluba', 'Anglais', 'Portugais']

// Onglet piloté par ?onglet=… (les liens du menu ouvrent directement le bon onglet)
export function useOnglet(defaut, valides) {
  const [params, setParams] = useSearchParams()
  const demande = params.get('onglet')
  const [onglet, setOngletLocal] = useState(valides.includes(demande) ? demande : defaut)
  useEffect(() => { if (demande && valides.includes(demande)) setOngletLocal(demande) }, [demande]) // eslint-disable-line react-hooks/exhaustive-deps
  const setOnglet = (o) => { setOngletLocal(o); const p = new URLSearchParams(params); p.set('onglet', o); setParams(p, { replace: true }) }
  return [onglet, setOnglet]
}

// ---------- Progression du profil ----------
export function ProgressionProfil({ moi, artisan, ouvrir }) {
  const etapes = [
    ...(moi.role === 'formateur' ? [] : [['Photo de profil', Boolean(moi.photo), 'profil']]),
    ['Adresse complète', Boolean(moi.adresse?.avenue), 'profil'],
    ['E-mail', Boolean(moi.email), 'profil'],
    ['Description', Boolean(moi.description?.trim()), 'profil'],
  ]
  if (moi.role === 'candidat') {
    etapes.push(['Niveau d’études', Boolean(moi.parcours?.etudes), 'parcours'])
    etapes.push(['Compétences', Boolean(moi.parcours?.competences?.length), 'parcours'])
    etapes.push(['Expériences', Boolean(moi.parcours?.experiences?.length), 'parcours'])
    etapes.push(['CV enregistré', Boolean(moi.parcours?.cvNom), 'parcours'])
  }
  if (moi.role === 'artisan' && artisan) {
    etapes.push(['Réalisations (3 minimum)', !problemeRealisations(artisan.realisations?.filter((r) => r.cle || r.unsplash) || []) || !artisan.custom, 'realisations'])
    etapes.push(['Communes d’intervention', Boolean(artisan.zones?.length), 'profil'])
    etapes.push(['Horaires', Boolean(artisan.horaires), 'profil'])
    etapes.push(['Pièce d’identité', Boolean(artisan.documentsOk), 'profil'])
  }
  if (moi.role === 'apprenant') {
    etapes.push(['Centres d’intérêt', Boolean(moi.apprenant?.interets?.length), 'interets'])
    etapes.push(['Niveau d’études', Boolean(moi.apprenant?.niveau), 'interets'])
  }
  if (moi.role === 'formateur') {
    etapes.push(['Domaines de formation', Boolean(moi.formateur?.domaines?.length), 'profil'])
    etapes.push(['Logo du centre', Boolean(moi.photo), 'profil'])
  }
  if (moi.role === 'entreprise') {
    etapes.push(['Secteur d’activité', Boolean(moi.infosEntreprise?.secteur), 'profil'])
    etapes.push(['RCCM / Id. Nat.', Boolean(moi.infosEntreprise?.rccm), 'profil'])
  }
  const faits = etapes.filter((e) => e[1]).length
  const pct = Math.round((faits / etapes.length) * 100)
  const manquants = etapes.filter((e) => !e[1])
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="font-extrabold">Profil complété à {pct} %</p>
        {pct === 100 && <span className="chip bg-brand text-white"><BadgeCheck className="h-3.5 w-3.5" /> Complet</span>}
      </div>
      <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-cta transition-all" style={{ width: `${pct}%` }} />
      </div>
      {manquants.length > 0 && (
        <>
          <p className="mt-3 text-sm text-slate-600">Un profil complet inspire confiance et reçoit plus de réponses. Il manque :</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {manquants.map(([l, , o]) => (
              <li key={l}><button onClick={() => ouvrir(o)} className="chip bg-cta-50 !py-1.5 text-cta-700 hover:bg-cta/10"><Circle className="h-3 w-3" /> {l}</button></li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

// ---------- Coordonnées ----------
export function CarteCoordonnees() {
  const moi = useMoi()
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState('')
  async function sauver(e) {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget))
    setErreur(''); setEnvoi(true)
    try {
      await majProfil({ email: f.email.trim(), telephone: f.telephone, quartier: f.commune, adresse: { quartier: f.quartierAdresse.trim(), avenue: f.avenue.trim(), numero: f.numero.trim() } })
      toast('Coordonnées enregistrées')
    } catch (x) { setErreur(x.message) }
    setEnvoi(false)
  }
  return (
    <form onSubmit={sauver} className="card space-y-4 p-5">
      <h2 className="text-lg font-extrabold">Mes coordonnées</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Téléphone WhatsApp"><input name="telephone" type="tel" inputMode="tel" required defaultValue={afficherTel(moi.telephone)} className="field" /></Field>
        <Field label="E-mail"><input name="email" type="email" defaultValue={moi.email || ''} className="field" placeholder="toi@gmail.com" /></Field>
      </div>
      <Field label="Commune">
        <select name="commune" defaultValue={moi.quartier} className="field">{QUARTIERS.map((q) => <option key={q}>{q}</option>)}</select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Quartier"><input name="quartierAdresse" defaultValue={moi.adresse?.quartier || ''} className="field" /></Field>
        <Field label="Avenue"><input name="avenue" defaultValue={moi.adresse?.avenue || ''} className="field" /></Field>
      </div>
      <Field label="Numéro"><input name="numero" defaultValue={moi.adresse?.numero || ''} className="field" /></Field>
      <ErrorBox message={erreur} />
      <button disabled={envoi} className="btn-cta w-full">{envoi ? <Loader2 className="h-5 w-5 animate-spin" /> : <Save className="h-5 w-5" />} Enregistrer mes coordonnées</button>
    </form>
  )
}

export function ResumeCoordonnees({ moi }) {
  return (
    <div className="card grid gap-2 p-5 text-[15px]">
      <p className="flex items-center gap-2"><Phone className="h-4 w-4 text-brand" /> {afficherTel(moi.telephone)}</p>
      {moi.email && <p className="flex items-center gap-2 break-all"><Mail className="h-4 w-4 shrink-0 text-brand" /> {moi.email}</p>}
      <p className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand" /> {[moi.adresse?.avenue, moi.adresse?.numero && `n° ${moi.adresse.numero}`, moi.adresse?.quartier, moi.quartier].filter(Boolean).join(', ') || 'Adresse à compléter'}</p>
    </div>
  )
}

// ---------- Profil public de l'artisan ----------
export function ProfilPublicArtisan({ artisan }) {
  const [zones, setZones] = useState(artisan.zones?.length ? artisan.zones : [artisan.quartier])
  const [horaires, setHoraires] = useState(artisan.horaires || '')
  const [langues, setLangues] = useState(artisan.langues || ['Français', 'Lingala'])
  const [services, setServices] = useState(artisan.services || [])
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState('')
  const { fmt } = useMonnaie()
  const lien = `https://${SITE.domaine}/artisan/${artisan.id}`
  const bascule = (l, set, v) => set(l.includes(v) ? l.filter((x) => x !== v) : [...l, v])

  async function sauver() {
    if (!zones.length) return setErreur('Choisis au moins une commune.')
    if (services.some((s) => !s.nom.trim() || !(Number(s.prix) > 0))) return setErreur('Chaque service doit avoir un nom et un prix.')
    setErreur(''); setEnvoi(true)
    try { await majProfil({ zones, horaires: horaires.trim(), langues, services: services.map((s) => ({ nom: s.nom.trim(), prix: Number(s.prix) })) }); toast('Profil public enregistré') } catch (x) { setErreur(x.message) }
    setEnvoi(false)
  }

  return (
    <div className="card space-y-5 p-5">
      <h2 className="text-lg font-extrabold">Mon profil public</h2>
      <div className="rounded-xl bg-slate-50 p-3">
        <p className="text-sm font-bold">Lien de mon profil</p>
        <p className="mt-1 break-all font-mono text-xs text-slate-600">{lien}</p>
        <div className="mt-2 grid grid-cols-3 gap-2">
          <Link to={`/artisan/${artisan.id}`} className="btn-ghost !px-2 !py-2 text-sm">Voir</Link>
          <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(lien); toast('Lien copié') } catch { toast('Copie impossible ici', 'err') } }} className="btn-ghost !px-2 !py-2 text-sm"><Copy className="h-4 w-4" /> Copier</button>
          <a href={waLink('', `Voici mon profil MokeeWork (${artisan.metier}) : ${lien}`)} target="_blank" rel="noopener noreferrer" className="btn-wa !px-2 !py-2 text-sm"><Share2 className="h-4 w-4" /> Partager</a>
        </div>
      </div>

      <div>
        <p className="label">Communes où je me déplace</p>
        <div className="flex flex-wrap gap-2">
          {QUARTIERS.map((q) => (
            <button type="button" key={q} onClick={() => bascule(zones, setZones, q)} aria-pressed={zones.includes(q)}
              className={`rounded-full px-3 py-1.5 text-sm font-semibold ring-1 ${zones.includes(q) ? 'bg-night text-white ring-night' : 'bg-white text-slate-700 ring-slate-200'}`}>{q}</button>
          ))}
        </div>
      </div>

      <Field label="Jours et heures de travail"><input value={horaires} onChange={(e) => setHoraires(e.target.value)} className="field" placeholder="Ex : Lundi – samedi, 8 h – 18 h. Urgences le dimanche." /></Field>

      <div>
        <p className="label">Langues parlées</p>
        <div className="flex flex-wrap gap-2">
          {LANGUES.map((l) => (
            <button type="button" key={l} onClick={() => bascule(langues, setLangues, l)} aria-pressed={langues.includes(l)}
              className={`rounded-full px-3 py-1.5 text-sm font-semibold ring-1 ${langues.includes(l) ? 'bg-night text-white ring-night' : 'bg-white text-slate-700 ring-slate-200'}`}>{l}</button>
          ))}
        </div>
      </div>

      <div>
        <p className="label">Mes services et prix ({artisan.devise || 'CDF'})</p>
        <ul className="space-y-2">
          {services.map((sv, i) => (
            <li key={i} className="grid grid-cols-[minmax(0,1fr)_110px_auto] gap-2">
              <input value={sv.nom} onChange={(e) => setServices(services.map((x, j) => (j === i ? { ...x, nom: e.target.value } : x)))} className="field !py-2" placeholder="Service" aria-label="Nom du service" />
              <input value={sv.prix} onChange={(e) => setServices(services.map((x, j) => (j === i ? { ...x, prix: e.target.value } : x)))} type="number" min={0} step="any" inputMode="decimal" className="field !py-2" aria-label="Prix" />
              <button type="button" onClick={() => setServices(services.filter((_, j) => j !== i))} className="grid h-11 w-11 place-items-center rounded-xl text-rouge hover:bg-rouge-50" aria-label="Retirer le service"><Trash2 className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => setServices([...services, { nom: '', prix: '' }])} className="btn-ghost mt-2 !py-2 text-sm"><Plus className="h-4 w-4" /> Ajouter un service</button>
        {services[0]?.prix > 0 && <p className="mt-1 text-xs text-slate-600">Exemple d'affichage : {services[0].nom} – {fmt(Number(services[0].prix), artisan.devise)}</p>}
      </div>

      <ErrorBox message={erreur} />
      <button type="button" disabled={envoi} onClick={sauver} className="btn-cta w-full">{envoi ? <Loader2 className="h-5 w-5 animate-spin" /> : <Save className="h-5 w-5" />} Enregistrer mon profil public</button>
    </div>
  )
}

// ---------- Réalisations ----------
export function OngletRealisations({ artisan }) {
  const [liste, setListe] = useState((artisan.realisations || []).filter((r) => r.cle || r.unsplash))
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState('')
  async function sauver() {
    const pb = problemeRealisations(liste)
    if (pb) return setErreur(pb)
    setErreur(''); setEnvoi(true)
    try { await majProfil({ realisations: liste }); toast('Réalisations enregistrées') } catch (x) { setErreur(x.message) }
    setEnvoi(false)
  }
  return (
    <div className="card space-y-4 p-5">
      <h2 className="text-lg font-extrabold">Mes réalisations</h2>
      <EditeurRealisations valeur={liste} onChange={setListe} metier={artisan.metier} />
      <ErrorBox message={erreur} />
      <button type="button" disabled={envoi} onClick={sauver} className="btn-cta w-full">{envoi ? <Loader2 className="h-5 w-5 animate-spin" /> : <Save className="h-5 w-5" />} Enregistrer mes réalisations</button>
    </div>
  )
}

// ---------- Parcours du candidat ----------
const NIVEAUX = ['Sans diplôme', 'Certificat d’études primaires', 'Diplôme d’État', 'Graduat (Bac +3)', 'Licence (Bac +5)', 'Master / DES', 'Doctorat', 'Formation professionnelle']

export function ParcoursCandidat() {
  const moi = useMoi()
  const p0 = moi.parcours || {}
  const [etudes, setEtudes] = useState(p0.etudes || '')
  const [filiere, setFiliere] = useState(p0.filiere || '')
  const [competences, setCompetences] = useState((p0.competences || []).join(', '))
  const [langues, setLangues] = useState(p0.langues || ['Français', 'Lingala'])
  const [experiences, setExperiences] = useState(p0.experiences || [])
  const [cvNom, setCvNom] = useState(p0.cvNom || '')
  const [visible, setVisible] = useState(Boolean(p0.visibleRecruteurs))
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState('')

  async function choisirCv(e) {
    const f = e.target.files?.[0]
    e.target.value = ''
    const pb = cvAccepte(f)
    if (pb) return setErreur(pb)
    try { await saveFichier(cleCvProfil(moi.id), f); setCvNom(f.name); setErreur(''); toast('CV enregistré : il sera proposé quand tu postules') } catch { setErreur('Impossible d’enregistrer ce CV sur ce téléphone.') }
  }
  async function sauver() {
    setErreur(''); setEnvoi(true)
    try {
      await majProfil({ parcours: { etudes, filiere: filiere.trim(), competences: competences.split(',').map((x) => x.trim()).filter(Boolean), langues, experiences: experiences.filter((x) => x.poste?.trim()), cvNom, visibleRecruteurs: visible } })
      toast('Parcours enregistré')
    } catch (x) { setErreur(x.message) }
    setEnvoi(false)
  }
  const majExp = (i, k, v) => setExperiences(experiences.map((x, j) => (j === i ? { ...x, [k]: v } : x)))

  return (
    <div className="card space-y-4 p-5">
      <h2 className="text-lg font-extrabold">Mon parcours</h2>
      <p className="text-sm text-slate-600">Ces informations sont montrées aux entreprises où tu postules.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Niveau d'études">
          <select value={etudes} onChange={(e) => setEtudes(e.target.value)} className="field"><option value="">Choisis</option>{NIVEAUX.map((n) => <option key={n}>{n}</option>)}</select>
        </Field>
        <Field label="Filière / diplôme"><input value={filiere} onChange={(e) => setFiliere(e.target.value)} className="field" placeholder="Ex : Sciences commerciales" /></Field>
      </div>
      <Field label="Compétences" hint="Sépare-les par des virgules"><input value={competences} onChange={(e) => setCompetences(e.target.value)} className="field" placeholder="Ex : Caisse, Excel, Service client" /></Field>
      <div>
        <p className="label">Langues</p>
        <div className="flex flex-wrap gap-2">
          {LANGUES.map((l) => (
            <button type="button" key={l} onClick={() => setLangues(langues.includes(l) ? langues.filter((x) => x !== l) : [...langues, l])} aria-pressed={langues.includes(l)}
              className={`rounded-full px-3 py-1.5 text-sm font-semibold ring-1 ${langues.includes(l) ? 'bg-night text-white ring-night' : 'bg-white text-slate-700 ring-slate-200'}`}>{l}</button>
          ))}
        </div>
      </div>
      <div>
        <p className="label">Expériences</p>
        <ul className="space-y-3">
          {experiences.map((x, i) => (
            <li key={i} className="space-y-2 rounded-xl bg-slate-50 p-3">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                <input value={x.poste || ''} onChange={(e) => majExp(i, 'poste', e.target.value)} className="field !py-2" placeholder="Poste (ex : Caissière)" aria-label="Poste" />
                <button type="button" onClick={() => setExperiences(experiences.filter((_, j) => j !== i))} className="grid h-11 w-11 place-items-center rounded-xl text-rouge hover:bg-rouge-50" aria-label="Retirer l'expérience"><Trash2 className="h-4 w-4" /></button>
              </div>
              <input value={x.entreprise || ''} onChange={(e) => majExp(i, 'entreprise', e.target.value)} className="field !py-2" placeholder="Entreprise et commune" aria-label="Entreprise" />
              <input value={x.periode || ''} onChange={(e) => majExp(i, 'periode', e.target.value)} className="field !py-2" placeholder="Période (ex : 2023 – 2026)" aria-label="Période" />
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => setExperiences([...experiences, { poste: '', entreprise: '', periode: '' }])} className="btn-ghost mt-2 !py-2 text-sm"><Plus className="h-4 w-4" /> Ajouter une expérience</button>
      </div>
      <div>
        <p className="label">Mon CV enregistré (facultatif)</p>
        <label className="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 p-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-white ring-1 ring-slate-200">{cvNom ? <FileText className="h-5 w-5 text-brand" /> : <Upload className="h-5 w-5" />}</span>
          <span className="min-w-0 text-sm"><b className="block truncate">{cvNom || 'Ajouter mon CV'}</b><span className="text-slate-600">PDF, Word ou photo · proposé automatiquement quand tu postules</span></span>
          <input type="file" accept={FORMATS_CV} className="sr-only" onChange={choisirCv} />
        </label>
      </div>
      <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-brand-50 p-3 ring-1 ring-brand/20">
        <input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} className="mt-0.5 h-5 w-5 accent-[#10B981]" />
        <span className="text-sm"><b className="block">Me rendre visible par les recruteurs</b><span className="text-slate-700">Les entreprises pourront voir mon parcours (sans mon adresse) et me proposer des offres sur WhatsApp.</span></span>
      </label>
      <ErrorBox message={erreur} />
      <button type="button" disabled={envoi} onClick={sauver} className="btn-cta w-full">{envoi ? <Loader2 className="h-5 w-5 animate-spin" /> : <Save className="h-5 w-5" />} Enregistrer mon parcours</button>
    </div>
  )
}

// CV enregistré du profil -> File (pour postuler en 1 clic)
export async function cvEnregistre(userId) {
  const f = await lireFichier(cleCvProfil(userId)).catch(() => null)
  return f ? new File([f.blob], f.nom, { type: f.type }) : null
}

// ---------- Entreprise ----------
export const SECTEURS = ['Commerce', 'Banque et finance', 'BTP et construction', 'Santé', 'Éducation', 'Télécoms et informatique', 'Transport et logistique', 'Hôtellerie et restauration', 'Industrie', 'Mines et énergie', 'ONG et associations', 'Agriculture', 'Services', 'Autre']
export const TAILLES = ['1 à 5 employés', '6 à 20 employés', '21 à 100 employés', '101 à 500 employés', 'Plus de 500 employés']

export function InfosEntreprise() {
  const moi = useMoi()
  const i0 = moi.infosEntreprise || {}
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState('')
  async function sauver(e) {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget))
    setErreur(''); setEnvoi(true)
    try { await majProfil({ infosEntreprise: { secteur: f.secteur, taille: f.taille, site: f.site.trim(), rccm: f.rccm.trim(), idnat: f.idnat.trim() } }); toast('Informations enregistrées') } catch (x) { setErreur(x.message) }
    setEnvoi(false)
  }
  return (
    <form onSubmit={sauver} className="card space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-extrabold">Mon entreprise</h2>
        {moi.entrepriseVerifiee ? <span className="chip bg-brand text-white"><BadgeCheck className="h-3.5 w-3.5" /> Entreprise vérifiée</span>
          : <span className="chip bg-amber-50 text-amber-800">{i0.rccm ? 'Vérification en cours' : 'Non vérifiée'}</span>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Secteur d'activité"><select name="secteur" defaultValue={i0.secteur || ''} className="field"><option value="">Choisis</option>{SECTEURS.map((x) => <option key={x}>{x}</option>)}</select></Field>
        <Field label="Taille"><select name="taille" defaultValue={i0.taille || ''} className="field"><option value="">Choisis</option>{TAILLES.map((x) => <option key={x}>{x}</option>)}</select></Field>
      </div>
      <Field label="Site web (facultatif)"><input name="site" type="url" defaultValue={i0.site || ''} className="field" placeholder="https://" /></Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="RCCM"><input name="rccm" defaultValue={i0.rccm || ''} className="field" placeholder="CD/KNG/RCCM/…" /></Field>
        <Field label="Identification nationale"><input name="idnat" defaultValue={i0.idnat || ''} className="field" placeholder="01-…" /></Field>
      </div>
      <p className="text-xs text-slate-600">Avec le RCCM et l'Id. Nat., notre équipe peut vérifier ton entreprise. Le badge « Entreprise vérifiée » rassure les candidats.</p>
      <ErrorBox message={erreur} />
      <button disabled={envoi} className="btn-cta w-full">{envoi ? <Loader2 className="h-5 w-5 animate-spin" /> : <Save className="h-5 w-5" />} Enregistrer</button>
    </form>
  )
}

