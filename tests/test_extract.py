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


def test_tracking_report_seen_times():
    msg = ("TÜRKİYE SCHENGEN RANDEVU TAKİP RAPORU\nİstanbul, Ankara\n"
           "Son tespit zamanlarıdır, şu an müsait olmayabilir.\n"
           "İSTANBUL\n"
           "• 🇩🇪 Almanya — TR · 05.12, 14:32\n"
           "• 🇨🇿 Çekya — TR · 28.11, 09:10\n"
           "ANKARA\n"
           "• 🇮🇹 İtalya — TR · 06.12, 10:05\n")
    ev = extract_events(msg, date(2026, 12, 6))
    got = {(e["country"], tuple(e["cities"]), e["detected_at"], e["kind"]) for e in ev}
    assert got == {("almanya", ("İstanbul",), "2026-12-05T14:32", "seen"),
                   ("cekya", ("İstanbul",), "2026-11-28T09:10", "seen"),
                   ("italya", ("Ankara",), "2026-12-06T10:05", "seen")}


def test_seen_year_rollback():
    ev = extract_events("Takip raporu\n• 🇫🇷 Fransa İstanbul — 30.12, 10:00\n• 🇩🇪 Almanya — 02.01, 09:00", date(2027, 1, 3))
    assert {e["detected_at"] for e in ev} == {"2026-12-30T10:00", "2027-01-02T09:00"}


def test_closed():
    assert extract_events("Çekya randevuları doldu", D) == []


def test_haber_acilis_sayilmaz():
    # Kanal imzasındaki tarih ve "randevu" kelimesi tek başına açılış sayılmaz
    t = ("🇵🇱 POLONYA VİZE RANDEVULARINDA YENİ DÖNEM!\n"
         "İspanya’nın ardından Polonya da vize randevusu alma aşamasında yüz tanıma sistemine geçti.\n"
         "Schengen Radar | 21.12.2026")
    assert extract_events(t, date(2026, 12, 21)) == []


def test_bekleme_listeleri_cogul():
    t = "🚨 ÇEKYA VİZE RANDEVU DUYURUSU 🇨🇿\nBekleme listeleri aşağıdaki başvuru merkezlerinde AÇILDI!\n📍 İzmir"
    ev = extract_events(t, date(2026, 12, 7))
    assert [e["kind"] for e in ev] == ["waitlist"]
