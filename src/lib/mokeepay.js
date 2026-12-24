// Pont vers MokeePay : la clé API reste sur le serveur (public/api/mokeepay.php)
const BASE = (import.meta.env.BASE_URL || '/') + 'api/mokeepay.php'

async function appel(url, options) {
  let r
  try { r = await fetch(url, { cache: 'no-store', ...options }) } catch { throw Object.assign(new Error('Connexion impossible. Vérifie ta connexion internet.'), { code: 'RESEAU' }) }
  let j = {}
  try { j = await r.json() } catch { throw Object.assign(new Error('MokeePay n’est pas encore branché sur ce site.'), { code: 'NON_CONFIGURE' }) }
  if (!r.ok) throw Object.assign(new Error(j.error || 'Paiement MokeePay impossible pour le moment.'), { code: j.code || 'ERREUR' })
  return j
}

// Crée une session de paiement MokeePay (montant en CDF, entier)
export function creerSessionMokeePay({ montantCDF, reference, description, telephone }) {
  return appel(`${BASE}?action=creer`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount: Math.round(montantCDF), reference, description, customer_phone: telephone ? `+${telephone}` : undefined }),
  })
}
export const statutMokeePay = (session) => appel(`${BASE}?action=statut&session=${encodeURIComponent(session)}`)
export const etatMokeePay = () => appel(`${BASE}?action=etat`)
export function installerMokeePay({ api_key, webhook_secret, ancienne_cle }) {
  return appel(`${BASE}?action=installer`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ api_key, webhook_secret, ancienne_cle }) })
}
export const URL_WEBHOOK_MOKEEPAY = 'https://mokeework.com/api/mokeepay.php?action=webhook'
