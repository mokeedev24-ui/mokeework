// Pixel Meta (Pixel MokeeWork, portefeuille Mahatma Business) : mesure des visites et des actions
// venant des publicités. Aucune donnée personnelle n'est envoyée (ni nom, ni téléphone, ni e-mail, ni documents).
export const PIXEL_ID = '1770814277937557'
const actif = () => typeof window !== 'undefined' && typeof window.fbq === 'function' && !import.meta.env.VITE_APERCU

export function pixelPage() { try { if (actif()) window.fbq('track', 'PageView') } catch { /* rien */ } }
export function pixelEvenement(nom, donnees) { try { if (actif()) window.fbq('track', nom, donnees || {}) } catch { /* rien */ } }
