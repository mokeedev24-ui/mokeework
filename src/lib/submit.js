import { FORMS_ENDPOINT } from '../config'

/**
 * Envoie un formulaire (avec fichiers) au script PHP public/api/send.php.
 * Si FORMS_ENDPOINT est vide (aperçu / démo), on simule un envoi réussi.
 * Retourne { ok: true } ou lève une erreur avec un message en français.
 */
export async function envoyerFormulaire(type, formElement, fichiers = {}) {
  const data = new FormData(formElement)
  data.append('type', type)
  // fichiers ajoutés par le code (ex : CV enregistré dans le profil)
  for (const [nom, f] of Object.entries(fichiers)) if (f) data.set(nom, f, f.name)
  if (!FORMS_ENDPOINT) {
    await new Promise((r) => setTimeout(r, 700))
    return { ok: true, demo: true }
  }
  let res
  try {
    res = await fetch(FORMS_ENDPOINT, { method: 'POST', body: data })
  } catch {
    throw new Error('Pas de connexion internet. Vérifie ton réseau et réessaie.')
  }
  const json = await res.json().catch(() => null)
  if (!res.ok || !json?.ok) throw new Error(json?.error || "L'envoi a échoué. Réessaie dans un instant ou écris-nous sur WhatsApp.")
  return json
}
