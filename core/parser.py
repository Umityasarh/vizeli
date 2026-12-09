"""Serbest metinden (Telegram mesajı, duyuru) randevu bilgisi çıkarır.

Kural tabanlıdır, dış servise veri göndermez. Satış/aracı ilanlarını ayıklar.
"""
import re
from dataclasses import dataclass, field
from datetime import date, timedelta

from .catalog import CITIES, COUNTRIES, VISA_TYPES, tr_lower

MONTHS = {
    "ocak": 1, "şubat": 2, "subat": 2, "mart": 3, "nisan": 4, "mayıs": 5, "mayis": 5,
    "haziran": 6, "temmuz": 7, "ağustos": 8, "agustos": 8, "eylül": 9, "eylul": 9,
    "ekim": 10, "kasım": 11, "kasim": 11, "aralık": 12, "aralik": 12,
    "january": 1, "february": 2, "march": 3, "april": 4, "may": 5, "june": 6, "july": 7,
    "august": 8, "september": 9, "october": 10, "november": 11, "december": 12,
}
_MONTH_RE = "|".join(sorted(MONTHS, key=len, reverse=True))

# Randevu satışı / aracılık ilanı işaretleri. Bunlar yayına alınmaz.
SALE_PATTERNS = [
    r"satılık", r"satilik", r"satıyor", r"satıyoruz", r"satış", r"fiyat", r"ücretli",
    r"ücret karşılığı", r"\d+\s*(tl|₺|€|euro|eur|usd|\$|dolar)\b", r"₺", r"garantili",
    r"randevu (alınır|alinir|ayarlanır|ayarlanir|ayarlıyoruz|ayarliyoruz|bulunur|temin)",
    r"randevunuzu (biz|alıyoruz|aliyoruz)", r"bize ulaş", r"özelden", r"ozelden", r"\bdm\b",
    r"whats?app", r"\bwp\b", r"wa\.me", r"iletişim için", r"\+?90\s?5\d{2}", r"\b05\d{2}\s?\d{3}",
    r"hızlı randevu", r"vip randevu", r"acil randevu hizmeti", r"komisyon",
]
_SALE_RE = re.compile("|".join(SALE_PATTERNS), re.IGNORECASE)

APPOINTMENT_WORDS = re.compile(
    r"randevu|açıldı|acildi|açık|acik|açılmış|boş tarih|bos tarih|müsait|musait|slot|takvim|bekleme listesi|appointment|available",
    re.IGNORECASE,
)
NEGATIVE_WORDS = re.compile(r"kapandı|kapandi|doldu|bitti|tükendi|tukendi|yok artık|no slots", re.IGNORECASE)


@dataclass
class Parsed:
    countries: list[str] = field(default_factory=list)
    cities: list[str] = field(default_factory=list)
    visa_type: str | None = None
    dates: list[str] = field(default_factory=list)
    is_sale: bool = False
    is_closed: bool = False
    is_relevant: bool = False


def _word_hit(text: str, alias: str) -> bool:
    return re.search(r"(?<![\wçğıöşü])" + re.escape(alias) + r"(?![a-zçğıöşü])", text) is not None


def _resolve_year(day: int, month: int, year: int | None, today: date) -> date | None:
    if year is not None:
        if year < 100:
            year += 2000
        try:
            return date(year, month, day)
        except ValueError:
            return None
    for y in (today.year, today.year + 1):
        try:
            d = date(y, month, day)
        except ValueError:
            continue
        if d >= today - timedelta(days=7):
            return d
    return None


def _expand(start: date, end: date) -> list[date]:
    if end < start or (end - start).days > 45:
        return [start]
    return [start + timedelta(days=i) for i in range((end - start).days + 1)]


def extract_dates(text: str, today: date | None = None) -> list[str]:
    today = today or date.today()
    t = tr_lower(text)
    found: list[date] = []
    consumed: list[tuple[int, int]] = []

    def free(a, b):
        return all(b <= x or a >= y for x, y in consumed)

    # 1) ISO: 2027-01-12
    for m in re.finditer(r"\b(20\d{2})-(\d{1,2})-(\d{1,2})\b", t):
        d = _resolve_year(int(m[3]), int(m[2]), int(m[1]), today)
        if d:
            found.append(d)
            consumed.append(m.span())

    # 2) Aralık: 12.01.2027 - 18.01.2027 veya 12.01-18.01
    num = r"(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?"
    for m in re.finditer(num + r"\s*(?:-|–|ile|ila|/)\s*" + num + r"\b", t):
        if not free(*m.span()):
            continue
        y2 = int(m[6]) if m[6] else None
        y1 = int(m[3]) if m[3] else y2
        a = _resolve_year(int(m[1]), int(m[2]), y1, today)
        b = _resolve_year(int(m[4]), int(m[5]), y2, today)
        if a and b:
            found.extend(_expand(a, b))
            consumed.append(m.span())

    # 3) Tekil sayısal: 12.01.2027, 12/01, 12.1
    for m in re.finditer(r"(?<![\d:])" + num + r"(?![\d:])", t):
        if not free(*m.span()):
            continue
        day, month = int(m[1]), int(m[2])
        if not (1 <= day <= 31 and 1 <= month <= 12):
            continue
        d = _resolve_year(day, month, int(m[3]) if m[3] else None, today)
        if d:
            found.append(d)
            consumed.append(m.span())

    # 4) Ay adlı: "12-18 ocak", "12, 14 ve 15 ocak 2027", "12 ocak"
    for m in re.finditer(r"((?:\d{1,2}\s*(?:,|ve|-|–|ile|ila)?\s*)+)\s*(" + _MONTH_RE + r")(?:\s+(20\d{2}))?", t):
        if not free(*m.span()):
            continue
        month = MONTHS[m[2]]
        year = int(m[3]) if m[3] else None
        part = m[1]
        days_in = [int(x) for x in re.findall(r"\d{1,2}", part)]
        is_range = bool(re.search(r"\d\s*(?:-|–|ila|ile)\s*\d", part)) and len(days_in) == 2
        if is_range:
            a = _resolve_year(days_in[0], month, year, today)
            b = _resolve_year(days_in[1], month, year, today)
            if a and b:
                found.extend(_expand(a, b))
        else:
            for dd in days_in:
                d = _resolve_year(dd, month, year, today)
                if d:
                    found.append(d)
        consumed.append(m.span())

    out = {d.isoformat() for d in found if today <= d <= today + timedelta(days=400)}

    # 5) Sadece ay: "Aralık 2026 randevuları", "ocak ayı" -> "2026-12" (gün belirtilmemiş)
    for m in re.finditer(r"\b(" + _MONTH_RE + r")(?:\s+(20\d{2}))?\b", t):
        if not free(*m.span()):
            continue
        month = MONTHS[m[1]]
        if m[1] == "may" or m[1] == "march":  # ingilizce kısa kelimelerle karışmasın
            continue
        year = int(m[2]) if m[2] else (today.year if month >= today.month else today.year + 1)
        key = f"{year:04d}-{month:02d}"
        if not any(x.startswith(key) for x in out) and (year, month) >= (today.year, today.month):
            out.add(key)
    return sorted(out)


def parse(text: str, today: date | None = None) -> Parsed:
    t = tr_lower(text or "")
    p = Parsed()
    for slug, (name, _op, aliases) in COUNTRIES.items():
        if any(_word_hit(t, tr_lower(a)) for a in aliases + [name]):
            p.countries.append(slug)
    for name, aliases in CITIES.items():
        if any(_word_hit(t, tr_lower(a)) for a in aliases + [name]):
            p.cities.append(name)
    for vt, words in VISA_TYPES.items():
        if any(w in t for w in words):
            p.visa_type = vt
            break
    p.dates = extract_dates(text or "", today)
    p.is_sale = bool(_SALE_RE.search(t))
    p.is_closed = bool(NEGATIVE_WORDS.search(t)) and not re.search(r"açıldı|acildi", t)
    p.is_relevant = bool(p.countries) and (bool(APPOINTMENT_WORDS.search(t)) or bool(p.dates))
    return p
