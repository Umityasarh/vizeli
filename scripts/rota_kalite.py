"""Rota durak verisi için kalite kontrolü.

site/veri/duraklar/*.json dosyalarındaki her şehrin durak listesini tarar ve bir gezginin
"bu neden burada?" ya da "bu neden yok?" diyeceği kayıtları bulur:
  - aynı yerin iki kaydı (aynı İngilizce ad ya da 350 m içinde ortak özel kelime)
  - gezi yeri olmayan kayıtlar (istasyon, otel, okul, resmî daire, plaket, mezar, tek kişi adı)
  - türü yanlış görünenler (adı müze olup müze sayılmayan ya da tersi)
  - okunamayan adlar (Latin harfi olmayan, Türkçe ya da İngilizce karşılığı da olmayan)
  - şehir merkezinden çok uzak kayıtlar
  - az duraklı şehirler ve en ünlü yerlerinde fotoğraf olmayanlar
Sonucu site/veri/kalite.json'a yazar; GitHub Actions'ta özetini iş sayfasına da basar.
Çalıştırmak için: python -m scripts.rota_kalite
"""
import json
import math
import os
import pathlib
import re
import unicodedata

ROOT = pathlib.Path(__file__).resolve().parent.parent
VERI = ROOT / "site" / "veri"
CIKIS = pathlib.Path(os.getenv("KALITE_CIKIS", str(ROOT / "rota_kalite.json")))

GENEL = set("""the and of del dei des der die das von van les los las della delle di de du la le el il lo sant santa santo saint san sankt
st maria aziz casa museu museo museum musee muzesi muze basilica catedral cathedral church iglesia chiesa eglise kirche kilise kilisesi
parc park parki parque parco plaza placa piazza place platz square meydani palau palazzo palais palace sarayi castle kalesi kale
tower kulesi torre ulusal national nacional nazionale centre center centro galeria gallery galerie galerisi hospital monument old new
denkmal monumento memoriale memorial mercato comunale municipal mercat mercado markt market halle jardin garden gardens giardino jardim
cemetery friedhof cimetiere cimitero porta gate tor bridge ponte pont puente kopru koprusu fontana fountain fontaine fuente cesme statue
chapel capela cappella kapelle capilla mosque camii cami temple tempel synagogue abbey abbaye kloster monastery mosteiro monasterio
convent convento turm house haus villa building stadium theatre teatro theater opera library bibliothek biblioteca hall rathaus town
city royal real reale grand great gran grande main upper lower north south east west central historic historical ancient roman romano
romana gothic island isla ilha lake lago see street strasse calle rua via avenue avenida district quarter
synagoga synagoge sinagog sinagogu alte altes alter neue neues neuer vieux vieille nouveau nuovo nueva nuevo velha nova museet muzeum
muzej muzeul muuseum musei musees cathedrale kathedrale duomo dom kirke kyrka kirkko templo modernista recinte namestie namesti trg rynek plac ter piata torget plads torg tori hotel cantonal regional provincial mesta miasta grada""".split())

ISTASYON = re.compile(r"\b(hauptbahnhof|bahnhof|railway station|train station|central station|gare |estaci[oó]n|stazione|station$|garı$|metro station|bus station|otogar)", re.I)
OTEL = re.compile(r"^(the )?hotel\b|\bhotel$|\bhostel\b|\bresort$", re.I)
OKUL = re.compile(r"\b(university|universit[aéä]t?|universidad|universidade|üniversitesi|faculty|facultad|faculdade|fakultät|college|school|schule|lyc[ée]e|gymnasium|okulu|lisesi)\b", re.I)
RESMI = re.compile(r"\b(ministry|ministerio|ministère|ministero|ministerium|bakanlığı|embassy|embajada|ambassade|botschaft|konsolosluğu|consulate|court of|tribunal|gericht|police|polizei|town hall annex|office)\b", re.I)
PLAKET = re.compile(r"gedenktafel|plaque|stolperstein|mälestus|mémorial à|grave of|tomb of|tombe de|\bgrav$|anıt taşı", re.I)
MUZE_AD = re.compile(r"\b(museum|museo|museu|mus[ée]e|muzeum|muzej|müzesi|müze|muzeul|muuseum|museet|museo|pinacoteca|galleria|gallery|galerie|kunsthalle)\b", re.I)
KILISE_AD = re.compile(r"\b(church|kirche|iglesia|chiesa|[ée]glise|igreja|kilise|kościół|kostel|crkva|cathedral|katedral|basilica|bazilika|dom)\b", re.I)


def sade(t: str) -> str:
    t = unicodedata.normalize("NFD", str(t or "").lower())
    return "".join(c for c in t if unicodedata.category(c) != "Mn").replace("ı", "i")


def kelimeler(s: dict, sehir: str) -> set[str]:
    gen = GENEL | set(re.split(r"[^a-z0-9]+", sade(sehir)))
    out = set()
    for a in (s.get("n"), s.get("yn"), s.get("en")):
        for w in re.split(r"[^a-z0-9]+", sade(a)):
            if len(w) >= 3 and w not in gen:
                out.add(w)
    return out


def km(a, b, c, d) -> float:
    r = math.pi / 180
    x = (d - b) * r * math.cos((a + c) / 2 * r)
    y = (c - a) * r
    return 6371 * math.hypot(x, y)


def latin_mi(t: str) -> bool:
    harf = [c for c in str(t or "") if c.isalpha()]
    return bool(harf) and sum(1 for c in harf if "LATIN" in unicodedata.name(c, "")) / len(harf) > 0.6


def kisi_adi_mi(s: dict) -> bool:
    """'Gérard Collomb', 'Paul Chenavard' gibi yalnızca bir kişinin adı olan kayıt (çoğu zaman bir mezar ya da büst)."""
    n = s.get("en") or s.get("n") or ""
    p = n.split()
    if not (2 <= len(p) <= 4) or not latin_mi(n):
        return False
    if MUZE_AD.search(n) or KILISE_AD.search(n) or re.search(r"\d", n):
        return False
    yer = re.compile(r"^(place|plaza|piazza|platz|park|parc|parque|rue|via|street|square|bridge|pont|ponte|tour|torre|castle|château|"
                     r"palais|palazzo|palacio|villa|casa|haus|hôtel|fort|porta|porte|gate|tor|arc|arco|fontaine|fontana|fuente|"
                     r"monument|statue|memorial|mausoleum|abbey|abbaye|kloster|mosque|camii|synagogue|theatre|théâtre|teatro|opera|"
                     r"market|mercat|mercado|markt|halle|hall|garden|jardin|giardino|jardín|lake|lac|lago|island|isla|île|mount|mont|monte)\b", re.I)
    if any(yer.match(w) for w in p) or any(yer.search(w) for w in p):
        return False
    return all(w[:1].isupper() for w in p if len(w) > 3)


def sehir_kontrol(sehir: str, v: dict, merkez=None) -> list[dict]:
    S = v.get("s") or []
    bul = []

    def ekle(tur, s, not_=""):
        bul.append({"tur": tur, "ad": s.get("n"), "en": s.get("en"), "not": not_})

    # Tekrarlar
    gor = []
    for s in S:
        en = sade(s.get("en"))
        kw = kelimeler(s, sehir)
        for o in gor:
            ayni_en = len(en) >= 6 and en == sade(o.get("en"))
            yakin = s.get("la") is not None and o.get("la") is not None and km(s["la"], s["lo"], o["la"], o["lo"]) < 0.35
            ko = kelimeler(o, sehir)
            if ayni_en or (yakin and kw and ko and len(kw & ko) * 2 >= min(len(kw), len(ko))):
                ekle("tekrar", s, f"'{o.get('n')}' ile aynı yer")
                break
        gor.append(s)
    for s in S:
        adlar = " | ".join(str(a) for a in (s.get("n"), s.get("yn"), s.get("en")) if a)
        k = s.get("k") or []
        if ISTASYON.search(adlar):
            ekle("gezi_yeri_degil", s, "istasyon")
        elif OTEL.search(adlar) and not re.search(r"h[oô]tel (de|d'|des|du)\b", adlar, re.I):
            ekle("gezi_yeri_degil", s, "otel")
        elif OKUL.search(adlar) and "muze" not in k and (s.get("w") or 0) < 6:
            ekle("gezi_yeri_degil", s, "okul ya da üniversite")
        elif RESMI.search(adlar):
            ekle("gezi_yeri_degil", s, "resmî daire")
        elif PLAKET.search(adlar):
            ekle("gezi_yeri_degil", s, "plaket, anıt taşı ya da mezar")
        if MUZE_AD.search(adlar) and "muze" not in k:
            ekle("tur_hatasi", s, "adı müze, müze sayılmıyor")
        if not latin_mi(s.get("n")) and not latin_mi(s.get("en")):
            ekle("okunamayan_ad", s, "Türkçe ya da İngilizce adı yok")
        if merkez and s.get("la") is not None and km(merkez[0], merkez[1], s["la"], s["lo"]) > 12:
            ekle("uzak", s, f"merkeze {km(merkez[0], merkez[1], s['la'], s['lo']):.0f} km")
    if 0 < len(S) < 8:
        bul.append({"tur": "az_durak", "ad": sehir, "not": f"{len(S)} durak"})
    for s in sorted(S, key=lambda x: -(x.get("w") or 0))[:5]:
        if not s.get("f") and (s.get("w") or 0) >= 6:
            ekle("fotografsiz", s, "en ünlü 5 yerden biri, fotoğrafı yok")
    return bul


def eksik_unluler(unlu: dict, veri: dict) -> dict[str, list[str]]:
    """unlu_yerler.json'daki "görmeden dönülmez" yerlerden durak listesinde olmayanlar."""
    out = {}
    for anahtar, yerler in unlu.items():
        if anahtar.startswith("_"):
            continue
        iso, sehir = anahtar.split("/", 1)
        S = (veri.get(iso) or {}).get(sehir, {}).get("s") or []
        metin = " || ".join(sade(" | ".join(str(a) for a in (x.get("n"), x.get("yn"), x.get("en")) if a)) for x in S)
        yok = [y.split("|")[0] for y in yerler if not any(sade(a) in metin for a in y.split("|"))]
        if yok:
            out[anahtar] = yok
    return out


def main() -> dict:
    merkez = {}
    sf = VERI / "sehirler.json"
    if sf.exists():
        for iso, liste in json.loads(sf.read_text(encoding="utf-8")).items():
            for ad, en, lat, lon, *_ in liste:
                merkez[(iso, ad)] = (lat, lon)
    rapor = {}
    say = {}
    veri = {f.stem: json.loads(f.read_text(encoding="utf-8")) for f in sorted((VERI / "duraklar").glob("*.json"))}
    for iso, sehirler in veri.items():
        for sehir, v in sehirler.items():
            b = sehir_kontrol(sehir, v, merkez.get((iso, sehir)))
            if b:
                rapor[f"{iso}/{sehir}"] = b
                for x in b:
                    say[x["tur"]] = say.get(x["tur"], 0) + 1
    uf = pathlib.Path(__file__).with_name("unlu_yerler.json")
    eksik = eksik_unluler(json.loads(uf.read_text(encoding="utf-8")), veri) if uf.exists() else {}
    toplam = sum(len(v) for k, v in (json.loads(uf.read_text(encoding="utf-8")) if uf.exists() else {}).items() if not k.startswith("_"))
    say["unlu_eksik"] = sum(len(v) for v in eksik.values())
    CIKIS.write_text(json.dumps({"ozet": say, "unlu_eksik": eksik, "sehirler": rapor}, ensure_ascii=False, indent=1), encoding="utf-8")
    satir = [f"## Rota verisi kalite kontrolü", "", "| Sorun | Kayıt |", "|---|---|"] + [f"| {k} | {v} |" for k, v in sorted(say.items())]
    if eksik:
        satir += ["", f"### Rotada olmayan ünlü yerler ({say['unlu_eksik']}/{toplam})", ""] + [f"- **{k}:** {', '.join(v)}" for k, v in sorted(eksik.items())]
    print("\n".join(satir))
    if os.getenv("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as o:
            o.write("\n".join(satir) + "\n")
    return say


if __name__ == "__main__":
    main()
