// Réglages lus au démarrage dans /config.json (modifiable directement sur Hostinger,
// sans reconstruire le site). Exemple :
//   { "googleClientId": "1234-abcd.apps.googleusercontent.com" }
import { GOOGLE_CLIENT_ID } from '../config'

let promesse = null
export function lireConfig() {
  if (!promesse) {
    // L'identifiant est aussi dans le code : si config.json est absent, mis en cache ou lent, Google marche quand même
    const delai = new Promise((ok) => setTimeout(() => ok({}), 4000))
    promesse = Promise.race([fetch(import.meta.env.BASE_URL + 'config.json?v=' + Date.now(), { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : {}))
      .catch(() => ({})), delai])
      .then((c) => (c && typeof c === 'object' ? c : {}))
      .then((c) => ({ googleClientId: (c.googleClientId || GOOGLE_CLIENT_ID || '').trim() }))
  }
  return promesse
}
