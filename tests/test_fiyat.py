from datetime import date

from scripts import fiyat

XML = """<?xml version="1.0" encoding="UTF-8"?>
<Tarih_Date Tarih="11.12.2026" Date="12/11/2026" Bulten_No="2026/235">
<Currency CrossOrder="0" Kod="USD" CurrencyCode="USD"><Unit>1</Unit><ForexBuying>42.1</ForexBuying><ForexSelling>42.2</ForexSelling><BanknoteBuying>42.0</BanknoteBuying><BanknoteSelling>42.3</BanknoteSelling></Currency>
<Currency CrossOrder="9" Kod="EUR" CurrencyCode="EUR"><Unit>1</Unit><ForexBuying>49.5</ForexBuying><ForexSelling>49.6</ForexSelling><BanknoteBuying>49.4</BanknoteBuying><BanknoteSelling></BanknoteSelling></Currency>
<Currency CrossOrder="5" Kod="JPY" CurrencyCode="JPY"><Unit>100</Unit><ForexBuying>27</ForexBuying><ForexSelling>28</ForexSelling></Currency>
</Tarih_Date>"""


def test_parse_tcmb():
    k = fiyat.parse_tcmb(XML)
    assert k["tarih"] == "2026-12-11"
    assert k["kurlar"]["EUR"]["doviz_satis"] == 49.6
    assert k["kurlar"]["EUR"]["efektif_satis"] is None  # okunamayan alan uydurulmaz
    assert "JPY" not in k["kurlar"]


def test_ozetle_aritmetik_ortalama():
    b = [{"departure_at": "2027-01-04T10:00:00+03:00", "price": 5000},
         {"departure_at": "2027-01-04T18:00:00+03:00", "price": 4000},
         {"departure_at": "2027-01-11T10:00:00+03:00", "price": 6000},
         {"departure_at": "2027-01-06T10:00:00+03:00", "price": 3000}]
    o = fiyat.ozetle(b)
    assert o["gun_sayisi"] == 3 and o["veri_az"] is True
    assert o["ortalama"] == round((4000 + 6000 + 3000) / 3)
    pzt = [h for h in o["hafta_gunu"] if h["gun"] == "Pazartesi"][0]
    assert pzt == {"gun": "Pazartesi", "ortalama": 5000, "n": 2}
    assert o["en_ucuz_gunler"][0] == {"tarih": "2027-01-06", "fiyat": 3000}
    assert o["gunler"]["2027-01-06"] == 3000
    assert o["en_pahali_gunler"][0]["fiyat"] == max(o["gunler"].values())


def test_aylar_yil_gecisi():
    assert fiyat.aylar(date(2026, 12, 11), 3) == ["2026-12", "2027-01", "2027-02"]
    assert len(fiyat.aylar(date(2026, 12, 11))) == 12 and fiyat.aylar(date(2026, 12, 11))[-1] == "2027-11"


def test_varis_listesi():
    assert all(len(v) >= 1 for v in fiyat.VARIS.values())
    kodlar = [k for v in fiyat.VARIS.values() for _, k in v]
    assert len(kodlar) == len(set(kodlar))
    assert fiyat.VARIS["İtalya"][0] == ("Roma", "ROM")


class _Yanit:
    def __init__(self, data, status=200):
        self.status_code, self._d = status, data

    def json(self):
        return {"data": self._d}


class _Sahte:
    """İstanbul dışı kalkış: varış verilmeden gelen biletler; listede olmayan varış (Delhi) süzülmeli."""
    def __init__(self):
        self.istekler = []

    def get(self, url, params):
        self.istekler.append(params)
        if "destination" in params:  # varışlı ayrıntı sorgusu: daha çok gün
            return _Yanit([{"destination": "ROM", "departure_at": f"2027-01-{g:02d}T08:00:00+03:00", "price": 6000 + g}
                           for g in (10, 12, 14)])
        if params["departure_at"] != "2027-01" or params["page"] != 1:
            return _Yanit([])
        return _Yanit([{"destination": "ROM", "departure_at": "2027-01-10T08:00:00+03:00", "price": 7000},
                       {"destination": "ROM", "departure_at": "2027-01-12T08:00:00+03:00", "price": 6500},
                       {"destination": "DEL", "departure_at": "2027-01-10T08:00:00+03:00", "price": 4000}])


def test_kalkis_guncelle(tmp_path, monkeypatch):
    monkeypatch.setattr(fiyat, "DATA", tmp_path)
    monkeypatch.setattr(fiyat, "KALKIS", {"ESB": "ANK"})
    monkeypatch.setattr(fiyat.time, "sleep", lambda s: None)
    c = _Sahte()
    fiyat.kalkis_guncelle(c, "x", date(2027, 1, 1))
    import json
    d = json.loads((tmp_path / "bilet-ESB.json").read_text(encoding="utf-8"))
    assert d["kalkis"] == "ESB" and all(p["origin"] == "ANK" for p in c.istekler)
    roma = [s for s in d["ulkeler"]["İtalya"]["sehirler"] if s["kod"] == "ROM"][0]
    assert roma["aylar"]["2027-01"]["en_ucuz"] == 6010 and roma["aylar"]["2027-01"]["gun_sayisi"] == 3
    assert d["ulkeler"]["Almanya"]["sehirler"][0]["aylar"] == {}  # veri yoksa boş, uydurma yok
    assert len(c.istekler) == 13  # ay başına bir varışsız + yalnız dolu şehir-ay için bir varışlı istek
    assert [p["destination"] for p in c.istekler if "destination" in p] == ["ROM"]  # Schengen dışı DXB sorulmaz


def test_donus_ozeti():
    b = [{"departure_at": "2027-01-10T08:00:00+03:00", "return_at": "2027-01-15T10:00:00+01:00", "price": 7000},
         {"departure_at": "2027-01-10T18:00:00+03:00", "return_at": "2027-01-15T20:00:00+01:00", "price": 6500},
         {"departure_at": "2027-01-10T08:00:00+03:00", "return_at": "2027-01-17T10:00:00+01:00", "price": 8000},
         {"departure_at": "2027-01-11T08:00:00+03:00", "price": 5000},  # dönüşsüz satır sayılmaz
         {"departure_at": "2027-01-12T08:00:00+03:00", "return_at": "2027-01-11T08:00:00+03:00", "price": 100}]  # ters tarih
    d = fiyat.donus_ozeti(b)
    assert d == {"2027-01-10": {"2027-01-15": 6500, "2027-01-17": 8000}}


def test_donus_kaydet_ve_temizle(tmp_path, monkeypatch):
    import json
    monkeypatch.setattr(fiyat, "DATA", tmp_path)
    fiyat.donus_kaydet("IST", "PAR", {"2027-01-10": {"2027-01-15": 6500}}, "x")
    fiyat.donus_kaydet("ESB", "PAR", {"2027-01-10": {"2027-01-15": 9000}}, "x")
    f = tmp_path / "donus" / "IST-PAR.json"
    assert json.loads(f.read_text(encoding="utf-8"))["gunler"]["2027-01-10"]["2027-01-15"] == 6500
    fiyat.donus_temizle("IST")
    assert not f.exists() and (tmp_path / "donus" / "ESB-PAR.json").exists()


def test_tekyon_guncelle(tmp_path, monkeypatch):
    import json
    monkeypatch.setattr(fiyat, "DATA", tmp_path)
    monkeypatch.setattr(fiyat, "TEKYON_BEKLE", 0)
    fiyat.donus_kaydet("ESB", "ROM", {"2027-01-16": {"2027-01-22": 8883}}, "x")
    sorulan = []

    class R:
        status_code = 200
        def __init__(self, d): self.d = d
        def json(self): return {"data": self.d}

    class C:
        def get(self, url, params):
            sorulan.append((params["origin"], params["destination"], params["departure_at"]))
            if params["origin"] == "ANK":
                return R({"2027-01-16": {"price": 5000.4}})
            return R({"2027-01-25": {"price": 3000}, "2027-02-02": {"price": 2500}} if params["departure_at"] == "2027-01" else {"2027-02-02": {"price": 2400}})

    assert fiyat.tekyon_guncelle(C(), "t") == 1
    assert sorted(sorulan) == [("ANK", "ROM", "2027-01"), ("ROM", "ANK", "2027-01"), ("ROM", "ANK", "2027-02")]
    x = json.loads((tmp_path / "tekyon" / "ESB-ROM.json").read_text(encoding="utf-8"))
    assert x["git"] == {"2027-01-16": 5000} and x["don"]["2027-01-25"] == 3000 and x["don"]["2027-02-02"] == 2400
    assert fiyat.ay_sonraki("2027-12") == "2028-01"
