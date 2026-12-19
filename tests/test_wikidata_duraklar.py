from scripts.duraklar import birlestir, wd_isle


def satir(q, sl, en, tur, miras=0, la=38.7, lo=-9.2, trw="", img=""):
    b = {"item": {"value": f"http://www.wikidata.org/entity/{q}"}, "sl": {"value": str(sl)},
         "ll": {"value": f"Point({lo} {la})"}, "en": {"value": en}, "tur": {"value": tur}, "miras": {"value": str(miras)}}
    if trw:
        b["trw"] = {"value": trw}
    if img:
        b["img"] = {"value": img}
    return b


def adlar(rows):
    return [d["en"] for d in wd_isle(rows)]


def test_unlu_yerler_alinir_ulke_sehir_istasyon_alinmaz():
    rows = [
        satir("Q45", 372, "Portugal", "Q3624078,Q6256"),
        satir("Q597", 267, "Lisbon", "Q129676344,Q108178728,Q15647906"),
        satir("Q215003", 57, "Belém Tower", "Q1785071,Q811165,Q570116,Q210272,Q81917", trw="Belém Kulesi (Lizbon)"),
        satir("Q272781", 53, "Jerónimos Monastery", "Q210272,Q44613"),
        satir("Q403671", 51, "Humberto Delgado Airport", "Q94993988,Q1248784,Q644371,Q210272"),
        satir("Q801115", 24, "Gare do Oriente", "Q210272,Q55488"),
        satir("Q985517", 34, "Alfama", "Q16837104,Q210272"),
        satir("Q25408640", 71, "Eurovision Song Contest 2018", "Q110288240"),
        satir("Q126681", 66, "Sacavém", "Q56046844"),
        satir("Q652806", 17, "Lisbon Oceanarium", "Q2281788,Q210272"),
        satir("Q1122926", 43, "University of Lisbon", "Q62078547,Q45400320"),
    ]
    assert adlar(rows) == ["Belém Tower", "Jerónimos Monastery", "Alfama", "Lisbon Oceanarium"]
    d = wd_isle(rows)[0]
    assert d["n"] == "Belém Kulesi" and d["m"] == 1 and d["k"] == ["tarih", "manzara"]
    assert d["la"] == 38.7 and d["lo"] == -9.2


def test_gokdelen_yalniz_simge_ise_otel_cok_unluyse():
    rows = [
        satir("Q12495", 142, "Burj Khalifa", "Q2319498,Q11303"),
        satir("Q1264855", 21, "The Index", "Q18142,Q11303"),
        satir("Q1030463", 83, "Mode Gakuen Cocoon Tower", "Q122228860,Q11303"),
        satir("Q62939", 78, "Jumeirah Burj Al Arab", "Q27686,Q18142"),
        satir("Q1244144", 26, "JW Marriott Marquis Dubai", "Q118896406,Q27686"),
        satir("Q1133309", 39, "Dubai Mall", "Q11315"),
        satir("Q57965", 71, "Tokyo Skytree", "Q11166728,Q1798641,Q1440300,Q1068623"),
    ]
    assert adlar(rows) == ["Burj Khalifa", "Jumeirah Burj Al Arab", "Dubai Mall", "Tokyo Skytree"]


def test_semt_idari_birim_olsa_da_cok_unluyse_kalir():
    rows = [
        satir("Q746573", 41, "Harajuku", "Q5327369,Q486972,Q123705"),
        satir("Q746052", 45, "Ginza", "Q5327369,Q56061"),
        satir("Q193638", 77, "Shibuya", "Q5327704"),
        satir("Q242803", 51, "Yasukuni Shrine", "Q1534477,Q845945,Q575759,Q175288"),
        satir("Q7842", 85, "University of Tokyo", "Q265662"),
    ]
    assert adlar(rows) == ["Harajuku", "Ginza", "Yasukuni Shrine"]


def test_fotograf_dosya_adi():
    d = wd_isle([satir("Q1", 30, "X Museum", "Q33506", img="http://commons.wikimedia.org/wiki/Special:FilePath/Torre%20de%20Bel%C3%A9m.jpg")])[0]
    assert d["f"] == "Torre de Belém.jpg" and d["k"] == ["muze"]


def test_birlestir_ayni_kayit_bir_kez():
    osm = [{"q": "Q215003", "n": "Belém Kulesi", "en": "Belém Tower", "la": 38.6916, "lo": -9.216, "w": 3, "k": ["tarih"]}]
    wd = wd_isle([satir("Q215003", 57, "Belém Tower", "Q1785071", la=38.6916, lo=-9.216, img="http://commons.wikimedia.org/wiki/Special:FilePath/a.jpg"),
                  satir("Q272781", 53, "Jerónimos Monastery", "Q44613")])
    out = birlestir(osm, wd)
    assert [s["en"] for s in out] == ["Belém Tower", "Jerónimos Monastery"]
    assert out[0]["f"] == "a.jpg" and out[0]["w"] > 3


def test_osm_okunamazsa_eski_duraklar_korunur():
    from scripts.duraklar import eskiyle
    eski = {"iata": "ZAZ", "s": [{"n": "Aljafería", "en": "Aljafería", "la": 41.656, "lo": -0.897, "w": 5, "k": ["tarih"]},
                                  {"n": "Pilar", "en": "Basilica del Pilar", "la": 41.657, "lo": -0.878, "w": 6, "k": ["tarih"]}]}
    yeni = {"iata": "", "s": [{"n": "Pilar Bazilikası", "en": "Basilica del Pilar", "la": 41.6571, "lo": -0.8781, "w": 9, "f": "P.jpg", "k": ["tarih"]},
                              {"n": "Goya Müzesi", "en": "Goya Museum", "la": 41.653, "lo": -0.880, "w": 4, "k": ["muze"]}]}
    v = eskiyle(eski, yeni)
    assert v["iata"] == "ZAZ"
    adlar = [x["n"] for x in v["s"]]
    assert "Aljafería" in adlar and "Goya Müzesi" in adlar and len(adlar) == 3
    pilar = next(x for x in v["s"] if x["n"] == "Pilar")
    assert pilar["f"] == "P.jpg" and pilar["w"] == 9


def test_wikidata_okunamazsa_bos_degil_none_doner(monkeypatch):
    """Wikidata dört denemede de okunamazsa None döner; böylece şehir 'yarım' sayılır ve eski duraklar korunur."""
    import httpx
    from scripts import duraklar

    class C:
        def get(self, *a, **k):
            raise httpx.ConnectError("yok")

    monkeypatch.setattr(duraklar.time, "sleep", lambda *_: None)
    assert duraklar.wd_cek(C(), "q") is None
