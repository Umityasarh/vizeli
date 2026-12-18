"""Takvimlerde gösterilen resmî tatilleri hazırlar.

Türkiye ile site/veri/duraklar/ altındaki her ülke için bu yıl ve sonraki iki yılın resmî tatillerini
`holidays` kütüphanesinden okur ve site/veri/tatiller.json dosyasına yazar. Türkiye'nin adları Türkçe,
diğer ülkelerinkiler sık geçenler Türkçeye çevrilerek, kalanlar İngilizce yazılır.
Dinî bayramların tarihleri (Ramazan, Kurban vb.) kütüphanenin tahminidir; resmî ilanla bir gün kayabilir.
Çalıştırma: pip install holidays && python -m scripts.tatiller
"""
import datetime
import json
import pathlib
import re

import holidays

ROOT = pathlib.Path(__file__).resolve().parent.parent
VERI = ROOT / "site" / "veri"

TRC = {
    "New Year's Day": "Yılbaşı", "New Year's Eve": "Yılbaşı gecesi", "Christmas Day": "Noel", "Christmas Eve": "Noel arifesi",
    "Second Day of Christmas": "Noel'in ikinci günü", "Boxing Day": "Noel'in ikinci günü", "Saint Stephen's Day": "Aziz Stefanos Günü",
    "Labor Day": "İşçi Bayramı", "International Workers' Day": "İşçi Bayramı", "International Labor Day": "İşçi Bayramı",
    "May Day": "1 Mayıs", "Worker's Day": "İşçi Bayramı", "National Labor Day": "İşçi Bayramı",
    "Good Friday": "Kutsal Cuma", "Easter Monday": "Paskalya Pazartesisi", "Easter Sunday": "Paskalya", "Easter": "Paskalya",
    "Holy Saturday": "Kutsal Cumartesi", "Maundy Thursday": "Kutsal Perşembe", "Pentecost": "Pentekost", "Pentecost Monday": "Pentekost Pazartesisi",
    "Whit Monday": "Pentekost Pazartesisi", "Ascension Day": "İsa'nın Göğe Yükselişi", "Corpus Christi": "Corpus Christi",
    "All Saints' Day": "Azizler Günü", "All Souls' Day": "Ölüler Günü", "Epiphany": "Epifani (Üç Kral)",
    "Assumption Day": "Meryem'in Göğe Kabulü", "Assumption Of Mary Day": "Meryem'in Göğe Kabulü", "Feast of the Assumption": "Meryem'in Göğe Kabulü",
    "Immaculate Conception": "Lekesiz Gebelik Bayramı", "Feast of the Immaculate Conception": "Lekesiz Gebelik Bayramı",
    "National Day": "Ulusal Bayram", "Independence Day": "Bağımsızlık Günü", "Constitution Day": "Anayasa Günü",
    "Victory Day": "Zafer Günü", "Liberation Day": "Kurtuluş Günü", "Republic Day": "Cumhuriyet Günü", "Statehood Day": "Devlet Günü",
    "Midsummer Day": "Yaz Ortası Günü", "Midsummer Eve": "Yaz Ortası arifesi", "Children's Day": "Çocuk Bayramı",
    "Mother's Day": "Anneler Günü", "Father's Day": "Babalar Günü", "Armistice Day": "Mütareke Günü", "Remembrance Day": "Anma Günü",
    "Memorial Day": "Anma Günü", "Thanksgiving Day": "Şükran Günü", "German Unity Day": "Alman Birliği Günü", "King's Day": "Kral Günü",
    "Reformation Day": "Reform Günü", "Europe Day": "Avrupa Günü", "Freedom Day": "Özgürlük Günü", "Unity Day": "Birlik Günü",
    "Eid al-Fitr": "Ramazan Bayramı", "Eid al-Adha": "Kurban Bayramı", "Eid al-Fitr Holiday": "Ramazan Bayramı tatili",
    "Eid al-Adha Holiday": "Kurban Bayramı tatili", "Eid al-Fitr Second Day": "Ramazan Bayramı 2. gün", "Day of Arafah": "Arefe",
    "Islamic New Year": "Hicri Yılbaşı", "Prophet's Birthday": "Mevlid Kandili", "Isra' and Mi'raj": "Miraç Kandili",
    "Lunar New Year": "Ay Yeni Yılı", "Chinese New Year": "Çin Yeni Yılı", "Korean New Year": "Kore Yeni Yılı",
    "Vesak Day": "Vesak (Buda Günü)", "Buddha's Birthday": "Buda'nın Doğum Günü", "Diwali": "Divali",
    "International Women's Day": "Dünya Kadınlar Günü", "Day off": "Ek tatil", "Substitute Holiday": "Telafi tatili",
    "National Holiday": "Ulusal tatil", "Canada Day": "Kanada Günü", "Jan Hus Day": "Jan Hus Günü",
}


def ad(n: str) -> str:
    parca = []
    for p in n.split("; "):
        ek = ""
        m = re.match(r"^(.*?)\s*\((observed|estimated|in lieu|observed, estimated)\)$", p)
        if m:
            p, e = m.group(1), m.group(2)
            ek = " (tahmini)" if "estimated" in e else " (telafi)"
        if p.startswith("Day off"):
            p = "Day off"
        parca.append(TRC.get(p, p) + ek)
    return "; ".join(dict.fromkeys(parca))


def main():
    y0 = datetime.date.today().year
    yillar = range(y0, y0 + 3)
    out = {}
    tr = holidays.country_holidays("TR", years=yillar, language="tr")
    d = {str(k): v for k, v in sorted(tr.items())}
    # Bayram arifeleri yarım gün (13.00'ten sonra) tatildir; kütüphane eklemiyor.
    for k, v in list(d.items()):
        for b in ("Ramazan Bayramı", "Kurban Bayramı"):
            onceki = str(datetime.date.fromisoformat(k) - datetime.timedelta(days=1))
            if b in v and b not in d.get(onceki, ""):
                d.setdefault(onceki, b + " arifesi (yarım gün)")
    out["TR"] = dict(sorted(d.items()))
    for f in sorted((VERI / "duraklar").glob("*.json")):
        iso = f.stem
        try:
            h = holidays.country_holidays(iso, years=yillar, language="en_US")
        except (NotImplementedError, KeyError):
            continue
        out[iso] = {str(k): ad(v) for k, v in sorted(h.items())}
    (VERI / "tatiller.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print({k: len(v) for k, v in out.items()})


if __name__ == "__main__":
    main()
