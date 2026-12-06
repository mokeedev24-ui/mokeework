import { useState } from 'react'
import { Hammer } from 'lucide-react'
import { unsplash, initiales } from '../lib/utils'

/**
 * Image Unsplash avec repli élégant : si la photo ne charge pas (réseau lent,
 * image retirée), on affiche un fond bleu nuit avec les initiales.
 */
export default function Img({ id, src, alt = '', w = 600, className = '', fallbackText }) {
  // src : photo envoyée par l'utilisateur (data:image…) ; id : photo Unsplash
  const [err, setErr] = useState(!id && !src)
  if (err) {
    return (
      <div className={`flex items-center justify-center bg-gradient-to-br from-night-700 via-night to-night-950 text-white ${className}`} role="img" aria-label={alt}>
        {fallbackText ? (
          <span className="text-3xl font-extrabold tracking-tight opacity-90">{initiales(fallbackText)}</span>
        ) : (
          <Hammer className="h-8 w-8 opacity-50" />
        )}
      </div>
    )
  }
  return <img src={src || unsplash(id, w)} alt={alt} loading="lazy" decoding="async" onError={() => setErr(true)} className={`object-cover ${className}`} />
}
