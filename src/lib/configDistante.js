// Réglages lus au démarrage dans /config.json (modifiable directement sur Hostinger,
// sans reconstruire le site). Exemple :
//   { "googleClientId": "1234-abcd.apps.googleusercontent.com" }
import { GOOGLE_CLIENT_ID } from '../config'

let promesse = null
export function lireConfig() {
  if (!promesse) {
    promesse = fetch(import.meta.env.BASE_URL + 'config.json', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : {}))
      .catch(() => ({}))
      .then((c) => ({ googleClientId: (c.googleClientId || GOOGLE_CLIENT_ID || '').trim() }))
  }
  return promesse
}
