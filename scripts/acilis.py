"""OSM opening_hours değerinden kapalı günleri çıkarır (rota, müzeleri kapalı oldukları güne koymasın diye)."""
import re

GUNLER = {"Su": 0, "Mo": 1, "Tu": 2, "We": 3, "Th": 4, "Fr": 5, "Sa": 6}
AYLAR = {"Jan": 1, "Feb": 2, "Mar": 3, "Apr": 4, "May": 5, "Jun": 6, "Jul": 7, "Aug": 8, "Sep": 9, "Oct": 10, "Nov": 11, "Dec": 12}
_SIRA = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"]


def _gunler(sec: str):
    """'Mo,We-Fr' -> {1,3,4,5}; tanınmazsa None. [..] (ayın n. günü) içeren seçici düzenli sayılmaz."""
    out = set()
    for p in sec.split(","):
        p = p.strip()
        if not p:
            return None
        m = re.fullmatch(r"(Mo|Tu|We|Th|Fr|Sa|Su)(?:-(Mo|Tu|We|Th|Fr|Sa|Su))?", p)
        if not m:
            return None
        a = _SIRA.index(m.group(1))
        b = _SIRA.index(m.group(2)) if m.group(2) else a
        i = a
        while True:
            out.add(GUNLER[_SIRA[i]])
            if i == b:
                break
            i = (i + 1) % 7
    return out


def acilis(s: str | None) -> dict:
    """OSM opening_hours değerinden haftalık kapalı günleri (kg, 0=Pazar), resmî tatilde kapalı olup
    olmadığını (ph) ve yıllık sabit kapalı günleri (kt, 'AA-GG') çıkarır. Emin olunamazsa boş döner;
    boş sonuç "kısıt yok" demektir, rota o yeri hiçbir günden kaçırmaz."""
    if not s or len(s) > 400:
        return {}
    s = s.strip()
    if s in ("24/7", "Mo-Su", "Mo-Su 00:00-24:00"):
        return {}
    acik, kapali, kt, ph, mevsim = set(), set(), [], 0, []
    for kural in re.split(r"\s*;\s*|\s*\|\|\s*|(?<=\d),\s*(?=(?:Mo|Tu|We|Th|Fr|Sa|Su|PH)\b)", s):
        k = kural.strip().rstrip(",")
        if not k:
            continue
        k = re.sub(r'\s*"[^"]*"\s*$', "", k)  # sondaki açıklama
        off = bool(re.search(r"\b(off|closed)\b$", k))
        govde = re.sub(r"\s*\b(off|closed)\b$", "", k).strip()
        # Resmî tatil
        if re.match(r"^PH\b", govde):
            if off and govde == "PH":
                ph = 1
            continue
        if govde.startswith("SH") or govde.startswith("easter") or govde.startswith("week"):
            continue
        # Yıllık sabit tarihler: "Dec 25,Jan 01 off", "Dec 24-26 off"
        m = re.fullmatch(r"((?:(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{1,2}(?:-\d{1,2})?\s*,?\s*)+)", govde)
        if m and off:
            for ay, g1, g2 in re.findall(r"(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{1,2})(?:-(\d{1,2}))?", govde):
                for g in range(int(g1), int(g2 or g1) + 1):
                    kt.append(f"{AYLAR[ay]:02d}-{g:02d}")
            continue
        # Mevsimlik kural: "Apr-Oct Tu-Su 10:00-18:00"
        m = re.match(r"^((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?:\s*\d{1,2})?(?:-(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?:\s*\d{1,2})?)?(?:,\s*)?)+:?\s*(.*)$", govde)
        if m and re.match(r"^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)", govde):
            govde = m.group(2).strip()
            hedef = "mevsim"
        else:
            hedef = "ana"
        # Gün seçici + saatler
        m = re.match(r"^([A-Za-z][A-Za-z,\-\[\]0-9]*)(?:\s*,?\s*PH)?\s*(.*)$", govde)
        if govde == "" or re.match(r"^\d", govde):
            gunler = set(range(7))
            saat = govde
        elif m:
            sec = m.group(1).rstrip(",")
            if "[" in sec:
                continue  # "Su[-1]" gibi ayda bir açılışlar düzenli sayılmaz
            sec = re.sub(r",?PH$", "", sec)
            gunler = _gunler(sec)
            if gunler is None:
                return {}
            saat = m.group(2)
        else:
            return {}
        if not off and saat and not re.match(r"^\d{1,2}:\d\d", saat):
            return {}
        if hedef == "mevsim":
            mevsim.append((gunler, off))
            continue
        if off:
            kapali |= gunler
            acik -= gunler
        else:
            acik |= gunler
            kapali -= gunler
    for g, off in mevsim:
        if not off:
            acik |= g  # mevsimlik açılış: yılın bir kısmında açık, kapalı sayma
    out = {}
    if acik:
        kg = sorted(set(range(7)) - acik)
        if kg and len(kg) < 7:
            out["kg"] = kg
    if ph:
        out["ph"] = 1
    if kt:
        out["kt"] = sorted(set(kt))
    return out
