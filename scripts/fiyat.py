"""Günlük fiyat verisi: TCMB döviz kurları ve (token varsa) tahmini uçak bileti fiyatları.

docs/data/kur.json   : TCMB "today.xml" günlük gösterge kurları (resmî kaynak).
docs/data/bilet.json : Travelpayouts / Aviasales Data API önbellek fiyatları (resmî değil, tahmini).
                       Yalnızca TRAVELPAYOUTS_TOKEN tanımlıysa güncellenir.
Ortalamalar aritmetik ortalamadır. Az veride "veri_az" işaretlenir.
Kullanım: python -m scripts.fiyat   (depo kökünden)
"""
import json
import os
import pathlib
import sys
import xml.etree.ElementTree as ET
from datetime import date, datetime, timezone
from zoneinfo import ZoneInfo

import httpx

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / "docs" / "data"
IST = ZoneInfo("Europe/Istanbul")
TCMB_URL = "https://www.tcmb.gov.tr/kurlar/today.xml"
TP_URL = "https://api.travelpayouts.com/aviasales/v3/prices_for_dates"
KURLAR = ["EUR", "USD", "GBP", "CAD", "CHF"]
VERI_AZ = 5  # bu sayının altındaki örneklerde "veri az" denir
GUNLER = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"]

# Ülke -> Aviasales şehir kodu (İstanbul çıkışlı, IST+SAW birlikte "IST" şehir kodudur)
VARIS = {
    "Almanya": ("BER", "Berlin"), "Avusturya": ("VIE", "Viyana"), "Belçika": ("BRU", "Brüksel"),
    "Bulgaristan": ("SOF", "Sofya"), "Çekya": ("PRG", "Prag"), "Danimarka": ("CPH", "Kopenhag"),
    "Estonya": ("TLL", "Tallinn"), "Finlandiya": ("HEL", "Helsinki"), "Fransa": ("PAR", "Paris"),
    "Hırvatistan": ("ZAG", "Zagreb"), "Hollanda": ("AMS", "Amsterdam"), "İspanya": ("MAD", "Madrid"),
    "İsveç": ("STO", "Stokholm"), "İsviçre": ("ZRH", "Zürih"), "İtalya": ("ROM", "Roma"),
    "İzlanda": ("REK", "Reykjavik"), "Letonya": ("RIX", "Riga"), "Litvanya": ("VNO", "Vilnius"),
    "Lüksemburg": ("LUX", "Lüksemburg"), "Macaristan": ("BUD", "Budapeşte"), "Malta": ("MLA", "Malta"),
    "Norveç": ("OSL", "Oslo"), "Polonya": ("WAW", "Varşova"), "Portekiz": ("LIS", "Lizbon"),
    "Romanya": ("BUH", "Bükreş"), "Slovakya": ("BTS", "Bratislava"), "Slovenya": ("LJU", "Ljubljana"),
    "Yunanistan": ("ATH", "Atina"),
}


def save(name, obj):
    DATA.mkdir(parents=True, exist_ok=True)
    (DATA / name).write_text(json.dumps(obj, ensure_ascii=False, indent=1), encoding="utf-8")


def _num(x):
    try:
        return float((x or "").strip())
    except ValueError:
        return None


def parse_tcmb(xml_text):
    """TCMB today.xml -> {'tarih': 'YYYY-MM-DD', 'kurlar': {'EUR': {...}}}. Okunamayan alan None kalır."""
    root = ET.fromstring(xml_text)
    d = root.get("Date") or ""  # AA/GG/YYYY
    try:
        tarih = datetime.strptime(d, "%m/%d/%Y").date().isoformat()
    except ValueError:
        tarih = None
    kurlar = {}
    for c in root.findall("Currency"):
        kod = c.get("CurrencyCode")
        if kod not in KURLAR:
            continue
        birim = _num(c.findtext("Unit")) or 1
        f = lambda tag: (lambda v: round(v / birim, 4) if v else None)(_num(c.findtext(tag)))
        kurlar[kod] = {"doviz_alis": f("ForexBuying"), "doviz_satis": f("ForexSelling"),
                       "efektif_satis": f("BanknoteSelling")}
    return {"tarih": tarih, "kurlar": kurlar}


def kur_guncelle(client):
    r = client.get(TCMB_URL)
    r.raise_for_status()
    k = parse_tcmb(r.text)
    if not k["kurlar"]:
        raise RuntimeError("TCMB sayfasından kur okunamadı")
    k.update({"kaynak": "Türkiye Cumhuriyet Merkez Bankası, günlük gösterge niteliğindeki kurlar",
              "kaynak_url": "https://www.tcmb.gov.tr/kurlar/today.xml",
              "okundu": datetime.now(timezone.utc).astimezone(IST).isoformat(timespec="minutes")})
    save("kur.json", k)
    return k


def ozetle(biletler):
    """Gidiş-dönüş bilet listesi -> günlük en ucuz, haftanın günü aritmetik ortalaması, en ucuz 5 gün."""
    gun_min = {}
    for b in biletler:
        g, p = (b.get("departure_at") or "")[:10], b.get("price")
        if len(g) == 10 and isinstance(p, (int, float)) and p > 0:
            gun_min[g] = min(p, gun_min.get(g, p))
    if not gun_min:
        return None
    hafta = {}
    for g, p in gun_min.items():
        hafta.setdefault(date.fromisoformat(g).weekday(), []).append(p)
    fiyatlar = list(gun_min.values())
    return {
        "gun_sayisi": len(gun_min),
        "veri_az": len(gun_min) < VERI_AZ,
        "ortalama": round(sum(fiyatlar) / len(fiyatlar)),
        "en_ucuz": round(min(fiyatlar)),
        "en_ucuz_gunler": [{"tarih": g, "fiyat": round(p)} for g, p in sorted(gun_min.items(), key=lambda x: x[1])[:5]],
        "hafta_gunu": [{"gun": GUNLER[i], "ortalama": round(sum(v) / len(v)), "n": len(v)}
                       for i, v in sorted(hafta.items())],
    }


def aylar(bugun, n=3):
    y, m = bugun.year, bugun.month
    out = []
    for _ in range(n):
        out.append(f"{y:04d}-{m:02d}")
        m += 1
        if m > 12:
            y, m = y + 1, 1
    return out


def bilet_guncelle(client, token, bugun=None):
    bugun = bugun or datetime.now(IST).date()
    sonuc = {}
    for ulke, (kod, sehir) in VARIS.items():
        sonuc[ulke] = {"sehir": sehir, "kod": kod, "aylar": {}}
        for ay in aylar(bugun):
            r = client.get(TP_URL, params={"origin": "IST", "destination": kod, "departure_at": ay,
                                           "one_way": "false", "currency": "try", "sorting": "price",
                                           "limit": 1000, "token": token})
            if r.status_code != 200:
                continue
            o = ozetle((r.json() or {}).get("data") or [])
            if o:
                sonuc[ulke]["aylar"][ay] = o
    save("bilet.json", {
        "kaynak": "Aviasales arama önbelleği (Travelpayouts Data API), son 48 saatteki kullanıcı aramaları",
        "not": "Tahmini fiyat, resmî değil. Gidiş-dönüş, kişi başı, İstanbul çıkışlı, TL.",
        "okundu": datetime.now(timezone.utc).astimezone(IST).isoformat(timespec="minutes"),
        "ulkeler": sonuc,
    })


def main():
    hata = 0
    with httpx.Client(timeout=30, headers={"Accept-Encoding": "gzip"}) as c:
        try:
            k = kur_guncelle(c)
            print("Kur güncellendi:", k["tarih"], k["kurlar"].get("EUR"))
        except Exception as e:  # noqa: BLE001
            print("Kur okunamadı:", e)
            hata = 1
        token = os.getenv("TRAVELPAYOUTS_TOKEN", "").strip()
        if token:
            try:
                bilet_guncelle(c, token)
                print("Bilet fiyatları güncellendi")
            except Exception as e:  # noqa: BLE001
                print("Bilet verisi alınamadı:", e)
                hata = 1
        else:
            print("TRAVELPAYOUTS_TOKEN yok; bilet verisi atlandı")
    return hata


if __name__ == "__main__":
    sys.exit(main())
