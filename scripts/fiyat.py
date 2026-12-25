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
import time
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timezone
from zoneinfo import ZoneInfo

import httpx

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / "docs" / "data"
IST = ZoneInfo("Europe/Istanbul")
TCMB_URL = "https://www.tcmb.gov.tr/kurlar/today.xml"
TP_URL = "https://api.travelpayouts.com/aviasales/v3/prices_for_dates"
TP_GRUP = "https://api.travelpayouts.com/aviasales/v3/grouped_prices"
KURLAR = ["EUR", "USD", "GBP", "CAD", "CHF"]
AY_SAYISI = 12  # bugünden itibaren kaç ayın fiyatı toplanır
VERI_AZ = 5  # bu sayının altındaki örneklerde "veri az" denir
GUNLER = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"]

# Ülke -> varış şehirleri (Aviasales şehir kodu). İlk sıradakiler "popüler" olarak öne çıkar.
# İstanbul çıkışlı (IST şehir kodu İstanbul Havalimanı ve Sabiha Gökçen'i birlikte kapsar).
POPULER = 3
VARIS = {
    "Almanya": [("Berlin", "BER"), ("Münih", "MUC"), ("Frankfurt", "FRA"), ("Düsseldorf", "DUS"),
                ("Hamburg", "HAM"), ("Köln", "CGN"), ("Stuttgart", "STR"), ("Hannover", "HAJ"), ("Nürnberg", "NUE")],
    "Avusturya": [("Viyana", "VIE"), ("Salzburg", "SZG"), ("Innsbruck", "INN")],
    "Belçika": [("Brüksel", "BRU")],
    "Bulgaristan": [("Sofya", "SOF"), ("Varna", "VAR")],
    "Çekya": [("Prag", "PRG")],
    "Danimarka": [("Kopenhag", "CPH"), ("Billund", "BLL")],
    "Estonya": [("Tallinn", "TLL")],
    "Finlandiya": [("Helsinki", "HEL")],
    "Fransa": [("Paris", "PAR"), ("Nice", "NCE"), ("Lyon", "LYS"), ("Marsilya", "MRS"), ("Strazburg", "SXB")],
    "Hırvatistan": [("Zagreb", "ZAG"), ("Dubrovnik", "DBV"), ("Split", "SPU")],
    "Hollanda": [("Amsterdam", "AMS"), ("Rotterdam", "RTM"), ("Eindhoven", "EIN")],
    "İspanya": [("Madrid", "MAD"), ("Barselona", "BCN"), ("Valensiya", "VLC"), ("Malaga", "AGP"), ("Palma", "PMI")],
    "İsveç": [("Stokholm", "STO"), ("Göteborg", "GOT")],
    "İsviçre": [("Zürih", "ZRH"), ("Cenevre", "GVA"), ("Basel", "BSL")],
    "İtalya": [("Roma", "ROM"), ("Milano", "MIL"), ("Venedik", "VCE"), ("Napoli", "NAP"),
               ("Bolonya", "BLQ"), ("Floransa", "FLR"), ("Pisa", "PSA")],
    "İzlanda": [("Reykjavik", "REK")],
    "Letonya": [("Riga", "RIX")],
    "Litvanya": [("Vilnius", "VNO")],
    "Lüksemburg": [("Lüksemburg", "LUX")],
    "Macaristan": [("Budapeşte", "BUD")],
    "Malta": [("Malta", "MLA")],
    "Norveç": [("Oslo", "OSL"), ("Bergen", "BGO")],
    "Polonya": [("Varşova", "WAW"), ("Krakov", "KRK")],
    "Portekiz": [("Lizbon", "LIS"), ("Porto", "OPO")],
    "Romanya": [("Bükreş", "BUH"), ("Kluj", "CLJ")],
    "Slovakya": [("Bratislava", "BTS")],
    "Slovenya": [("Ljubljana", "LJU")],
    "Yunanistan": [("Atina", "ATH"), ("Selanik", "SKG")],
    # Schengen dışı: Uçak Bileti bölümünün popüler ve önerilen şehirleri (sitedeki EK listesi)
    "İngiltere": [("Londra", "LON"), ("Manchester", "MAN"), ("Edinburgh", "EDI")],
    "BAE": [("Dubai", "DXB"), ("Abu Dabi", "AUH")],
    "Gürcistan": [("Tiflis", "TBS"), ("Batum", "BUS")],
    "Azerbaycan": [("Bakü", "BAK")],
    "Mısır": [("Kahire", "CAI"), ("Şarm el-Şeyh", "SSH"), ("Hurghada", "HRG")],
    "Katar": [("Doha", "DOH")],
    "Fas": [("Marakeş", "RAK"), ("Kazablanka", "CAS")],
    "Sırbistan": [("Belgrad", "BEG")],
    "Bosna-Hersek": [("Saraybosna", "SJJ")],
    "Kuzey Makedonya": [("Üsküp", "SKP")],
    "Arnavutluk": [("Tiran", "TIA")],
    "Karadağ": [("Podgorica", "TGD")],
    "KKTC": [("Ercan (KKTC)", "ECN")],
    "Rusya": [("Moskova", "MOW")],
    "Japonya": [("Tokyo", "TYO")],
    "Güney Kore": [("Seul", "SEL")],
    "Tayland": [("Bangkok", "BKK"), ("Phuket", "HKT")],
    "Endonezya": [("Bali (Denpasar)", "DPS")],
    "Singapur": [("Singapur", "SIN")],
    "Malezya": [("Kuala Lumpur", "KUL")],
    "Maldivler": [("Maldivler (Male)", "MLE")],
    "ABD": [("New York", "NYC"), ("Los Angeles", "LAX"), ("Miami", "MIA")],
    "Kanada": [("Toronto", "YTO")],
}


# İstanbul dışı kalkışlar (sitedeki VZ.KALKIS ile aynı kodlar). Değer: API'ye sorulan kod (şehir kodu
# bir şehrin tüm havalimanlarını kapsar). Önce her kalkış için ay başına bir varışsız istek (o kalkıştan
# önbellekteki gidiş-dönüş biletler, VARIS şehirlerine süzülür), sonra yalnız verisi görünen şehir-ay
# çiftleri için varışlı istek (daha çok gün). Toplam birkaç yüz istek.
KALKIS = {"ESB": "ANK", "ADB": "IZM", "AYT": "AYT", "COV": "COV", "GZT": "GZT", "TZX": "TZX", "ASR": "ASR",
          "KYA": "KYA", "SZF": "SZF", "DIY": "DIY", "ERZ": "ERZ", "VAN": "VAN", "EZS": "EZS", "DLM": "DLM", "BJV": "BJV"}
SAYFA_EN_COK = 3  # 1000'lik sayfa; küçük kalkışlarda tek sayfa yetiyor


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
        "en_pahali_gunler": [{"tarih": g, "fiyat": round(p)} for g, p in sorted(gun_min.items(), key=lambda x: -x[1])[:5]],
        "gunler": {g: round(p) for g, p in sorted(gun_min.items())},
        "hafta_gunu": [{"gun": GUNLER[i], "ortalama": round(sum(v) / len(v)), "n": len(v)}
                       for i, v in sorted(hafta.items())],
    }


DONUS_EN_COK = 10  # her gidiş günü için en ucuz kaç dönüş günü saklanır


def donus_ozeti(biletler, gunler=None):
    """Gidiş-dönüş biletler -> {gidiş günü: {dönüş günü: en düşük fiyat}}; gidiş başına en ucuz DONUS_EN_COK dönüş."""
    gunler = {} if gunler is None else gunler
    for b in biletler:
        g, d, p = (b.get("departure_at") or "")[:10], (b.get("return_at") or "")[:10], b.get("price")
        if len(g) == 10 and len(d) == 10 and d > g and isinstance(p, (int, float)) and p > 0:
            x = gunler.setdefault(g, {})
            x[d] = round(min(p, x.get(d, p)))
    for g, x in gunler.items():
        if len(x) > DONUS_EN_COK:
            gunler[g] = dict(sorted(x.items(), key=lambda kv: kv[1])[:DONUS_EN_COK])
    return gunler


def donus_kaydet(kalkis, kod, gunler, okundu):
    """docs/data/donus/<KALKIŞ>-<VARIŞ>.json: bir gidiş günü seçilince takvimin dönüş fiyatları için."""
    if not gunler:
        return
    (DATA / "donus").mkdir(parents=True, exist_ok=True)
    (DATA / "donus" / f"{kalkis}-{kod}.json").write_text(json.dumps(
        {"okundu": okundu, "not": "Gidiş-dönüş, kişi başı, TL, tahmini. Anahtar gidiş günü, içindeki anahtar dönüş günü.",
         "gunler": {g: dict(sorted(x.items())) for g, x in sorted(gunler.items())}},
        ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def donus_temizle(kalkis):
    """Bu kalkışın eski dönüş dosyalarını siler (yalnız docs/data/donus/<KALKIŞ>-*.json)."""
    d = DATA / "donus"
    if d.is_dir():
        for f in d.glob(f"{kalkis}-*.json"):
            f.unlink()


def aylar(bugun, n=AY_SAYISI):
    y, m = bugun.year, bugun.month
    out = []
    for _ in range(n):
        out.append(f"{y:04d}-{m:02d}")
        m += 1
        if m > 12:
            y, m = y + 1, 1
    return out


def sehir_ozeti(client, token, kod, bugun, donus=None):
    aylar_ = {}
    for ay in aylar(bugun):
        r = client.get(TP_URL, params={"origin": "IST", "destination": kod, "departure_at": ay,
                                       "one_way": "false", "currency": "try", "sorting": "price",
                                       "limit": 1000, "token": token})
        time.sleep(0.2)  # API'yi yormamak için
        if r.status_code != 200:
            continue
        rows = (r.json() or {}).get("data") or []
        o = ozetle(rows)
        if o:
            aylar_[ay] = o
        if donus is not None:
            donus_ozeti(rows, donus)
    return aylar_


def bilet_guncelle(client, token, bugun=None):
    bugun = bugun or datetime.now(IST).date()
    okundu = datetime.now(timezone.utc).astimezone(IST).isoformat(timespec="minutes")
    sonuc = {}
    donus_temizle("IST")
    for ulke, sehirler in VARIS.items():
        liste = []
        for i, (ad, kod) in enumerate(sehirler):
            dn = {}
            liste.append({"ad": ad, "kod": kod, "populer": i < POPULER, "aylar": sehir_ozeti(client, token, kod, bugun, dn)})
            donus_kaydet("IST", kod, dn, okundu)
        # Eski biçimle uyum: ülke düzeyinde ilk şehir (başkent) de durur.
        sonuc[ulke] = {"sehir": liste[0]["ad"], "kod": liste[0]["kod"], "aylar": liste[0]["aylar"], "sehirler": liste}
    save("bilet.json", {
        "kaynak": "Aviasales arama önbelleği (Travelpayouts Data API), son 48 saatteki kullanıcı aramaları",
        "not": "Tahmini fiyat, resmî değil. Gidiş-dönüş, kişi başı, İstanbul çıkışlı, TL.",
        "okundu": okundu,
        "ulkeler": sonuc,
    })


def kalkis_aylik(client, token, origin, ay):
    """Bir kalkıştan bir ayda önbellekteki tüm gidiş-dönüş biletler (varış belirtilmeden)."""
    rows = []
    for sayfa in range(1, SAYFA_EN_COK + 1):
        r = client.get(TP_URL, params={"origin": origin, "departure_at": ay, "one_way": "false", "currency": "try",
                                       "sorting": "price", "limit": 1000, "page": sayfa, "token": token})
        time.sleep(0.2)
        if r.status_code != 200:
            break
        d = (r.json() or {}).get("data") or []
        rows += d
        if len(d) < 1000:
            break
    return rows


def kalkis_guncelle(client, token, bugun=None):
    """Her İstanbul dışı kalkış için docs/data/bilet-<KOD>.json (bilet.json ile aynı biçim)."""
    bugun = bugun or datetime.now(IST).date()
    okundu = datetime.now(timezone.utc).astimezone(IST).isoformat(timespec="minutes")
    hedef = {kod for sehirler in VARIS.values() for _, kod in sehirler}
    ozet = {}
    for site_kod, api_kod in KALKIS.items():
        varis = {}  # şehir kodu -> ay -> bilet listesi
        for ay in aylar(bugun):
            for b in kalkis_aylik(client, token, api_kod, ay):
                k = b.get("destination")
                if k in hedef:
                    varis.setdefault(k, {}).setdefault(ay, []).append(b)
        # Varışsız sorgu her şehir için ayda bir-iki gün döndürüyor; verisi görünen şehir-ay için
        # varışlı sorgu daha çok gün getiriyor (az istekle, yalnız dolu çiftler).
        for k, ay_bl in varis.items():
            for ay in list(ay_bl):
                r = client.get(TP_URL, params={"origin": api_kod, "destination": k, "departure_at": ay, "one_way": "false",
                                               "currency": "try", "sorting": "price", "limit": 1000, "token": token})
                time.sleep(0.2)
                d = (r.json() or {}).get("data") or [] if r.status_code == 200 else []
                if len(d) > len(ay_bl[ay]):
                    ay_bl[ay] = d
        ulkeler = {}
        donus_temizle(site_kod)
        for k, ay_bl in varis.items():
            dn = {}
            for bl in ay_bl.values():
                donus_ozeti(bl, dn)
            donus_kaydet(site_kod, k, dn, okundu)
        for ulke, sehirler in VARIS.items():
            liste = []
            for i, (ad, kod) in enumerate(sehirler):
                a = {ay: o for ay, bl in sorted(varis.get(kod, {}).items()) if (o := ozetle(bl))}
                liste.append({"ad": ad, "kod": kod, "populer": i < POPULER, "aylar": a})
            ulkeler[ulke] = {"sehir": liste[0]["ad"], "kod": liste[0]["kod"], "aylar": liste[0]["aylar"], "sehirler": liste}
        save(f"bilet-{site_kod}.json", {
            "kaynak": "Aviasales arama önbelleği (Travelpayouts Data API), son 48 saatteki kullanıcı aramaları",
            "not": "Tahmini fiyat, resmî değil. Gidiş-dönüş, kişi başı, TL.",
            "kalkis": site_kod, "okundu": okundu, "ulkeler": ulkeler,
        })
        ozet[site_kod] = len(varis)
    print("İstanbul dışı kalkışlar (verisi olan varış şehri sayısı):", ozet)


# Tek yön günlük fiyatlar: gidiş-dönüş önbelleği bir gidiş günü için yalnız bir-üç dönüş günü veriyor. Aynı önbellekte
# tek yön biletler gün gün çok daha dolu; dönüş takvimi boş günlerde "gidiş tek yön + dönüş tek yön" toplamını
# tahmini olarak gösterir. Her dönüş dosyası olan rota için gidiş yönünde gidiş ayları, dönüş yönünde o aylar ve
# bir sonraki ay sorulur (ay başına bir istek, grouped_prices günlük en ucuzu verir).
TEKYON_ISCI = 3
TEKYON_BEKLE = 0.35  # işçi başına istek arası; 3 işçiyle dakikada 600 istek sınırının altında kalır


def tekyon_gunluk(client, token, origin, destination, ay):
    """Bir yön ve bir ay için {gün: en düşük tek yön fiyat}."""
    try:
        r = client.get(TP_GRUP, params={"origin": origin, "destination": destination, "departure_at": ay,
                                        "group_by": "departure_at", "one_way": "true", "currency": "try", "token": token})
    except httpx.HTTPError:
        return {}
    finally:
        time.sleep(TEKYON_BEKLE)
    if r.status_code != 200:
        return {}
    d = (r.json() or {}).get("data") or {}
    out = {}
    if isinstance(d, dict):
        for g, b in d.items():
            p = b.get("price") if isinstance(b, dict) else None
            if len(g) == 10 and isinstance(p, (int, float)) and p > 0:
                out[g] = round(p)
    return out


def ay_sonraki(ay):
    y, m = int(ay[:4]), int(ay[5:7]) + 1
    return f"{y + (m > 12):04d}-{(m - 1) % 12 + 1:02d}"


def tekyon_rotalari():
    """docs/data/donus/*.json -> [(site kalkış, API kalkış, varış, {gidiş ayları})]."""
    d = DATA / "donus"
    out = []
    if not d.is_dir():
        return out
    for f in sorted(d.glob("*.json")):
        k, _, v = f.stem.partition("-")
        try:
            gunler = json.loads(f.read_text(encoding="utf-8")).get("gunler") or {}
        except ValueError:
            continue
        aylar_ = {g[:7] for g in gunler}
        if aylar_:
            out.append((k, "IST" if k == "IST" else KALKIS.get(k, k), v, aylar_))
    return out


def tekyon_guncelle(client, token, rotalar=None):
    """docs/data/tekyon/<KALKIŞ>-<VARIŞ>.json: {"git": {gün: fiyat}, "don": {gün: fiyat}} tek yön, kişi başı, TL."""
    rotalar = tekyon_rotalari() if rotalar is None else rotalar
    okundu = datetime.now(timezone.utc).astimezone(IST).isoformat(timespec="minutes")
    isler = []
    for k, api, v, aylar_ in rotalar:
        for ay in sorted(aylar_):
            isler.append((k, v, "git", api, v, ay))
        for ay in sorted(aylar_ | {ay_sonraki(a) for a in aylar_}):
            isler.append((k, v, "don", v, api, ay))
    with ThreadPoolExecutor(TEKYON_ISCI) as ex:
        sonuc = list(ex.map(lambda i: tekyon_gunluk(client, token, i[3], i[4], i[5]), isler))
    veri = {}
    for (k, v, yon, *_), g in zip(isler, sonuc):
        h = veri.setdefault((k, v), {"git": {}, "don": {}})[yon]
        for gun, f in g.items():
            h[gun] = min(f, h.get(gun, f))
    d = DATA / "tekyon"
    if d.is_dir():
        for f in d.glob("*.json"):
            f.unlink()
    d.mkdir(parents=True, exist_ok=True)
    yazilan = 0
    for (k, v), x in sorted(veri.items()):
        if not x["git"] and not x["don"]:
            continue
        (d / f"{k}-{v}.json").write_text(json.dumps(
            {"okundu": okundu, "not": "Tek yön, kişi başı, TL, tahmini. git: kalkıştan varışa, don: varıştan kalkışa; anahtar gün.",
             "git": dict(sorted(x["git"].items())), "don": dict(sorted(x["don"].items()))},
            ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        yazilan += 1
    print(f"Tek yön fiyatları: {len(isler)} istek, {yazilan} rota")
    return yazilan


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
                kalkis_guncelle(c, token)
                tekyon_guncelle(c, token)
            except Exception as e:  # noqa: BLE001
                print("Bilet verisi alınamadı:", e)
                hata = 1
        else:
            print("TRAVELPAYOUTS_TOKEN yok; bilet verisi atlandı")
    return hata


if __name__ == "__main__":
    sys.exit(main())
