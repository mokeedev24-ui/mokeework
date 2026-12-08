// Liens courts et lisibles : « Coupe et couture du pagne » -> « coupe-couture-pagne »
const MOTS_VIDES = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'l', 'd', 'et', 'pour', 'a', 'au', 'aux', 'en', 'un', 'une', 'sur', 'avec', 'son', 'sa', 'ses', 'ton', 'ta', 'tes', 'mon', 'ma', 'mes'])
export function slugifier(texte, maxMots = 4) {
  const mots = String(texte || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter((m) => m && !MOTS_VIDES.has(m))
  return mots.slice(0, maxMots).join('-').slice(0, 40).replace(/-+$/, '') || 'formation'
}
// Ajoute -2, -3… si le lien existe déjà
export function slugUnique(texte, existants) {
  const base = slugifier(texte)
  const pris = new Set(existants.filter(Boolean))
  if (!pris.has(base)) return base
  let i = 2
  while (pris.has(`${base}-${i}`)) i++
  return `${base}-${i}`
}
