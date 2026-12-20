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
# Bir ülkenin işi bu kadar dakikayı geçince sunucu hatalarında uzun uzun beklenmez (iş zaman aşımına düşmesin).
BITIS = time.time() + 60 * float(os.getenv("DURAK_SURE_DK", "32"))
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
OP = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter",
      "https://overpass.private.coffee/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter"]
SPARQL = "https://query.wikidata.org/sparql"

# Wikidata "tür" (P31) sınıfları. OSM her ünlü yeri bulamıyor (ör. Lizbon'da Belém Kulesi, Dubai'de Burj Khalifa,
# semtler, caddeler, köprüler); bu yüzden şehir çevresindeki ünlü Wikidata kayıtları ikinci kaynak olarak eklenir.
# Her sınıf: (ilgi türleri, süre saat, bilet). Liste dışındaki kayıtlar yalnızca koruma altındaki tarihî yerse alınır.
WD_TUR = {
    # müzeler
    **{q: (["muze"], 2, 1) for q in ("Q33506", "Q207694", "Q17431399", "Q3329412", "Q1007870", "Q2772772", "Q588140",
                                     "Q1595639", "Q15206070", "Q2087181", "Q148319", "Q756102")},
    # dinî yapılar
    **{q: (["tarih"], 0.75, 0) for q in ("Q16970", "Q2977", "Q163687", "Q120560", "Q56242215", "Q317557", "Q1088552",
                                         "Q32815", "Q34627", "Q44539", "Q842402", "Q5393308", "Q845945", "Q697295",
                                         "Q44613", "Q160742", "Q108325")},
    # kale, saray
    **{q: (["tarih", "manzara"], 1.5, 1) for q in ("Q23413", "Q57821", "Q1785071", "Q16560", "Q53536964", "Q751876", "Q88291")},
    # anıt, tarihî yer, ören yeri
    **{q: (["tarih"], 0.5, 0) for q in ("Q4989906", "Q575759", "Q5003624", "Q143912", "Q179700", "Q1081138", "Q12516",
                                        "Q2319498", "Q358", "Q9259")},
    **{q: (["tarih"], 1.5, 1) for q in ("Q839954", "Q109607", "Q15661340")},
    # meydan, cadde, semt, tarihî çarşı bölgesi
    **{q: (["sokak"], 0.5, 0) for q in ("Q174782", "Q54114", "Q79007", "Q7543083", "Q12280", "Q12570", "Q12284", "Q537127")},
    **{q: (["sokak", "tarih"], 1.5, 0) for q in ("Q123705", "Q2983893", "Q15243209", "Q16837104", "Q5327369")},
    # park, bahçe, plaj, doğa
    **{q: (["doga"], 1, 0) for q in ("Q22698", "Q22746", "Q1107656", "Q167346", "Q40080", "Q54050", "Q8502")},
    **{q: (["doga"], 3, 1) for q in ("Q2281788", "Q43501", "Q194195")},
    # kule, gökdelen, seyir noktası
    **{q: (["manzara"], 1, 1) for q in ("Q12518", "Q11303", "Q1440300", "Q11166728")},
    **{q: (["manzara", "sokak"], 0.5, 0) for q in ("Q483453",)},  # çeşme / gösteri çeşmesi
    # tiyatro, opera (binası da görülür)
    **{q: (["tarih", "gece"], 0.5, 0) for q in ("Q24354", "Q153562", "Q1060829")},
    # pazar, çarşı, AVM
    **{q: (["yemek", "sokak", "alis"], 1, 0) for q in ("Q330284", "Q11315", "Q31374404")},
}
# Koruma altındaki tarihî yer işaretleri (kültürel miras, tescilli yapı): sınıfı listede olmasa da alınır.
# Kule ve gökdelenlerin çoğu gezi yeri değildir: yalnızca çok ünlüyse ya da "simge yapı"/seyir kulesiyse alınır.
WD_ZAYIF = {"Q12518", "Q11303", "Q11166728"}
WD_SIMGE = {"Q2319498", "Q1440300"}
WD_MIRAS = {"Q210272", "Q2065736", "Q1516079", "Q811165", "Q35112127"}
# Gezi yeri olmayanlar: ülke, şehir, idari bölge, istasyon, havalimanı, üniversite, kurum, olay vb.
WD_RED = {"Q6256", "Q3624078", "Q515", "Q1549591", "Q486972", "Q5119", "Q56061", "Q1131296", "Q56046844", "Q13217644",
          "Q15284", "Q2074737", "Q484170", "Q262166", "Q747074", "Q1637706", "Q3957", "Q532", "Q5084",
          "Q55488", "Q928830", "Q22808403", "Q55485", "Q1567913", "Q1248784", "Q644371", "Q94993988", "Q1793804",
          "Q3918", "Q38723", "Q1187811", "Q3914", "Q9842", "Q875538", "Q43229", "Q4830453", "Q783794", "Q891723",
          "Q16917", "Q27686", "Q1664720", "Q7278", "Q327333", "Q2659904", "Q5", "Q4022", "Q23397", "Q3455656",
          "Q2363637", "Q3775649", "Q3032141", "Q192611", "Q37002670", "Q1802801", "Q66344", "Q11691", "Q5503",
          "Q1076486", "Q483110", "Q1154710", "Q2338524", "Q641226", "Q18674739", "Q1331380", "Q177716", "Q188055",
          "Q178561", "Q1190554", "Q13406463", "Q4167410"}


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
    for deneme in range(8 if time.time() < BITIS else 2):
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
            print(f"  hata ({type(ex).__name__}, {url.split('/')[2]}), tekrar", flush=True)
            time.sleep(min(10 * (deneme + 1), 45))
    return {"elements": [], "hata": 1}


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


def wd_sorgu(lat: float, lon: float, nufus: int) -> str:
    """Şehir çevresinde, en az belirli sayıda dilde Wikipedia maddesi olan Wikidata kayıtları."""
    km, esik = (15, 15) if nufus > 2000000 else (10, 12) if nufus > 500000 else (6, 8) if nufus > 100000 else (4, 5)
    return ("SELECT ?item ?sl (SAMPLE(?loc) AS ?ll) (SAMPLE(?en0) AS ?en) (SAMPLE(?tr0) AS ?tr) (SAMPLE(?trw0) AS ?trw) "
            "(SAMPLE(?img0) AS ?img) (GROUP_CONCAT(DISTINCT STRAFTER(STR(?c),\"entity/\");separator=\",\") AS ?tur) "
            "(COUNT(?h) AS ?miras) WHERE { SERVICE wikibase:around { ?item wdt:P625 ?loc . "
            f'bd:serviceParam wikibase:center "Point({lon} {lat})"^^geo:wktLiteral . bd:serviceParam wikibase:radius "{km}" . }} '
            f"?item wikibase:sitelinks ?sl . FILTER(?sl >= {esik}) OPTIONAL {{ ?item wdt:P31 ?c }} OPTIONAL {{ ?item wdt:P1435 ?h }} "
            'OPTIONAL { ?item rdfs:label ?en0 FILTER(LANG(?en0)="en") } OPTIONAL { ?item rdfs:label ?tr0 FILTER(LANG(?tr0)="tr") } '
            "OPTIONAL { ?a schema:about ?item ; schema:isPartOf <https://tr.wikipedia.org/> ; schema:name ?trw0 } "
            "OPTIONAL { ?item wdt:P18 ?img0 } } GROUP BY ?item ?sl ORDER BY DESC(?sl) LIMIT 300")


def wd_cek(c: httpx.Client, q: str) -> list[dict]:
    for deneme in range(4):
        try:
            r = c.get(SPARQL, params={"query": q, "format": "json"})
            if r.status_code in (429, 500, 502, 503, 504):
                time.sleep(15 * (deneme + 1))
                continue
            r.raise_for_status()
            return r.json()["results"]["bindings"]
        except (httpx.HTTPError, ValueError, KeyError) as ex:
            print(f"  sparql tekrar ({type(ex).__name__})", flush=True)
            time.sleep(10 * (deneme + 1))
    return None  # dört denemede de okunamadı (boş sonuçtan ayrı tutulur)


def wd_isle(satirlar: list[dict]) -> list[dict]:
    """SPARQL satırlarını durak kaydına çevirir; gezi yeri olmayan sınıfları eler."""
    out = []
    for b in satirlar:
        def v(k):
            return (b.get(k) or {}).get("value", "")
        q = v("item").rsplit("/", 1)[-1]
        m = re.match(r"Point\(([-\d.]+) ([-\d.]+)\)", v("ll"))
        en = v("en")
        if not m or not en or not re.fullmatch(r"Q\d+", q):
            continue
        tur_ = set(filter(None, v("tur").split(",")))
        sl = int(v("sl") or 0)
        es = [WD_TUR[t] for t in tur_ if t in WD_TUR]
        if tur_ & (TAKSON | KISI):
            continue
        # istasyon, otel gibi sınıflar elenir; ama gezi yeri sınıfı da taşıyan çok ünlüler kalır (Burj Al Arab, Grand Central)
        red = tur_ & WD_RED
        if red and not (es and sl >= 40) and not (red <= {"Q27686"} and sl >= 60):
            continue
        miras = bool(tur_ & WD_MIRAS or int(v("miras") or 0))
        if es and set(t for t in tur_ if t in WD_TUR) <= WD_ZAYIF and not tur_ & WD_SIMGE and not miras and sl < 100:
            continue
        if not es and red:
            es = [(["manzara"], 0.5, 0)]  # çok ünlü otel binası (ör. Burj Al Arab): dışarıdan görülür
        if es:
            # birden çok sınıf varsa en uzun süreli olanı (ör. hem kilise hem müze ise müze)
            k, h, bl = max(es, key=lambda e: e[1])
        elif miras:
            k, h, bl = ["tarih"], 0.75, 0
        else:
            continue
        trw = re.sub(r"\s*\([^)]*\)$", "", v("trw"))
        n = trw or v("tr") or en
        img = v("img")
        f = urllib.parse.unquote(img.rsplit("/", 1)[-1]).replace("_", " ") if "Special:FilePath/" in img else ""
        d = {"q": q, "n": n, "yn": en, "en": en, "la": round(float(m.group(2)), 5), "lo": round(float(m.group(1)), 5),
             "k": list(k), "h": h, "b": bl, "m": 1 if trw else 0, "w": round(min(sl, 120) / 8 + (1 if trw else 0), 2),
             "u": ("https://tr.wikipedia.org/wiki/" + urllib.parse.quote(v("trw").replace(" ", "_"))) if trw else f"https://www.wikidata.org/wiki/{q}",
             "r": 0, "sl": sl}
        if f:
            d["f"] = f
        out.append(d)
    return out


def birlestir(osm: list[dict], wd: list[dict]) -> list[dict]:
    """OSM ve Wikidata adaylarını birleştirir: aynı Wikidata kaydı ya da 200 m içinde aynı ad bir kez girer.
    OSM kaydı önceliklidir (açılış saatleri, resmî site); Wikidata'dan yalnızca eksik fotoğraf ve ünlülük alınır."""
    qs = {s.get("q"): s for s in osm if s.get("q")}
    sonuc = list(osm)
    for d in wd:
        o = qs.get(d["q"])
        if o is None:
            o = next((s for s in osm if abs(s["la"] - d["la"]) < 0.002 and abs(s["lo"] - d["lo"]) < 0.0025
                      and (s.get("en") or "").lower() == d["en"].lower()), None)
        if o is not None:
            if d.get("f") and not o.get("f"):
                o["f"] = d["f"]
            o["w"] = max(o["w"], d["w"])
            continue
        sonuc.append(d)
    return sonuc


def isle(j: dict, lat: float, lon: float, c: httpx.Client | None = None, wd: list[dict] | None = None) -> dict:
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
    if wd:
        st = birlestir(st, wd)
        st.sort(key=lambda s: -s["w"])
    gor2 = set()
    son = []
    for s in st:
        s.pop("q", None)
        s.pop("zy", None)
        s.pop("sl", None)
        if s["n"] in gor2:
            continue  # Türkçe adı aynı çıkan iki kayıt (ör. aynı yerin iki parçası)
        gor2.add(s["n"])
        if s.get("yn") == s["n"]:
            s.pop("yn")
        son.append(s)
    st = son
    ap.sort()
    return {"iata": ap[0][2] if ap else "", "s": st[:50]}


def eskiyle(eski: dict, yeni: dict) -> dict:
    """OSM ya da Wikidata okunamadığında yeni veri eksik kalır; o zaman eski durakları ve havalimanını koru,
    yeni gelen yerleri (aynı adla 250 m içinde olanlar hariç) üstüne ekle."""
    es = [dict(x) for x in eski.get("s", [])]
    if not es:
        return yeni
    ad = lambda x: (x.get("en") or x.get("n") or "").strip().lower()
    for d in yeni.get("s", []):
        o = next((x for x in es if x.get("la") is not None and d.get("la") is not None
                  and abs(x["la"] - d["la"]) < 0.0025 and abs(x["lo"] - d["lo"]) < 0.003
                  and (ad(x) == ad(d) or x.get("n") == d.get("n"))), None)
        if o is not None:
            if d.get("f") and not o.get("f"):
                o["f"] = d["f"]
            o["w"] = max(o.get("w") or 0, d.get("w") or 0)
            continue
        es.append(d)
    es.sort(key=lambda x: -(x.get("w") or 0))
    return {**yeni, "s": es[:50], "iata": yeni.get("iata") or eski.get("iata", "")}


def sehir(c: httpx.Client, lat: float, lon: float, nufus: int) -> tuple[dict, bool]:
    """Bir şehrin duraklarını iki kaynaktan hazırlar. İkinci değer: OSM okunabildi mi."""
    j = cek(c, sorgu(lat, lon, nufus))
    ham = wd_cek(c, wd_sorgu(lat, lon, nufus))
    wd = wd_isle(ham or [])
    return isle(j, lat, lon, c, wd), not j.get("hata") and ham is not None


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
            out, yarim = {}, []
            for ad, en, lat, lon, nufus in liste[:SEHIR_SAYISI]:
                v, tam = sehir(c, lat, lon, nufus)
                if not tam:
                    yarim.append((ad, lat, lon, nufus))
                if not tam and ad in eski:
                    v = eskiyle(eski[ad], v)  # OSM okunamadıysa eski durakları ve havalimanını koru, Wikidata'yı ekle
                elif len(v["s"]) < 3 and ad in eski:
                    v = eski[ad]
                elif ad in eski and len(v["s"]) < 0.7 * len(eski[ad].get("s", [])):
                    v = eskiyle(eski[ad], v)  # kaynaklardan biri yarım döndüyse (yer sayısı %30'dan fazla düştü) eski yerleri koru
                if ad in eski and not v.get("iata") and eski[ad].get("iata"):
                    v = {**v, "iata": eski[ad]["iata"]}  # havalimanı sorgusu boş döndüyse eski kodu koru
                out[ad] = v
                print(f"{iso} {ad}: {len(v['s'])} durak, havalimanı {v['iata'] or '-'}{'' if tam else ' (OSM okunamadı)'}", flush=True)
                # Her şehirden sonra kaydet: iş zaman aşımına uğrasa bile o ana kadar çekilenler kalır.
                dosya.write_text(json.dumps({**eski, **out}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
                time.sleep(2)
            # OSM okunamayan şehirleri sonda bir kez daha dene (sunucular çoğu zaman bir süre sonra düzelir).
            for ad, lat, lon, nufus in yarim:
                if time.time() > BITIS:
                    break
                time.sleep(30)
                v, tam = sehir(c, lat, lon, nufus)
                if tam and len(v["s"]) >= len(out[ad]["s"]) * 0.6:
                    out[ad] = v
                    print(f"{iso} {ad}: ikinci denemede {len(v['s'])} durak", flush=True)
            dosya.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


if __name__ == "__main__":
    main()
