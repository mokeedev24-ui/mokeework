import { useEffect, useRef, useState } from 'react'
import { X, ChevronLeft, ChevronRight, Download, Loader2 } from 'lucide-react'
import { ImageStockee } from './Realisations'
import Img from './Img'
import { toast } from './ui'

// Photos (et vidéos) en plein écran : on glisse pour passer à la suivante, on peut télécharger
export default function Visionneuse({ items, depart = 0, onClose, nom = 'mokeework' }) {
  const [i, setI] = useState(depart)
  const [dl, setDl] = useState(false)
  const zone = useRef(null)
  const toucher = useRef(null)
  const n = items.length
  const aller = (d) => setI((x) => (x + d + n) % n)
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') onClose(); if (e.key === 'ArrowRight') aller(1); if (e.key === 'ArrowLeft') aller(-1) }
    window.addEventListener('keydown', k)
    const avant = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = avant }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  if (!n) return null
  const x = items[Math.min(i, n - 1)]
  async function telecharger() {
    const media = zone.current?.querySelector('video, img')
    const src = media?.currentSrc || media?.src
    if (!src) return toast('Patiente, la photo se charge encore.')
    setDl(true)
    try {
      const blob = await (await fetch(src)).blob()
      const ext = (blob.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg').replace('quicktime', 'mov')
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `${nom}-${i + 1}.${ext}`
      document.body.appendChild(a); a.click(); a.remove()
      setTimeout(() => URL.revokeObjectURL(a.href), 4000)
    } catch { window.open(src, '_blank', 'noopener') }
    setDl(false)
  }
  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-black" role="dialog" aria-modal="true"
      onTouchStart={(e) => { toucher.current = e.touches[0].clientX }}
      onTouchEnd={(e) => { const d = e.changedTouches[0].clientX - (toucher.current ?? 0); if (Math.abs(d) > 50 && n > 1) aller(d < 0 ? 1 : -1); toucher.current = null }}>
      <div className="flex items-center justify-between gap-2 p-3 text-white">
        <span className="text-sm font-semibold">{i + 1} / {n}</span>
        <div className="flex gap-2">
          <button onClick={telecharger} className="flex h-11 items-center gap-1.5 rounded-full bg-white/15 px-4 text-sm font-bold" aria-label="Télécharger">{dl ? <Loader2 className="h-5 w-5 animate-spin" /> : <Download className="h-5 w-5" />} Télécharger</button>
          <button onClick={onClose} className="grid h-11 w-11 place-items-center rounded-full bg-white/15" aria-label="Fermer"><X /></button>
        </div>
      </div>
      <div ref={zone} className="relative flex min-h-0 flex-1 items-center justify-center">
        {x.src ? <Img src={x.src} alt="" w={1600} className="max-h-full w-full !object-contain" />
          : <ImageStockee key={i} cle={x.cle} unsplash={x.unsplash || x.id} url={x.url} alt={x.legende || ''} w={1600} className="max-h-full w-full !object-contain" controls />}
        {n > 1 && <>
          <button onClick={() => aller(-1)} className="absolute left-2 grid h-11 w-11 place-items-center rounded-full bg-white/15 text-white" aria-label="Précédente"><ChevronLeft /></button>
          <button onClick={() => aller(1)} className="absolute right-2 grid h-11 w-11 place-items-center rounded-full bg-white/15 text-white" aria-label="Suivante"><ChevronRight /></button>
        </>}
      </div>
      {x.legende && <p className="p-3 text-center text-sm font-semibold text-white">{x.legende}</p>}
      {n > 1 && <p className="pb-4 text-center text-xs text-white/60">Glisse pour voir les autres photos</p>}
    </div>
  )
}
