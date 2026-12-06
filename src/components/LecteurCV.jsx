// Lecteur de CV intégré à MokeeWork : le CV s'ouvre ici, sans téléchargement.
// PDF -> pdf.js (pages dessinées dans la page), Word .docx -> mammoth, photos -> image.
import { useEffect, useRef, useState } from 'react'
import { X, Loader2, ZoomIn, ZoomOut, FileWarning } from 'lucide-react'
import { lireFichier, typeDepuisNom } from '../services/fichiers'

async function chargerSource(c) {
  if (c.cvUrl) {
    // CV d'exemple livré avec le site (dossier public/demo)
    const r = await fetch(import.meta.env.BASE_URL + c.cvUrl)
    if (!r.ok) throw new Error('CV introuvable.')
    return { nom: c.cvNom, type: typeDepuisNom(c.cvNom), blob: await r.blob() }
  }
  const f = await lireFichier(c.id)
  if (!f) throw new Error("Ce CV n'est pas disponible sur cet appareil. Il a aussi été envoyé par e-mail à l'entreprise.")
  return f
}

export default function LecteurCV({ candidature, onClose }) {
  const [etat, setEtat] = useState({ chargement: true, erreur: '' })
  const [type, setType] = useState('')
  const [zoom, setZoom] = useState(1)
  const [pages, setPages] = useState([]) // pdf : liste de canvas dataURL
  const [html, setHtml] = useState('')
  const [image, setImage] = useState('')
  const pdfRef = useRef(null)

  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', k)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = '' }
  }, [onClose])

  useEffect(() => {
    let annule = false
    let urlImage = ''
    ;(async () => {
      try {
        const f = await chargerSource(candidature)
        const t = f.type || typeDepuisNom(f.nom)
        setType(t)
        if (t === 'application/pdf') {
          const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
          const worker = (await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')).default
          pdfjs.GlobalWorkerOptions.workerSrc = worker
          const doc = await pdfjs.getDocument({ data: new Uint8Array(await f.blob.arrayBuffer()) }).promise
          pdfRef.current = doc
          const imgs = []
          for (let i = 1; i <= Math.min(doc.numPages, 10); i++) {
            const page = await doc.getPage(i)
            const vp = page.getViewport({ scale: 2 })
            const cv = document.createElement('canvas')
            cv.width = vp.width; cv.height = vp.height
            await page.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise
            imgs.push(cv.toDataURL('image/jpeg', 0.85))
            if (annule) return
            setPages([...imgs])
          }
        } else if (t.includes('wordprocessingml')) {
          const mammoth = (await import('mammoth/mammoth.browser.js')).default
          const r = await mammoth.convertToHtml({ arrayBuffer: await f.blob.arrayBuffer() })
          // on ne garde que le texte mis en forme (pas de liens actifs ni de scripts)
          const tmp = document.createElement('div')
          tmp.innerHTML = r.value
          tmp.querySelectorAll('script,iframe,object,embed,style').forEach((n) => n.remove())
          tmp.querySelectorAll('a').forEach((a) => a.removeAttribute('href'))
          tmp.querySelectorAll('*').forEach((n) => [...n.attributes].forEach((at) => at.name.startsWith('on') && n.removeAttribute(at.name)))
          if (!annule) setHtml(tmp.innerHTML)
        } else if (t.startsWith('image/')) {
          urlImage = URL.createObjectURL(f.blob)
          if (!annule) setImage(urlImage)
        } else {
          throw new Error('Format non lisible dans MokeeWork. Le CV a été envoyé par e-mail à l’entreprise.')
        }
        if (!annule) setEtat({ chargement: false, erreur: '' })
      } catch (e) {
        if (!annule) setEtat({ chargement: false, erreur: e.message || 'Impossible d’ouvrir ce CV.' })
      }
    })()
    return () => { annule = true; if (urlImage) URL.revokeObjectURL(urlImage); pdfRef.current?.destroy?.() }
  }, [candidature])

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-night-950/95" role="dialog" aria-modal="true" aria-label={`CV de ${candidature.nom}`}
      onContextMenu={(e) => e.preventDefault()}>
      <div className="flex items-center gap-2 bg-night px-3 py-2.5 text-white" style={{ paddingTop: 'max(.625rem, env(safe-area-inset-top))' }}>
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">CV de {candidature.nom}</p>
          <p className="truncate text-xs text-slate-400">{candidature.cvNom} · lecture dans MokeeWork</p>
        </div>
        {!etat.chargement && !etat.erreur && (
          <>
            <button onClick={() => setZoom((z) => Math.max(0.6, z - 0.2))} className="grid h-10 w-10 place-items-center rounded-xl hover:bg-white/10" aria-label="Réduire"><ZoomOut className="h-5 w-5" /></button>
            <button onClick={() => setZoom((z) => Math.min(2.4, z + 0.2))} className="grid h-10 w-10 place-items-center rounded-xl hover:bg-white/10" aria-label="Agrandir"><ZoomIn className="h-5 w-5" /></button>
          </>
        )}
        <button onClick={onClose} className="grid h-10 w-10 place-items-center rounded-xl bg-white/10 hover:bg-white/20" aria-label="Fermer le CV"><X className="h-5 w-5" /></button>
      </div>

      <div className="flex-1 overflow-auto p-3 sm:p-6">
        {etat.chargement && !pages.length && (
          <div className="grid h-full place-items-center text-white"><span className="flex items-center gap-2"><Loader2 className="h-6 w-6 animate-spin" /> Ouverture du CV…</span></div>
        )}
        {etat.erreur && (
          <div className="mx-auto mt-10 max-w-sm rounded-2xl bg-white p-6 text-center">
            <FileWarning className="mx-auto h-10 w-10 text-rouge" />
            <p className="mt-3 font-bold">{etat.erreur}</p>
          </div>
        )}
        {pages.length > 0 && (
          <div className="mx-auto space-y-3" style={{ width: `${Math.round(100 * zoom)}%`, maxWidth: zoom <= 1 ? 820 : 'none' }}>
            {pages.map((src, i) => <img key={i} src={src} alt={`Page ${i + 1} du CV`} draggable={false} className="w-full select-none rounded-lg bg-white shadow-xl" />)}
            {pdfRef.current?.numPages > 10 && <p className="text-center text-sm text-slate-300">Seules les 10 premières pages sont affichées.</p>}
          </div>
        )}
        {html && (
          <article className="mx-auto max-w-3xl select-none rounded-lg bg-white p-6 text-night shadow-xl sm:p-10 [&_h1]:text-2xl [&_h1]:font-extrabold [&_h2]:mt-4 [&_h2]:text-lg [&_h2]:font-bold [&_li]:ml-5 [&_li]:list-disc [&_p]:my-1.5 [&_table]:w-full [&_td]:border [&_td]:p-1"
            style={{ fontSize: `${Math.round(15 * zoom)}px` }} dangerouslySetInnerHTML={{ __html: html }} />
        )}
        {image && <img src={image} alt="CV" draggable={false} className="mx-auto max-w-full select-none rounded-lg bg-white shadow-xl" style={{ width: `${Math.round(100 * zoom)}%`, maxWidth: zoom <= 1 ? 820 : 'none' }} />}
      </div>
    </div>
  )
}
