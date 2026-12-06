// ============================================================
//  Monnaie : affichage en CDF ou en USD, au choix de chaque utilisateur.
//  Chaque montant enregistré garde sa devise d'origine (prix d'artisan,
//  salaire, budget…). L'affichage le convertit avec le taux réglé par l'admin.
// ============================================================
import { useDB } from '../services/db'
import { TAUX_USD_DEFAUT } from '../config'

const milliers = (n) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(n).replace(/\s/g, '.')

export function formatMontant(m, devise = 'CDF') {
  const n = Number(m) || 0
  if (devise === 'USD') {
    if (n >= 100 || Number.isInteger(n)) return `${milliers(Math.round(n))} $`
    return `${n.toFixed(2).replace('.', ',').replace(/,00$/, '')} $`
  }
  return `${milliers(Math.round(n))} CDF`
}

// arrondis « propres » pour un montant converti
function arrondir(n, devise) {
  if (devise === 'USD') return n >= 10 ? Math.round(n) : Math.round(n * 10) / 10
  if (n >= 100000) return Math.round(n / 1000) * 1000
  if (n >= 10000) return Math.round(n / 500) * 500
  return Math.round(n / 50) * 50
}

export const taux = (db) => Number(db.parametres?.tauxUSD) || TAUX_USD_DEFAUT
export const versCDF = (m, devise, t) => (devise === 'USD' ? Number(m) * t : Number(m))
export const depuisCDF = (cdf, devise, t) => (devise === 'USD' ? cdf / t : cdf)

export function useMonnaie() {
  const db = useDB()
  const t = taux(db)
  const devise = db.devise === 'USD' ? 'USD' : 'CDF'
  return {
    devise,
    taux: t,
    // Montant dans la devise choisie par l'utilisateur ; « ≈ » quand il est converti
    fmt(m, src = 'CDF') {
      if (m == null || m === '') return ''
      if ((src || 'CDF') === devise) return formatMontant(m, devise)
      const conv = devise === 'USD' ? Number(m) / t : Number(m) * t
      return `≈ ${formatMontant(arrondir(conv, devise), devise)}`
    },
    // Montant d'origine + équivalent : « 5 $ (≈ 11.500 CDF) »
    double(m, src = 'CDF') {
      const autre = src === 'USD' ? 'CDF' : 'USD'
      const conv = src === 'USD' ? Number(m) * t : Number(m) / t
      return `${formatMontant(m, src)} (≈ ${formatMontant(arrondir(conv, autre), autre)})`
    },
    enCDF: (m, src = 'CDF') => versCDF(m, src || 'CDF', t),
    // valeur saisie dans la devise d'affichage -> CDF (pour les filtres)
    saisieVersCDF: (m) => versCDF(m, devise, t),
    convertir: (m, de, vers) => arrondir(depuisCDF(versCDF(m, de, t), vers, t), vers),
  }
}
