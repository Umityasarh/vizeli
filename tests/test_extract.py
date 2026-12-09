from datetime import date

from core.extract import extract_events

D = date(2026, 12, 9)


def test_single_open():
    ev = extract_events("🇮🇹 iDATA İtalya Aralık turistik randevuları Ankara ve Gaziantep'te açık", D)
    assert ev == [{"country": "italya", "cities": ["Ankara", "Gaziantep"], "visa_type": "Turistik",
                   "dates": ["2026-12"], "kind": "open"}]


def test_waitlist():
    ev = extract_events("🇨🇿 Çekya bekleme listesi açıldı\n📍 İstanbul Altunizade\n📍 İstanbul Beyoğlu\n📍 İzmir", D)
    assert len(ev) == 1 and ev[0]["kind"] == "waitlist" and set(ev[0]["cities"]) == {"İstanbul", "İzmir"}


def test_contact_footer_kept():
    ev = extract_events("🇳🇴 Norveç İstanbul randevu açıldı 22-23 Ocak\nDestek için @ornekdestek", D)
    assert ev[0]["country"] == "norvec" and ev[0]["dates"] == ["2027-01-22", "2027-01-23"]


def test_ad_dropped():
    assert extract_events("Randevu hizmetlerimizde %20 indirim! Çekya Almanya için bize ulaşın @ornekdestek", D) == []


def test_multi_country_recap_split():
    msg = ("📍 İstanbul son görülen randevular (şu an müsait olmayabilir)\n"
           "🇩🇪 Almanya: 15 Ocak\n"
           "🇫🇷 Fransa: 20 Ocak\n"
           "📍 Ankara\n"
           "🇮🇹 İtalya: 18 Aralık\n")
    ev = {e["country"]: e for e in extract_events(msg, D)}
    assert ev["almanya"]["dates"] == ["2027-01-15"] and ev["almanya"]["cities"] == ["İstanbul"]
    assert ev["fransa"]["dates"] == ["2027-01-20"]
    assert ev["italya"]["dates"] == ["2026-12-18"] and ev["italya"]["cities"] == ["Ankara"]
    assert all(e["kind"] == "recap" for e in ev.values())


def test_closed():
    assert extract_events("Çekya randevuları doldu", D) == []
