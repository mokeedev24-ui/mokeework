// Réalisations des artisans : ajout (avec traitement photo) et affichage
import { useEffect, useState } from 'react'
import { Camera, Loader2, Trash2, HardHat, Sparkles, AlertTriangle, ImagePlus } from 'lucide-react'
import Img from './Img'
import { traiterPhoto } from '../lib/photoPro'
import { saveImage, lireImage } from '../services/fichiers'
import { uid } from '../services/db'

export const MIN_REALISATIONS = 3
export const MAX_REALISATIONS = 8

// Image stockée dans le téléphone (IndexedDB) ou photo d'exemple (Unsplash)
export function ImageStockee({ cle, unsplash, url, alt = '', className = '', w = 800, fallbackText, controls = false }) {
  const [src, setSrc] = useState(null)
  useEffect(() => {
    let ok = true
    if (cle) lireImage(cle).then((v) => ok && setSrc(v)).catch(() => {})
    return () => { ok = false }
  }, [cle])
  if (url) return <Img src={url} alt={alt} fallbackText={fallbackText} className={className} />
  if (cle && src && String(src).startsWith('data:video')) return <video src={src} controls={controls} muted={!controls} playsInline preload="metadata" className={`bg-black object-cover ${className}`} aria-label={alt} />
  if (cle) return src ? <img src={src} alt={alt} loading="lazy" className={`object-cover ${className}`} /> : <div className={`animate-pulse bg-slate-200 ${className}`} aria-label={alt} />
  return <Img id={unsplash} alt={alt} w={w} fallbackText={fallbackText} className={className} />
}

// Vérifie les règles : 3 à 8 photos, une photo « au travail », une description pour chacune
export function problemeRealisations(liste) {
  if (liste.length < MIN_REALISATIONS) return `Ajoute au moins ${MIN_REALISATIONS} photos de tes réalisations (5 conseillées).`
  if (!liste.some((r) => r.auTravail)) return 'Ajoute une photo de toi en train de travailler (obligatoire).'
  if (liste.some((r) => !r.legende?.trim())) return 'Écris une petite description sous chaque photo.'
  return null
}

export function EditeurRealisations({ valeur, onChange, metier }) {
  const [traitement, setTraitement] = useState(false)
  const [message, setMessage] = useState(null) // { type: 'err'|'ok'|'warn', texte }
  const liste = valeur || []

  async function ajouter(e, auTravail = false) {
    const fichiers = [...(e.target.files || [])].slice(0, MAX_REALISATIONS - liste.length)
    e.target.value = ''
    if (!fichiers.length) return
    setTraitement(true); setMessage(null)
    const ajoutes = []
    let refus = 0, douteuses = 0
    for (const f of fichiers) {
      try {
        const r = await traiterPhoto(f)
        const cle = uid('real')
        await saveImage(cle, r.dataUrl)
        if (r.douteuse) douteuses++
        ajoutes.push({ id: cle, cle, legende: '', auTravail: auTravail && !ajoutes.length })
      } catch (x) {
        refus++
        if (!x.flou) setMessage({ type: 'err', texte: x.message })
      }
    }
    let nouvelle = [...liste, ...ajoutes]
    if (auTravail && ajoutes.length) nouvelle = nouvelle.map((r) => ({ ...r, auTravail: r.id === ajoutes[0].id }))
    onChange(nouvelle)
    if (refus) setMessage({ type: 'err', texte: `${refus} photo${refus > 1 ? 's' : ''} trop floue${refus > 1 ? 's' : ''}, refusée${refus > 1 ? 's' : ''}. Reprends-la avec plus de lumière, sans bouger.` })
    else if (douteuses) setMessage({ type: 'warn', texte: 'Photo un peu floue : MokeeWork l’a améliorée, mais une photo plus nette serait mieux.' })
    else if (ajoutes.length) setMessage({ type: 'ok', texte: 'Photo améliorée automatiquement par MokeeWork (lumière, contraste, netteté).' })
    setTraitement(false)
  }

  async function ajouterVideo(e) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    if (f.size > 30 * 1024 * 1024) return setMessage({ type: 'err', texte: 'Vidéo trop lourde : 30 Mo maximum (environ 1 minute).' })
    setTraitement(true); setMessage(null)
    try {
      const dataUrl = await new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => ko(new Error('Lecture de la vidéo impossible.')); r.readAsDataURL(f) })
      const cle = uid('vid')
      await saveImage(cle, dataUrl)
      onChange([...liste, { id: cle, cle, legende: '', auTravail: false, video: true }])
      setMessage({ type: 'ok', texte: 'Vidéo ajoutée. Écris une petite description en dessous.' })
    } catch (x) { setMessage({ type: 'err', texte: x.message }) }
    setTraitement(false)
  }

  const maj = (id, champ, v) => onChange(liste.map((r) => (r.id === id ? { ...r, [champ]: v } : champ === 'auTravail' && v ? { ...r, auTravail: false } : r)))
  const retirer = (id) => onChange(liste.filter((r) => r.id !== id))
  const auTravail = liste.find((r) => r.auTravail)

  return (
    <div className="space-y-3">
      <div className="rounded-xl bg-sky-50 p-3 text-sm text-sky-900">
        <p className="font-bold">Montre ton travail : {MIN_REALISATIONS} à {MAX_REALISATIONS} photos (5 conseillées)</p>
        <ul className="mt-1 list-disc space-y-0.5 pl-5">
          <li>1 photo de toi <b>en train de travailler</b> (obligatoire){metier ? ` : ${metier.toLowerCase()} sur un chantier, dans ton atelier ou ton salon…` : ''}</li>
          <li>Des travaux finis, bien éclairés, pris de près</li>
        </ul>
      </div>

      {!auTravail && (
        <label className="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-amber-300 bg-amber-50 p-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-amber-400 text-amber-950"><HardHat className="h-5 w-5" /></span>
          <span className="text-sm"><b className="block">Ajouter ma photo au travail</b><span className="text-amber-900">Obligatoire</span></span>
          <input type="file" accept="image/*" capture="environment" className="sr-only" disabled={traitement} onChange={(e) => ajouter(e, true)} />
        </label>
      )}

      {liste.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {liste.map((r, i) => (
            <li key={r.id} className={`overflow-hidden rounded-xl bg-white ring-1 ${r.auTravail ? 'ring-2 ring-amber-400' : 'ring-slate-200'}`}>
              <div className="relative">
                <ImageStockee cle={r.cle} unsplash={r.unsplash} url={r.url} alt={r.legende || `Réalisation ${i + 1}`} className="aspect-square w-full" />
                {r.auTravail && <span className="chip absolute left-2 top-2 bg-amber-400 text-amber-950"><HardHat className="h-3 w-3" /> Au travail</span>}
                <button type="button" onClick={() => retirer(r.id)} className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-white/95 text-rouge shadow" aria-label="Retirer la photo"><Trash2 className="h-4 w-4" /></button>
              </div>
              <div className="space-y-1.5 p-2">
                <input value={r.legende} onChange={(e) => maj(r.id, 'legende', e.target.value)} maxLength={90} className="field !px-2.5 !py-2 text-sm" placeholder={r.auTravail ? 'Ex : Moi sur un chantier à Limete' : 'Ex : Salle de bain refaite à Gombe'} aria-label={`Description de la photo ${i + 1}`} />
                {!r.auTravail && (
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                    <input type="radio" name="auTravail" checked={false} onChange={() => maj(r.id, 'auTravail', true)} className="accent-[#1D4ED8]" /> C'est moi au travail
                  </label>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {liste.length < MAX_REALISATIONS && (
        <label className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-4 text-sm font-bold text-night ${traitement ? 'opacity-60' : ''}`}>
          {traitement ? <><Loader2 className="h-5 w-5 animate-spin" /> MokeeWork analyse et améliore la photo…</> : <><ImagePlus className="h-5 w-5" /> Ajouter des réalisations ({liste.length}/{MAX_REALISATIONS})</>}
          <input type="file" accept="image/*" multiple className="sr-only" disabled={traitement} onChange={(e) => ajouter(e)} />
        </label>
      )}

      {liste.length < MAX_REALISATIONS && (
        <label className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-white p-3 text-sm font-bold text-night ${traitement ? 'opacity-60' : ''}`}>
          🎬 Ajouter une vidéo (1 minute, 30 Mo maximum)
          <input type="file" accept="video/*" className="sr-only" disabled={traitement} onChange={ajouterVideo} />
        </label>
      )}

      {message && (
        <p className={`flex items-start gap-2 rounded-xl p-3 text-sm ${message.type === 'err' ? 'bg-rouge-50 text-rouge-700' : message.type === 'warn' ? 'bg-amber-50 text-amber-900' : 'bg-brand-50 text-brand-600'}`}>
          {message.type === 'ok' ? <Sparkles className="mt-0.5 h-4 w-4 shrink-0" /> : message.type === 'warn' ? <Camera className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />}
          {message.texte}
        </p>
      )}
    </div>
  )
}

// ---------- Photos obligatoires d'une entreprise (façade, avenue, intérieur, équipe) ----------
export function EditeurPhotosEntreprise({ valeur, onChange, types, intro }) {
  const [enCours, setEnCours] = useState(null)
  const [message, setMessage] = useState(null)
  const photos = valeur || {}
  async function choisir(e, cleType) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    setEnCours(cleType); setMessage(null)
    try {
      const r = await traiterPhoto(f)
      const cle = uid('ent')
      await saveImage(cle, r.dataUrl)
      onChange({ ...photos, [cleType]: cle })
      setMessage(r.douteuse ? { type: 'warn', texte: 'Photo un peu floue : améliorée automatiquement, mais une photo plus nette serait mieux.' } : { type: 'ok', texte: 'Photo améliorée automatiquement par MokeeWork.' })
    } catch (x) { setMessage({ type: 'err', texte: x.message }) }
    setEnCours(null)
  }
  return (
    <div className="space-y-3">
      <p className="rounded-xl bg-sky-50 p-3 text-sm text-sky-900">{intro || <>Ces 4 photos sont <b>obligatoires</b> : elles prouvent aux candidats que ton entreprise existe vraiment.</>}</p>
      <ul className="grid grid-cols-2 gap-3">
        {types.map((t) => (
          <li key={t.cle}>
            <label className={`block cursor-pointer overflow-hidden rounded-xl ring-1 ${photos[t.cle] ? 'ring-brand' : 'ring-slate-200'}`}>
              {photos[t.cle] ? <ImageStockee cle={photos[t.cle]} alt={t.label} className="aspect-[4/3] w-full" />
                : <span className="grid aspect-[4/3] w-full place-items-center bg-slate-50 text-slate-400">{enCours === t.cle ? <Loader2 className="h-6 w-6 animate-spin" /> : <Camera className="h-7 w-7" />}</span>}
              <span className="block p-2">
                <b className="block text-sm">{t.label} {photos[t.cle] && '✔'}</b>
                <span className="text-xs text-slate-600">{t.aide}</span>
              </span>
              <input type="file" accept="image/*" capture="environment" className="sr-only" disabled={Boolean(enCours)} onChange={(e) => choisir(e, t.cle)} />
            </label>
          </li>
        ))}
      </ul>
      {message && <p className={`rounded-xl p-3 text-sm ${message.type === 'err' ? 'bg-rouge-50 text-rouge-700' : message.type === 'warn' ? 'bg-amber-50 text-amber-900' : 'bg-brand-50 text-brand-600'}`}>{message.texte}</p>}
    </div>
  )
}
