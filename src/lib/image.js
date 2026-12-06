// Réduit une photo avant de la stocker (rapide sur téléphone, économise la mémoire)
export function compresserImage(file, max = 900, qualite = 0.72) {
  return new Promise((ok, ko) => {
    if (!file) return ok(null)
    if (!file.type.startsWith('image/')) return ko(new Error('Choisis une photo (JPG ou PNG).'))
    if (file.size > 10 * 1024 * 1024) return ko(new Error('Photo trop lourde : 10 Mo maximum.'))
    const lecteur = new FileReader()
    lecteur.onerror = () => ko(new Error('Impossible de lire cette photo.'))
    lecteur.onload = () => {
      const img = new Image()
      img.onerror = () => ko(new Error('Format de photo non pris en charge.'))
      img.onload = () => {
        const ratio = Math.min(1, max / Math.max(img.width, img.height))
        const c = document.createElement('canvas')
        c.width = Math.round(img.width * ratio); c.height = Math.round(img.height * ratio)
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
        ok(c.toDataURL('image/jpeg', qualite))
      }
      img.src = lecteur.result
    }
    lecteur.readAsDataURL(file)
  })
}
