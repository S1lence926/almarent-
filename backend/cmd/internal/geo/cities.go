// Package geo содержит справочник городов Казахстана, поддерживаемых AlmaRent.
package geo

import "strings"

// City — поддерживаемый город. Center используется для геокодинга и карт.
type City struct {
	Name   string
	Lat    float64
	Lng    float64
	Region string
}

var Cities = []City{
	{Name: "Алматы", Lat: 43.238949, Lng: 76.889709, Region: "Алматинская область"},
	{Name: "Астана", Lat: 51.169392, Lng: 71.449074, Region: "Акмолинская область"},
	{Name: "Шымкент", Lat: 42.341685, Lng: 69.590101, Region: "Туркестанская область"},
	{Name: "Караганда", Lat: 49.804683, Lng: 73.109382, Region: "Карагандинская область"},
	{Name: "Актау", Lat: 43.635555, Lng: 51.168611, Region: "Мангистауская область"},
	{Name: "Атырау", Lat: 47.116667, Lng: 51.883333, Region: "Атырауская область"},
	{Name: "Актобе", Lat: 50.283933, Lng: 57.166667, Region: "Актюбинская область"},
	{Name: "Тараз", Lat: 42.9, Lng: 71.366667, Region: "Жамбылская область"},
	{Name: "Павлодар", Lat: 52.287303, Lng: 76.967384, Region: "Павлодарская область"},
	{Name: "Усть-Каменогорск", Lat: 49.948333, Lng: 82.6275, Region: "Восточно-Казахстанская область"},
	{Name: "Костанай", Lat: 53.214444, Lng: 63.624722, Region: "Костанайская область"},
	{Name: "Кызылорда", Lat: 44.847907, Lng: 65.499809, Region: "Кызылординская область"},
	{Name: "Уральск", Lat: 51.203889, Lng: 51.370833, Region: "Западно-Казахстанская область"},
	{Name: "Петропавловск", Lat: 54.875278, Lng: 69.162778, Region: "Северо-Казахстанская область"},
	{Name: "Туркестан", Lat: 43.297292, Lng: 68.251748, Region: "Туркестанская область"},
	{Name: "Темиртау", Lat: 50.054722, Lng: 72.964722, Region: "Карагандинская область"},
}

var aliases = map[string]string{
	"алма-ата":         "Алматы",
	"almaty":           "Алматы",
	"нур-султан":       "Астана",
	"нурсултан":        "Астана",
	"astana":           "Астана",
	"шымкент":          "Шымкент",
	"chimkent":         "Шымкент",
	"караганда":        "Караганда",
	"актау":            "Актау",
	"актобе":           "Актобе",
	"актюбинск":        "Актобе",
	"усть-каменогорск": "Усть-Каменогорск",
	"устькаменогорск":  "Усть-Каменогорск",
	"кызылорда":        "Кызылорда",
	"уральск":          "Уральск",
}

// Normalize приводит название города к каноническому виду.
// Возвращает false, если город не поддерживается.
func Normalize(raw string) (string, bool) {
	value := strings.TrimSpace(raw)
	if value == "" {
		return "", false
	}
	lower := strings.ToLower(value)
	if canonical, ok := aliases[lower]; ok {
		return canonical, true
	}
	for _, city := range Cities {
		if strings.EqualFold(city.Name, value) {
			return city.Name, true
		}
	}
	return "", false
}

// IsValid сообщает, поддерживается ли город.
func IsValid(raw string) bool {
	_, ok := Normalize(raw)
	return ok
}

// Default возвращает город по умолчанию.
func Default() string { return "Алматы" }

// Center возвращает координаты центра города.
func Center(city string) (lat, lng float64, ok bool) {
	name, ok := Normalize(city)
	if !ok {
		return 0, 0, false
	}
	for _, c := range Cities {
		if c.Name == name {
			return c.Lat, c.Lng, true
		}
	}
	return 0, 0, false
}
