// Coordonnées approximatives du centre de chaque commune de Kinshasa.
// Par respect de la vie privée, on ne montre jamais l'adresse exacte d'un artisan :
// seulement son quartier, avec un léger décalage.
export const COORDS = {
  Gombe: [-4.3046, 15.3071], Lingwala: [-4.3215, 15.2985], Kintambo: [-4.3297, 15.2717],
  Ngaliema: [-4.3655, 15.2558], Limete: [-4.3617, 15.3442], Matete: [-4.3866, 15.3487],
  Masina: [-4.3853, 15.3946], Kalamu: [-4.3493, 15.3149], Bandal: [-4.3437, 15.2863],
  Lemba: [-4.4011, 15.3203], Barumbu: [-4.3145, 15.3212], 'Kasa-Vubu': [-4.3405, 15.3007],
  Kinshasa: [-4.3282, 15.3104], 'Ngiri-Ngiri': [-4.3546, 15.2963], Selembao: [-4.3805, 15.2812],
  Bumbu: [-4.3758, 15.2951], Makala: [-4.3757, 15.3102], Ngaba: [-4.3853, 15.3202],
  Kisenso: [-4.4182, 15.3407], 'Mont-Ngafula': [-4.4497, 15.2701], Ndjili: [-4.3906, 15.3703],
  Kimbanseke: [-4.4302, 15.4102], Nsele: [-4.3805, 15.4998], Maluku: [-4.0705, 15.5698],
}

// Petit décalage stable selon l'id, pour que deux artisans d'un même quartier n'aient pas la même distance
function decalage(id) {
  let h = 0
  for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) | 0
  return [((h % 100) / 100) * 0.012, (((h >> 8) % 100) / 100) * 0.012]
}

export function coordsArtisan(a) {
  const base = COORDS[a.quartier] || COORDS.Gombe
  const [dx, dy] = decalage(a.id)
  return [base[0] + dx, base[1] + dy]
}

export function distanceKm([lat1, lng1], [lat2, lng2]) {
  const R = 6371, r = (d) => (d * Math.PI) / 180
  const a = Math.sin(r(lat2 - lat1) / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lng2 - lng1) / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(a))
}

export const formatKm = (km) => (km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1).replace('.', ',')} km`)

// Lien de carte OpenStreetMap intégrable (aucune clé nécessaire)
export function carteEmbed([lat, lng], zoom = 0.025) {
  const bbox = [lng - zoom, lat - zoom * 0.7, lng + zoom, lat + zoom * 0.7].join(',')
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lng}`
}
export const carteLien = ([lat, lng]) => `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=15/${lat}/${lng}`

// Géolocalisation du navigateur -> Promise<[lat,lng]>
export function maPosition() {
  return new Promise((ok, ko) => {
    if (!navigator.geolocation) return ko(new Error("Ton téléphone ne permet pas la localisation. Choisis ton quartier à la place."))
    navigator.geolocation.getCurrentPosition(
      (p) => ok([p.coords.latitude, p.coords.longitude]),
      () => ko(new Error('Localisation refusée. Autorise-la dans ton navigateur ou choisis ton quartier.')),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    )
  })
}
