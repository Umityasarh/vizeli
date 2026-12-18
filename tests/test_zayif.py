from scripts.duraklar import zayif


def test_plaket_ve_isaret_hic_girmez():
    assert zayif({"historic": "memorial", "memorial": "plaque"}) == 99
    assert zayif({"historic": "memorial", "memorial": "stolperstein"}) == 99
    assert zayif({"historic": "wayside_cross"}) == 99


def test_mezar_otel_bakanlik_istasyon_yalniz_unluyse():
    assert zayif({"historic": "tomb"}) == 30
    assert zayif({"historic": "tomb", "tomb": "pyramid"}) == 0
    assert zayif({"tourism": "hotel"}) == 30
    assert zayif({"office": "government"}) == 30
    assert zayif({"amenity": "university"}) == 25
    assert zayif({"amenity": "university", "tourism": "museum"}) == 0
    assert zayif({"railway": "station"}) == 20


def test_normal_yerler_etkilenmez():
    assert zayif({"tourism": "museum"}) == 0
    assert zayif({"historic": "castle"}) == 0
    assert zayif({"amenity": "place_of_worship"}) == 0
