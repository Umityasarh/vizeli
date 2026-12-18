"""Rota aracı için gezi noktalarını önceden hazırlar.

site/veri/sehirler.json'daki her ülkenin en kalabalık şehirleri için OpenStreetMap (Overpass)
verisinden ünlü yerleri (wikidata etiketli müze, tarihî yer, park, pazar, manzara noktası)
ve en yakın IATA havalimanını çeker; site/veri/duraklar/<ÜLKE>.json dosyalarına yazar.
Site önce bu dosyalara bakar; olmayan şehirler için tarayıcıdan canlı sorgu yapar.
Veri: © OpenStreetMap katkıcıları (ODbL).
"""
import json
import math
import os
import pathlib
import re
import time
import urllib.parse

import httpx

from scripts.acilis import acilis

ROOT = pathlib.Path(__file__).resolve().parent.parent
VERI = ROOT / "site" / "veri"
CIKIS = VERI / "duraklar"
SEHIR_SAYISI = int(os.getenv("DURAK_SEHIR", "15"))
# Wikidata'da "takson" sınıfları: tür, cins vb. Bunlara bağlı OSM noktaları hayvanat bahçesindeki bölümlerdir.
TAKSON = {"Q16521", "Q7432", "Q55983715", "Q23038290", "Q310890", "Q4886", "Q34740", "Q35409"}
# Kişi, anlam ayrımı ve liste sayfaları: OSM'de bir anma plaketi ya da mezar yanlışlıkla kişinin kendisine bağlanmış olabiliyor.
KISI = {"Q5", "Q4167410", "Q13406463"}


def zayif(t: dict) -> int:
    """Gezi yeri olarak zayıf kayıtlar: çok ünlü değilse (Wikipedia'da en az bu kadar dilde maddesi yoksa) rotaya girmez.
    0 = sorun yok; 99 = hiç girmez."""
    hi, me = t.get("historic"), t.get("memorial")
    if me in ("plaque", "blue_plaque", "stolperstein", "bust", "stele", "ghost_bike") or hi in ("wayside_cross", "wayside_shrine", "boundary_stone", "milestone", "marker", "stone"):
        return 99
    if hi in ("tomb", "grave") and t.get("tomb") not in ("pyramid", "mausoleum", "hypogeum", "rock-cut", "tumulus", "crypt"):
        return 30
    if t.get("tourism") == "hotel" or t.get("building") == "hotel":
        return 30
    if t.get("office") or t.get("government") or t.get("amenity") in ("embassy", "police", "courthouse") or t.get("diplomatic"):
        return 30
    if (t.get("amenity") in ("university", "college", "school") or t.get("building") in ("university", "school", "college")) and t.get("tourism") not in ("museum", "gallery"):
        return 25
    if t.get("railway") == "station" or t.get("public_transport") == "station" or t.get("building") == "train_station":
        return 20
    if hi == "memorial":
        return 8
    if t.get("amenity") == "marketplace" and not t.get("wikidata"):
        return 99 if not t.get("name:en") else 0
    return 0
OP = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"]


def tur(t: dict) -> tuple[list[str], float, int]:
    tr, hi = t.get("tourism"), t.get("historic")
    if tr in ("museum", "gallery"):
        return ["muze"], 2, 1
    if hi in ("castle", "palace") or t.get("castle_type"):
        return ["tarih", "manzara"], 1.5, 1
    if hi in ("archaeological_site", "ruins"):
        return ["tarih"], 1.5, 0
    if hi in ("monument", "memorial"):
        return ["tarih"], 0.5, 0
    if t.get("amenity") == "place_of_worship" or t.get("building") in ("cathedral", "basilica", "church"):
        return ["tarih"], 0.75, 0
    if hi:
        return ["tarih"], 0.75, 0
    if tr == "viewpoint":
        return ["manzara"], 0.5, 0
    if tr in ("zoo", "theme_park", "aquarium"):
        return ["doga"], 3, 1
    if t.get("leisure") in ("park", "garden", "nature_reserve"):
        return ["doga"], 1, 0
    if t.get("amenity") == "marketplace":
        return ["yemek", "sokak"], 1, 0
    if t.get("shop"):
        return ["alis"], 1.5, 0
    if t.get("place") == "square":
        return ["sokak"], 0.5, 0
    return ["sokak", "tarih"], 1, 0


def sorgu(lat: float, lon: float, nufus: int) -> str:
    r = 6000 if nufus > 500000 else 4000 if nufus > 100000 else 2500
    a = f"(around:{r},{lat},{lon})"
    return (f'[out:json][timeout:90];(nwr{a}[tourism~"^(museum|gallery|attraction|viewpoint|zoo|aquarium|theme_park)$"][wikidata];'
            f"nwr{a}[historic][wikidata][name];nwr{a}[leisure~\"^(park|garden)$\"][wikidata];nwr{a}[amenity=marketplace][name];"
            f'nwr{a}[place=square][wikidata];nwr{a}[building~"^(cathedral|basilica)$"][wikidata];);out center tags;'
            f"nwr(around:45000,{lat},{lon})[aeroway=aerodrome][iata];out center tags 10;")


def cek(c: httpx.Client, q: str) -> dict:
    for deneme in range(4):
        url = OP[deneme % len(OP)]
        try:
            r = c.post(url, data={"data": q})
            if r.status_code in (429, 504):
                time.sleep(20 * (deneme + 1))
                continue
            r.raise_for_status()
            j = r.json()
            if j.get("remark") and not j.get("elements"):
                time.sleep(10)
                continue
            return j
        except (httpx.HTTPError, ValueError) as ex:
            print(f"  hata ({type(ex).__name__}), tekrar", flush=True)
            time.sleep(10 * (deneme + 1))
    return {"elements": []}


def unluluk(c: httpx.Client, qids: list[str]) -> dict[str, dict]:
    """Wikidata'dan her yerin kaç Wikipedia dilinde maddesi olduğunu (sitelinks) okur.
    Sagrada Família gibi gerçekten ünlü yerlerin 100'e yakın dilde maddesi varken
    küçük, ilginç müzelerin birkaç dilde maddesi olur; sıralama buna göre yapılır."""
    sonuc: dict[str, dict] = {}
    for i in range(0, len(qids), 50):
        parca = list(qids[i:i + 50])
        deneme = 0
        while parca and deneme < 6:
            try:
                r = c.get("https://www.wikidata.org/w/api.php", params={
                    "action": "wbgetentities", "ids": "|".join(parca), "props": "sitelinks|labels|claims", "languages": "tr|en", "format": "json"})
                if r.status_code == 429:
                    raise httpx.HTTPError("429")
                r.raise_for_status()
                j = r.json()
                hata = j.get("error")
                if hata:
                    # Silinmiş/birleştirilmiş tek bir kimlik bile tüm isteği düşürür: onu çıkarıp tekrar dene.
                    m = re.search(r"Q\d+", str(hata.get("id") or hata.get("info") or ""))
                    if m and m.group(0) in parca:
                        parca.remove(m.group(0))
                        continue
                    print(f"  wikidata hatası: {hata.get('code')}", flush=True)
                    break
                for q, e in (j.get("entities") or {}).items():
                    sl = e.get("sitelinks") or {}
                    cl = e.get("claims") or {}
                    lb = e.get("labels") or {}

                    def deger(p):
                        return [((x.get("mainsnak") or {}).get("datavalue") or {}).get("value") for x in cl.get(p, [])]
                    p31 = [v.get("id") for v in deger("P31") if isinstance(v, dict)]
                    p18 = [v for v in deger("P18") if isinstance(v, str)]
                    trw = (sl.get("trwiki") or {}).get("title", "")
                    sonuc[q] = {"sl": sum(1 for k in sl if k.endswith("wiki") and k not in ("commonswiki", "specieswiki")),
                                "trw": re.sub(r"\s*\([^)]*\)$", "", trw), "tr": (lb.get("tr") or {}).get("value", ""),
                                "en": (lb.get("en") or {}).get("value", ""), "p31": p31, "f": p18[0] if p18 else ""}
                break
            except (httpx.HTTPError, ValueError) as ex:
                deneme += 1
                print(f"  wikidata tekrar ({ex})", flush=True)
                time.sleep(5 * deneme)
        time.sleep(0.5)
    print(f"  wikidata: {len(sonuc)}/{len(qids)} yer okundu", flush=True)
    return sonuc


def isle(j: dict, lat: float, lon: float, c: httpx.Client | None = None) -> dict:
    st, ap, gor = [], [], set()
    for x in j.get("elements", []):
        t = x.get("tags") or {}
        la = x.get("lat") or (x.get("center") or {}).get("lat")
        lo = x.get("lon") or (x.get("center") or {}).get("lon")
        if la is None:
            continue
        if t.get("aeroway") == "aerodrome":
            if t.get("aerodrome") == "private":
                continue
            intl = bool(re.search(r"international|uluslararası", " ".join([t.get("name", ""), t.get("aerodrome:type", ""), t.get("aerodrome", "")]), re.I))
            ap.append((0 if intl else 1, math.hypot(la - lat, lo - lon), t["iata"]))
            continue
        # Hayvanat bahçesindeki hayvan bölümleri (kırmızı panda, goril...) gezi yeri değildir.
        if t.get("attraction") == "animal" or t.get("zoo") or t.get("animal") or t.get("enclosure") or t.get("species"):
            continue
        yerel = t.get("name") or ""
        trosm = t.get("name:tr") or ""
        # OSM'deki Türkçe ad zaman zaman yanlış ya da cümle gibi girilmiş oluyor; yalnızca ad gibi görünenler alınır.
        if trosm and (not trosm[:1].isupper() or len(trosm.split()) > 6):
            trosm = ""
        n = trosm or yerel
        if not n or n in gor:
            continue
        gor.add(n)
        zy = zayif(t)
        if zy >= 99:
            continue
        k, h, b = tur(t)
        # Ünlülük: kaç dilde adı olduğu (name:xx etiketi sayısı) iyi bir göstergedir; Eyfel gibi yerlerin 100'den fazla dilde adı vardır.
        dil = sum(1 for a in t if a.startswith("name:") and len(a) <= 8)
        w = round(min(dil, 60) / 6 + (1 if t.get("wikipedia") else 0) + (1 if t.get("name:tr") else 0) + (0.5 if t.get("tourism") == "museum" or t.get("historic") == "castle" else 0), 2)
        site = t.get("website") or t.get("contact:website")
        wp = t.get("wikipedia", "")
        u = site or ("https://tr.wikipedia.org/wiki/" + urllib.parse.quote(wp[3:].replace(" ", "_")) if wp.startswith("tr:") else f"https://www.openstreetmap.org/{x['type']}/{x['id']}")
        q = t.get("wikidata", "")
        d = {"q": q if re.fullmatch(r"Q\d+", q) else "", "n": n, "yn": yerel, "en": t.get("name:en") or t.get("name"), "la": round(la, 5), "lo": round(lo, 5), "k": k, "h": h, "b": b,
             "m": 1 if (t.get("wikipedia") and trosm) else 0, "w": w, "u": u, "r": 1 if site else 0, "zy": zy}
        d.update(acilis(t.get("opening_hours")))
        st.append(d)
    st.sort(key=lambda s: -s["w"])
    # Ünlülüğü Wikidata'dan doğrula: ilk 200 aday için kaç dilde Wikipedia maddesi olduğuna bak.
    aday = st[:200]
    sl = unluluk(c, [s["q"] for s in aday if s["q"]]) if c else {}
    if sl:
        temiz = []
        for s in aday:
            v = sl.get(s["q"])
            if v is not None:
                if set(v["p31"]) & TAKSON:
                    continue  # bir hayvan ya da bitki türü (hayvanat bahçesindeki bölüm), gezi yeri değil
                if set(v["p31"]) & KISI:
                    continue  # kayıt bir kişiye bağlanmış (ör. bir şairin anma plaketi), gezi yeri değil
                if s["zy"] and v["sl"] < s["zy"]:
                    continue  # otel, bakanlık, istasyon, mezar gibi kayıtlar yalnızca çok ünlüyse kalır
                # Türkçe ad: Türkçe Vikipedi madde adı, yoksa Wikidata'daki Türkçe etiket
                tr = v["trw"] or v["tr"]
                if tr:
                    s["n"] = tr
                    s["m"] = 1 if v["trw"] else s["m"]
                elif not s["n"] or s["n"] == s["yn"]:
                    s["n"] = v["en"] or s["en"] or s["yn"]  # Türkçesi yoksa İngilizce adı, yerel ad altta görünür
                if v["en"]:
                    s["en"] = v["en"]
                if v["f"]:
                    s["f"] = v["f"]  # Wikimedia Commons fotoğrafı (Wikidata P18)
                s["w"] = round(min(v["sl"], 120) / 8 + (1 if s["m"] else 0), 2)
            else:
                if s["zy"]:
                    continue
                s["w"] = round(s["w"] / 3, 2)  # Wikidata'da bulunamayan yer arkaya
            temiz.append(s)
        temiz.sort(key=lambda s: -s["w"])
        st = temiz
    gor2 = set()
    son = []
    for s in st:
        s.pop("q", None)
        s.pop("zy", None)
        if s["n"] in gor2:
            continue  # Türkçe adı aynı çıkan iki kayıt (ör. aynı yerin iki parçası)
        gor2.add(s["n"])
        if s.get("yn") == s["n"]:
            s.pop("yn")
        son.append(s)
    st = son
    ap.sort()
    return {"iata": ap[0][2] if ap else "", "s": st[:45]}


def main():
    sehirler = json.loads((VERI / "sehirler.json").read_text(encoding="utf-8"))
    CIKIS.mkdir(parents=True, exist_ok=True)
    with httpx.Client(timeout=120, headers={"User-Agent": "vizeli-rota/1.0 (+https://vizeli.online)"}) as c:
        secili = [u.strip() for u in os.getenv("ULKE", "").split(",") if u.strip()]
        for iso, liste in sehirler.items():
            if secili and iso not in secili:
                continue
            dosya = CIKIS / f"{iso}.json"
            eski = json.loads(dosya.read_text(encoding="utf-8")) if dosya.exists() else {}
            out = {}
            for ad, en, lat, lon, nufus in liste[:SEHIR_SAYISI]:
                v = isle(cek(c, sorgu(lat, lon, nufus)), lat, lon, c)
                if len(v["s"]) < 3 and ad in eski:
                    v = eski[ad]  # bu sefer okunamadıysa eski veriyi koru
                out[ad] = v
                print(f"{iso} {ad}: {len(v['s'])} durak, havalimanı {v['iata'] or '-'}", flush=True)
                # Her şehirden sonra kaydet: iş zaman aşımına uğrasa bile o ana kadar çekilenler kalır.
                dosya.write_text(json.dumps({**eski, **out}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
                time.sleep(2)
            dosya.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


if __name__ == "__main__":
    main()
