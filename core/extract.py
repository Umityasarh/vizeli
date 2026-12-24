"""Bir kanal mesajından ülke bazlı 'randevu açıldı' olaylarını çıkarır.

- Satış/iletişim satırları atılır; tamamen reklam olan mesajlar hiç kullanılmaz.
- Birden çok ülke içeren mesajlar satır satır bölünür; her ülke kendi tarihlerini alır.
- "Son tespit" özet raporlarındaki her 'DD.MM, HH:MM' zamanı ayrı bir 'seen' olayı olur (tespit anı).
"""
import re
from datetime import date, datetime

from .catalog import tr_lower
from .parser import _SALE_RE, APPOINTMENT_WORDS, NEGATIVE_WORDS, extract_dates, parse

RECAP_RE = re.compile(r"takip raporu|son (görülen|gorulen|tespit)|güncel (değil|degil)|müsait olmayabilir|musait olmayabilir|"
                      r"şu an (açık|acik|müsait|musait) olmayabilir|haftalık|haftalik|özet|ozet", re.I)
WAITLIST_RE = re.compile(r"bekleme liste|waiting ?list", re.I)
HANDLE_RE = re.compile(r"@\w{4,}")
# Kanal imzası ("Schengen Radar | Anlık Randevu Bildirimi", "Schengen Radar | 21.12.2026"): içindeki
# "randevu" kelimesi ve imza tarihi duyuruyu açılış sanmasın diye atılır.
SIGNATURE_RE = re.compile(r"^\W*schengen\s*radar\b", re.I)
# Açılış / bekleme listesi / tespit anlatan sözcükler. Sadece "randevu" geçmesi yetmez
# (ör. "randevu alma aşamasında yüz tanıma sistemine geçti" bir haberdir, açılış değil).
OPEN_RE = re.compile(r"açıl|acil|açık|acik|müsait|musait|boş tarih|bos tarih|boş yer|slot|bekleme listesi|waiting ?list|"
                     r"available|bildirimi geldi|randevu tarih|en erken randevu|hareketlil|tespit|görüldü|goruldu", re.I)


def clean_lines(text: str) -> list[str]:
    out = []
    for line in (text or "").splitlines():
        l = line.strip()
        if not l:
            continue
        if _SALE_RE.search(tr_lower(l)) or HANDLE_RE.search(l) or SIGNATURE_RE.search(tr_lower(l)):
            continue
        out.append(l)
    return out


def is_pure_ad(text: str) -> bool:
    """Satış işareti var ve temizlendikten sonra randevu bilgisi kalmıyorsa reklamdır."""
    if not _SALE_RE.search(tr_lower(text or "")) and not HANDLE_RE.search(text or ""):
        return False
    rest = "\n".join(clean_lines(text))
    p = parse(rest)
    return not (p.countries and APPOINTMENT_WORDS.search(tr_lower(rest)))


SEEN_RE = re.compile(r"(?<!\d)(\d{1,2})[./](\d{1,2})\s*,?\s*(\d{1,2})[:.](\d{2})(?!\d)")


def seen_times(seg: str, posted: date) -> list[str]:
    """Özet raporlardaki 'DD.MM, HH:MM' son tespit zamanlarını geçmiş tarih olarak çözer."""
    out = []
    for m in SEEN_RE.finditer(seg):
        d, mo, h, mi = (int(x) for x in m.groups())
        try:
            t = datetime(posted.year, mo, d, h, mi)
            if t.date() > posted:
                t = t.replace(year=posted.year - 1)
        except ValueError:
            continue
        out.append(t.isoformat(timespec="minutes"))
    return out


def extract_events(text: str, posted: date) -> list[dict]:
    if not text or is_pure_ad(text):
        return []
    lines = clean_lines(text)
    full = "\n".join(lines)
    whole = parse(full, posted)
    if not whole.countries or whole.is_closed:
        return []
    if not (APPOINTMENT_WORDS.search(tr_lower(full)) or whole.dates):
        return []
    if not (OPEN_RE.search(tr_lower(full)) or RECAP_RE.search(full) or (whole.dates and APPOINTMENT_WORDS.search(tr_lower(full)))):
        return []
    recap = bool(RECAP_RE.search(full)) or len(whole.countries) >= 3

    if len(whole.countries) == 1:
        segments = [(whole.countries[0], full, whole.cities)]
    else:
        # Satır bazlı bölme: ülke geçen satır yeni bölüm başlatır; sadece şehir geçen satır şehir bağlamıdır.
        segments, cur, ctx_city = [], None, []
        for l in lines:
            p = parse(l, posted)
            if p.countries:
                if cur:
                    segments.append(cur)
                cur = [p.countries[0], l, p.cities or list(ctx_city)]
            elif p.cities and not p.dates:
                ctx_city = p.cities
                if cur:
                    segments.append(cur)
                    cur = None
            elif cur:
                cur[1] += "\n" + l
                if p.cities:
                    cur[2] = list(dict.fromkeys(cur[2] + p.cities))
        if cur:
            segments.append(cur)
        segments = [tuple(s) for s in segments]

    events = []
    for country, seg_text, cities in segments:
        p = parse(seg_text, posted)
        if NEGATIVE_WORDS.search(tr_lower(seg_text)) and not re.search(r"açıldı|acildi|açık|acik", tr_lower(seg_text)):
            continue
        if recap:
            # "Son tespit" raporu: her zaman damgası, o ülkenin o şehirde açık görüldüğü ayrı bir andır.
            for ts in seen_times(seg_text, posted):
                for city in (cities or [None]):
                    events.append({"country": country, "cities": [city] if city else [],
                                   "visa_type": None, "dates": [], "kind": "seen", "detected_at": ts})
            continue
        events.append({
            "country": country,
            "cities": cities or [],
            "visa_type": p.visa_type or whole.visa_type,
            "dates": extract_dates(seg_text, posted),
            "kind": "waitlist" if WAITLIST_RE.search(seg_text) else "open",
        })
    return events
