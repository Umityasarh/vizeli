"""Ülke, aracı firma ve şehir kataloğu. Türkiye'deki başvuru merkezleri (Temmuz 2026 itibarıyla)."""

# slug -> (görünen ad, aracı firma, takma adlar)
COUNTRIES: dict[str, tuple[str, str, list[str]]] = {
    "cekya": ("Çekya", "VFS Global", ["çekya", "çek cumhuriyeti", "cek cumhuriyeti", "cekya", "czech", "czechia", "prag"]),
    "almanya": ("Almanya", "iDATA", ["almanya", "alman", "germany", "deutschland"]),
    "italya": ("İtalya", "iDATA", ["italya", "italy", "italia"]),
    "fransa": ("Fransa", "VFS Global", ["fransa", "france"]),
    "hollanda": ("Hollanda", "VFS Global", ["hollanda", "netherlands", "nederland"]),
    "ingiltere": ("İngiltere", "VFS Global", ["ingiltere", "birleşik krallık", "uk", "united kingdom"]),
    "ispanya": ("İspanya", "BLS International", ["ispanya", "spain", "españa"]),
    "yunanistan": ("Yunanistan", "Kosmos", ["yunanistan", "greece"]),
    "avusturya": ("Avusturya", "VFS Global", ["avusturya", "austria"]),
    "belcika": ("Belçika", "VFS Global", ["belçika", "belcika", "belgium"]),
    "isvicre": ("İsviçre", "VFS Global", ["isviçre", "isvicre", "switzerland"]),
    "danimarka": ("Danimarka", "VFS Global", ["danimarka", "denmark"]),
    "finlandiya": ("Finlandiya", "VFS Global", ["finlandiya", "finland"]),
    "bulgaristan": ("Bulgaristan", "VFS Global", ["bulgaristan", "bulgaria"]),
    "polonya": ("Polonya", "VFS Global", ["polonya", "poland"]),
    "macaristan": ("Macaristan", "AS Visa", ["macaristan", "hungary"]),
    "portekiz": ("Portekiz", "AS Visa", ["portekiz", "portugal"]),
    "isvec": ("İsveç", "VFS Global", ["isveç", "isvec", "sweden"]),
    "norvec": ("Norveç", "VFS Global", ["norveç", "norvec", "norway"]),
    "hirvatistan": ("Hırvatistan", "VFS Global", ["hırvatistan", "hirvatistan", "croatia"]),
    "malta": ("Malta", "VFS Global", ["malta"]),
    "litvanya": ("Litvanya", "VFS Global", ["litvanya", "lithuania"]),
    "letonya": ("Letonya", "VFS Global", ["letonya", "latvia"]),
    "estonya": ("Estonya", "VFS Global", ["estonya", "estonia"]),
    "slovenya": ("Slovenya", "VFS Global", ["slovenya", "slovenia"]),
    "slovakya": ("Slovakya", "VFS Global", ["slovakya", "slovakia"]),
    "luksemburg": ("Lüksemburg", "VFS Global", ["lüksemburg", "luksemburg", "luxembourg"]),
    "romanya": ("Romanya", "VFS Global", ["romanya", "romania"]),
}

CITIES: dict[str, list[str]] = {
    "İstanbul": ["istanbul", "ist", "beyoğlu", "beyoglu", "altunizade", "gayrettepe", "kartal"],
    "Ankara": ["ankara"],
    "İzmir": ["izmir"],
    "Antalya": ["antalya"],
    "Bursa": ["bursa"],
    "Gaziantep": ["gaziantep", "antep"],
    "Trabzon": ["trabzon"],
    "Edirne": ["edirne"],
    "Bodrum": ["bodrum"],
    "Adana": ["adana"],
    "Muğla": ["muğla", "mugla"],
}

VISA_TYPES: dict[str, list[str]] = {
    "Turistik": ["turistik", "turist", "tourist", "tourism"],
    "Ticari": ["ticari", "iş vizesi", "business"],
    "Öğrenci": ["öğrenci", "ogrenci", "eğitim", "student"],
    "Aile ziyareti": ["aile ziyaret", "akraba", "family"],
    "Ulusal (D)": ["ulusal vize", "d tipi", "uzun dönem", "national visa"],
}


def country_name(slug: str) -> str:
    return COUNTRIES[slug][0] if slug in COUNTRIES else slug


def country_operator(slug: str) -> str:
    return COUNTRIES[slug][1] if slug in COUNTRIES else ""


def country_list() -> list[dict]:
    return [{"slug": k, "name": v[0], "operator": v[1]} for k, v in
            sorted(COUNTRIES.items(), key=lambda kv: tr_lower(kv[1][0]))]


def tr_lower(s: str) -> str:
    return s.replace("I", "ı").replace("İ", "i").lower()


def find_country(text: str) -> str | None:
    t = tr_lower(text)
    for slug, (name, _, aliases) in COUNTRIES.items():
        if tr_lower(name) == t or slug == t or t in aliases:
            return slug
    return None


def find_city(text: str) -> str | None:
    t = tr_lower(text).strip()
    for name, aliases in CITIES.items():
        if tr_lower(name) == t or t in aliases:
            return name
    return None
