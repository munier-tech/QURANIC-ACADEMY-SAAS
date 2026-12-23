// Centralized location data — mirrors GET /api/v1/public/locations.
// The API is the source of truth; these constants are the offline fallback.
// Edit backend-go/locations/locations.go and this file together.

export const OTHER_CITY = 'Other / Not Listed'

export const FALLBACK_LOCATION_DATA = [
  {
    name: 'Somalia',
    areas: [
      { name: 'Puntland', cities: ['Garowe', 'Bosaso', 'Galkayo', 'Qardho', 'Eyl', 'Burtinle', 'Galdogob', 'Dhahar', 'Badhan', 'Iskushuban', 'Bandarbeyla', 'Hafun', 'Alula', 'Qandala'] },
      { name: 'Other Regions of Somalia', cities: ['Mogadishu', 'Baidoa', 'Kismayo', 'Beledweyne', 'Jowhar', 'Marka', 'Afgooye', 'Balcad', 'Dhuusamareeb', 'Guriel', 'Adado', 'Abudwaq', 'Hudur', 'Wajid', 'Garbaharey', 'Bardera', 'Luuq', "Bu'aale", 'Jilib', 'Jamame', 'Afmadow', 'Barawe', 'Wanlaweyn', 'Qoryoley'] },
    ],
  },
  {
    name: 'Somaliland',
    areas: [
      { name: 'Somaliland', cities: ['Hargeisa', 'Burao', 'Borama', 'Berbera', 'Gabiley', 'Sheikh', 'Ceerigaabo', 'Oodweyne', 'Saylac', 'Baki', 'Lughaya', 'Las Anod', 'Buuhoodle', 'Caynabo'] },
    ],
  },
]

export function citiesFor(countries, countryName, areaName) {
  const country = (countries || FALLBACK_LOCATION_DATA).find((c) => c.name === countryName)
  if (!country) return [OTHER_CITY]
  const area = country.areas.find((a) => a.name === areaName) || country.areas[0]
  return [...area.cities, OTHER_CITY]
}
