package locations

// Centralized location data. The frontend mirrors this via GET /api/v1/public/locations
// (see frontend/src/constants/locations.js fallback). Edit here, nowhere else.

type Area struct {
	Name   string   `json:"name"`
	Cities []string `json:"cities"`
}
type Country struct {
	Name  string `json:"name"`
	Areas []Area `json:"areas"`
}

var SomalilandCities = []string{
	"Hargeisa", "Burao", "Borama", "Berbera", "Gabiley", "Sheikh", "Ceerigaabo",
	"Oodweyne", "Saylac", "Baki", "Lughaya", "Las Anod", "Buuhoodle", "Caynabo",
}

var PuntlandCities = []string{
	"Garowe", "Bosaso", "Galkayo", "Qardho", "Eyl", "Burtinle", "Galdogob",
	"Dhahar", "Badhan", "Iskushuban", "Bandarbeyla", "Hafun", "Alula", "Qandala",
}

var SomaliaCities = []string{
	"Mogadishu", "Baidoa", "Kismayo", "Beledweyne", "Jowhar", "Marka", "Afgooye",
	"Balcad", "Dhuusamareeb", "Guriel", "Adado", "Abudwaq", "Hudur", "Wajid",
	"Garbaharey", "Bardera", "Luuq", "Bu'aale", "Jilib", "Jamame", "Afmadow",
	"Barawe", "Wanlaweyn", "Qoryoley",
}

const OtherCity = "Other / Not Listed"

func All() []Country {
	return []Country{
		{Name: "Somalia", Areas: []Area{
			{Name: "Puntland", Cities: PuntlandCities},
			{Name: "Other Regions of Somalia", Cities: SomaliaCities},
		}},
		{Name: "Somaliland", Areas: []Area{
			{Name: "Somaliland", Cities: SomalilandCities},
		}},
	}
}

// ValidCity reports whether city is allowed for country+area (Other always allowed).
func ValidCity(country, area, city string) bool {
	if city == OtherCity || city == "" {
		return city == OtherCity
	}
	for _, c := range All() {
		if c.Name != country {
			continue
		}
		for _, a := range c.Areas {
			if area != "" && a.Name != area {
				continue
			}
			for _, cityName := range a.Cities {
				if cityName == city {
					return true
				}
			}
		}
	}
	return false
}

func ValidCountry(country string) bool {
	for _, c := range All() {
		if c.Name == country {
			return true
		}
	}
	return false
}
