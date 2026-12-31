import { useEffect, useState } from 'react'

// Diaporama du fond de l'accueil : alterne le fond sombre d'origine et les photos
// déposées dans src/assets/fond-accueil/ (ordre alphabétique : 1.jpg, 2.jpg…).
// Chaque étape dure 3 secondes. Une photo = fond, photo, fond, photo…
// Plusieurs photos = fond, photo 1, photo 2, … puis on recommence.
const PHOTOS = Object.values(import.meta.glob('../assets/fond-accueil/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}', { eager: true, import: 'default' }))
const DUREE = 3000

export default function FondDiaporama() {
  const etapes = PHOTOS.length ? [null, ...PHOTOS] : [null]
  const [i, setI] = useState(0)
  useEffect(() => {
    if (etapes.length < 2) return
    const t = setInterval(() => setI(x => (x + 1) % etapes.length), DUREE)
    return () => clearInterval(t)
  }, [etapes.length])
  if (!PHOTOS.length) return null
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {PHOTOS.map((src, k) => (
        <div key={src} className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${i === k + 1 ? 'opacity-100' : 'opacity-0'}`}>
          <img src={src} alt="" className={`h-full w-full object-cover ${i === k + 1 ? 'fond-zoom' : ''}`} />
          {/* voile sombre pour que les textes restent lisibles */}
          <div className="absolute inset-0 bg-gradient-to-b from-night-950/65 via-night-950/35 to-night-950/80" />
        </div>
      ))}
    </div>
  )
}
