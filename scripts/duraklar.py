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

ROOT = pathlib.Path(__file__).resolve().parent.parent
VERI = ROOT / "site" / "veri"
CIKIS = VERI / "duraklar"
SEHIR_SAYISI = int(os.getenv("DURAK_SEHIR", "15"))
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


def unluluk(c: httpx.Client, qids: list[str]) -> dict[str, int]:
    """Wikidata'dan her yerin kaç Wikipedia dilinde maddesi olduğunu (sitelinks) okur.
    Sagrada Família gibi gerçekten ünlü yerlerin 100'e yakın dilde maddesi varken
    küçük, ilginç müzelerin birkaç dilde maddesi olur; sıralama buna göre yapılır."""
    sonuc: dict[str, int] = {}
    for i in range(0, len(qids), 50):
        parca = list(qids[i:i + 50])
        deneme = 0
        while parca and deneme < 6:
            try:
                r = c.get("https://www.wikidata.org/w/api.php", params={
                    "action": "wbgetentities", "ids": "|".join(parca), "props": "sitelinks", "format": "json"})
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
                    sonuc[q] = sum(1 for k in sl if k.endswith("wiki") and k not in ("commonswiki", "specieswiki"))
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
        n = t.get("name:tr") or t.get("name")
        if not n or n in gor:
            continue
        gor.add(n)
        k, h, b = tur(t)
        # Ünlülük: kaç dilde adı olduğu (name:xx etiketi sayısı) iyi bir göstergedir; Eyfel gibi yerlerin 100'den fazla dilde adı vardır.
        dil = sum(1 for a in t if a.startswith("name:") and len(a) <= 8)
        w = round(min(dil, 60) / 6 + (1 if t.get("wikipedia") else 0) + (1 if t.get("name:tr") else 0) + (0.5 if t.get("tourism") == "museum" or t.get("historic") == "castle" else 0), 2)
        site = t.get("website") or t.get("contact:website")
        wp = t.get("wikipedia", "")
        u = site or ("https://tr.wikipedia.org/wiki/" + urllib.parse.quote(wp[3:].replace(" ", "_")) if wp.startswith("tr:") else f"https://www.openstreetmap.org/{x['type']}/{x['id']}")
        q = t.get("wikidata", "")
        st.append({"q": q if re.fullmatch(r"Q\d+", q) else "", "n": n, "en": t.get("name:en") or t.get("name"), "la": round(la, 5), "lo": round(lo, 5), "k": k, "h": h, "b": b,
                   "m": 1 if (t.get("wikipedia") and t.get("name:tr")) else 0, "w": w, "u": u, "r": 1 if site else 0})
    st.sort(key=lambda s: -s["w"])
    # Ünlülüğü Wikidata'dan doğrula: ilk 200 aday için kaç dilde Wikipedia maddesi olduğuna bak.
    aday = st[:200]
    sl = unluluk(c, [s["q"] for s in aday if s["q"]]) if c else {}
    if sl:
        for s in aday:
            n = sl.get(s["q"])
            if n is not None:
                s["w"] = round(min(n, 120) / 8 + (1 if s["m"] else 0), 2)
            else:
                s["w"] = round(s["w"] / 3, 2)  # Wikidata'da bulunamayan yer arkaya
        aday.sort(key=lambda s: -s["w"])
        st = aday
    for s in st:
        s.pop("q", None)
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
