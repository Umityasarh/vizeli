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
