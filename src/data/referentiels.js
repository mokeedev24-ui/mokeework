// Listes utilisées par la recherche et les filtres

export const QUARTIERS = [
  'Gombe', 'Lingwala', 'Kintambo', 'Ngaliema', 'Limete', 'Matete', 'Masina', 'Kalamu',
  'Bandal', 'Lemba', 'Barumbu', 'Kasa-Vubu', 'Kinshasa', 'Ngiri-Ngiri', 'Selembao',
  'Bumbu', 'Makala', 'Ngaba', 'Kisenso', 'Mont-Ngafula', 'Ndjili', 'Kimbanseke', 'Nsele', 'Maluku',
]

export const METIERS = [
  'Plombier', 'Électricien', 'Mécanicien', 'Coiffeuse', 'Menuisier', 'Maçon',
  'Réparateur téléphone', 'Peintre', 'Femme de ménage', 'Photographe', 'DJ', 'Chauffeur',
  'Soudeur', 'Frigoriste', 'Couturière', 'Carreleur', 'Serrurier', 'Informaticien', 'Cuisinier traiteur',
  'Nounou', 'Maquilleuse', 'Vitrier', 'Réparateur électroménager', 'Jardinier', 'Déménageur', 'Esthéticienne',
]

export const DOMAINES = ['Informatique', 'Vente', 'Comptabilité', 'Marketing', 'Bâtiment', 'Santé', 'Logistique']

export const TYPES_CONTRAT = ['CDI', 'CDD', 'Stage', 'Journalier']

// Fourchettes de prix (artisans) – prix "à partir de", en CDF.
// Le libellé affiché est recalculé dans la devise choisie (voir libelleFourchette).
export const FOURCHETTES_PRIX = [
  { id: 'p1', label: 'Moins de 20.000 CDF', min: 0, max: 19999 },
  { id: 'p2', label: '20.000 – 50.000 CDF', min: 20000, max: 50000 },
  { id: 'p3', label: 'Plus de 50.000 CDF', min: 50001, max: Infinity },
]

// Fourchettes de salaire mensuel (emplois)
export const FOURCHETTES_SALAIRE = [
  { id: 's1', label: 'Moins de 500.000 CDF', min: 0, max: 499999 },
  { id: 's2', label: '500.000 – 1.000.000 CDF', min: 500000, max: 1000000 },
  { id: 's3', label: 'Plus de 1.000.000 CDF', min: 1000001, max: Infinity },
]

// Libellé d'une fourchette (montants en CDF) dans la devise d'affichage
export function libelleFourchette(x, fmt) {
  const m = (v) => fmt(v, 'CDF').replace('≈ ', '')
  if (x.max === Infinity) return `Plus de ${m(x.min - 1)}`
  if (x.min === 0) return `Moins de ${m(x.max + 1)}`
  return `${m(x.min)} – ${m(x.max)}`
}
