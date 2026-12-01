/**
 * Fixed vocabularies shared by rides, profiles, filters and the MCP server.
 * Fixed lists keep data coarse on purpose: a home area is a district, never
 * an address, and free text can't leak more than a member meant to share.
 */

export const REGIONS = {
  berlin: "Berlin",
  brandenburg: "Brandenburg",
  mv: "Mecklenburg-Vorpommern",
} as const;
export type Region = keyof typeof REGIONS;
export const REGION_KEYS = Object.keys(REGIONS) as [Region, ...Region[]];

export const PACES = {
  relaxed: "Relaxed (under 18 km/h)",
  steady: "Steady (18–24 km/h)",
  brisk: "Brisk (over 24 km/h)",
} as const;
export type Pace = keyof typeof PACES;
export const PACE_KEYS = Object.keys(PACES) as [Pace, ...Pace[]];

export const SURFACES = {
  paved: "Paved",
  mixed: "Mostly paved, some gravel",
  gravel: "Gravel and forest paths",
  trail: "Trails",
} as const;
export type Surface = keyof typeof SURFACES;
export const SURFACE_KEYS = Object.keys(SURFACES) as [Surface, ...Surface[]];

export const BIKE_TYPES = {
  city: "City / trekking",
  road: "Road",
  gravel: "Gravel",
  mtb: "Mountain bike",
  ebike: "E-bike",
  cargo: "Cargo bike",
  folding: "Folding bike",
  recumbent: "Recumbent / trike",
} as const;
export type BikeType = keyof typeof BIKE_TYPES;
export const BIKE_TYPE_KEYS = Object.keys(BIKE_TYPES) as [BikeType, ...BikeType[]];

export const LANGUAGES = {
  de: "Deutsch",
  en: "English",
  pl: "Polski",
  tr: "Türkçe",
  ar: "العربية",
  uk: "Українська",
  ru: "Русский",
  es: "Español",
  fr: "Français",
  it: "Italiano",
  vi: "Tiếng Việt",
} as const;
export type Language = keyof typeof LANGUAGES;
export const LANGUAGE_KEYS = Object.keys(LANGUAGES) as [Language, ...Language[]];

export const LOOKING_FOR = {
  company: "Company for easy rides",
  training: "Training partners",
  commute: "Commuting buddies",
  touring: "Touring and longer trips",
} as const;
export type LookingFor = keyof typeof LOOKING_FOR;
export const LOOKING_FOR_KEYS = Object.keys(LOOKING_FOR) as [LookingFor, ...LookingFor[]];

/** Districts (Bezirke, Landkreise, kreisfreie Städte). The coarsest useful "home area". */
export const HOME_AREAS: Record<Region, readonly string[]> = {
  berlin: [
    "Charlottenburg-Wilmersdorf",
    "Friedrichshain-Kreuzberg",
    "Lichtenberg",
    "Marzahn-Hellersdorf",
    "Mitte",
    "Neukölln",
    "Pankow",
    "Reinickendorf",
    "Spandau",
    "Steglitz-Zehlendorf",
    "Tempelhof-Schöneberg",
    "Treptow-Köpenick",
  ],
  brandenburg: [
    "Barnim",
    "Brandenburg an der Havel",
    "Cottbus",
    "Dahme-Spreewald",
    "Elbe-Elster",
    "Frankfurt (Oder)",
    "Havelland",
    "Märkisch-Oderland",
    "Oberhavel",
    "Oberspreewald-Lausitz",
    "Oder-Spree",
    "Ostprignitz-Ruppin",
    "Potsdam",
    "Potsdam-Mittelmark",
    "Prignitz",
    "Spree-Neiße",
    "Teltow-Fläming",
    "Uckermark",
  ],
  mv: [
    "Landkreis Rostock",
    "Ludwigslust-Parchim",
    "Mecklenburgische Seenplatte",
    "Nordwestmecklenburg",
    "Rostock",
    "Schwerin",
    "Vorpommern-Greifswald",
    "Vorpommern-Rügen",
  ],
};

/** Rough bounding box of Berlin, Brandenburg and MV, with a margin. Meeting pins must fall inside. */
export const SERVICE_AREA = { minLat: 51.2, maxLat: 54.8, minLng: 10.5, maxLng: 14.9 } as const;

export const REGION_CENTRES: Record<Region, { lat: number; lng: number; zoom: number }> = {
  berlin: { lat: 52.52, lng: 13.405, zoom: 10 },
  brandenburg: { lat: 52.4, lng: 13.3, zoom: 7 },
  mv: { lat: 53.8, lng: 12.6, zoom: 7 },
};
