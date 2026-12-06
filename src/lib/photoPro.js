// ============================================================
//  Traitement des photos de réalisations par MokeeWork
//  1) détection du flou (variance du laplacien)  -> photo refusée si trop floue
//  2) amélioration automatique : niveaux (luminosité + contraste) et netteté
//  3) redimensionnement (1400 px max) pour un affichage rapide
//  Une photo vraiment floue ne peut pas être rendue nette : on demande d'en reprendre une.
// ============================================================

function charger(file) {
  return new Promise((ok, ko) => {
    if (!file?.type?.startsWith('image/')) return ko(new Error('Choisis une photo (JPG ou PNG).'))
    if (file.size > 15 * 1024 * 1024) return ko(new Error('Photo trop lourde : 15 Mo maximum.'))
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => { URL.revokeObjectURL(url); ok(img) }
    img.onerror = () => { URL.revokeObjectURL(url); ko(new Error('Impossible de lire cette photo.')) }
    img.src = url
  })
}

// Netteté : variance du laplacien sur une version réduite en niveaux de gris
function scoreNettete(img) {
  const L = 480
  const r = Math.min(1, L / Math.max(img.width, img.height))
  const w = Math.max(8, Math.round(img.width * r)), h = Math.max(8, Math.round(img.height * r))
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h)
  const d = x.getImageData(0, 0, w, h).data
  const g = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) g[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]
  let somme = 0, somme2 = 0, n = 0, lum = 0
  for (let yy = 1; yy < h - 1; yy++) {
    for (let xx = 1; xx < w - 1; xx++) {
      const i = yy * w + xx
      const lap = g[i - w] + g[i + w] + g[i - 1] + g[i + 1] - 4 * g[i]
      somme += lap; somme2 += lap * lap; n++
      lum += g[i]
    }
  }
  const moy = somme / n
  return { variance: somme2 / n - moy * moy, luminosite: lum / n }
}

// Seuils (sur une image réduite à 480 px)
export const SEUIL_FLOU = 35 // en dessous : trop floue, refusée
export const SEUIL_DOUTE = 80 // entre les deux : acceptée, avec un avertissement

export async function traiterPhoto(file, max = 1400) {
  const img = await charger(file)
  const { variance, luminosite } = scoreNettete(img)
  if (variance < SEUIL_FLOU) {
    const e = new Error('Cette photo est trop floue. Reprends-la en tenant le téléphone bien stable, avec plus de lumière.')
    e.flou = true
    throw e
  }
  const r = Math.min(1, max / Math.max(img.width, img.height))
  const w = Math.round(img.width * r), h = Math.round(img.height * r)
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const x = c.getContext('2d', { willReadFrequently: true })
  x.drawImage(img, 0, 0, w, h)
  const im = x.getImageData(0, 0, w, h)
  const d = im.data

  // 1) Niveaux automatiques : on étire la luminance entre les percentiles 1 % et 99 %
  const hist = new Uint32Array(256)
  for (let i = 0; i < d.length; i += 4) hist[(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) | 0]++
  const total = w * h
  let bas = 0, haut = 255, acc = 0
  for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc > total * 0.01) { bas = v; break } }
  acc = 0
  for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc > total * 0.01) { haut = v; break } }
  const etendue = Math.max(40, haut - bas)
  const gain = Math.min(1.6, 255 / etendue)
  // photo sombre : on éclaircit un peu (gamma)
  const gamma = luminosite < 90 ? 0.8 : luminosite > 190 ? 1.1 : 1
  const lut = new Uint8ClampedArray(256)
  for (let v = 0; v < 256; v++) lut[v] = 255 * Math.pow(Math.min(1, Math.max(0, ((v - bas) * gain) / 255)), gamma)
  for (let i = 0; i < d.length; i += 4) { d[i] = lut[d[i]]; d[i + 1] = lut[d[i + 1]]; d[i + 2] = lut[d[i + 2]] }

  // 2) Netteté douce (masque flou 3x3)
  const src = new Uint8ClampedArray(d)
  const force = variance < SEUIL_DOUTE ? 0.6 : 0.35
  for (let yy = 1; yy < h - 1; yy++) {
    for (let xx = 1; xx < w - 1; xx++) {
      const i = (yy * w + xx) * 4
      for (let k = 0; k < 3; k++) {
        const moy = (src[i + k - 4] + src[i + k + 4] + src[i + k - w * 4] + src[i + k + w * 4] + src[i + k]) / 5
        d[i + k] = src[i + k] + force * (src[i + k] - moy)
      }
    }
  }
  x.putImageData(im, 0, 0)
  return {
    dataUrl: c.toDataURL('image/jpeg', 0.8),
    douteuse: variance < SEUIL_DOUTE,
    score: Math.round(variance),
  }
}
