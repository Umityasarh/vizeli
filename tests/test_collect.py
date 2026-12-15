from datetime import date

from scripts import collect

HTML = """
<div class="tgme_widget_message_wrap"><div class="tgme_widget_message js-widget_message" data-post="schengenradar/359">
<div class="tgme_widget_message_text js-message_text" dir="auto">🇩🇪 Almanya İstanbul randevu açıldı<br/>15-16 Ocak<br/>Destek: @ornekdestek</div>
<div class="tgme_widget_message_footer"><a class="tgme_widget_message_date" href="https://t.me/schengenradar/359"><time datetime="2026-12-08T09:15:00+00:00" class="time">09:15</time></a></div>
</div></div>
<div class="tgme_widget_message_wrap"><div class="tgme_widget_message js-widget_message" data-post="schengenradar/360">
<div class="tgme_widget_message_text js-message_text" dir="auto">🇨🇿 Çekya bekleme listesi açıldı<br/>📍 İstanbul Altunizade<br/>📍 İzmir</div>
<div class="tgme_widget_message_footer"><a class="tgme_widget_message_date" href="https://t.me/schengenradar/360"><time datetime="2026-12-09T05:04:00+00:00" class="time">08:04</time></a></div>
</div></div>
<div class="tgme_widget_message_wrap"><div class="tgme_widget_message js-widget_message" data-post="schengenradar/358">
<a class="tgme_widget_message_date" href="https://t.me/schengenradar/358"><time datetime="2026-12-07T13:04:00+00:00">16:04</time></a>
</div></div>
"""


def test_parse_page():
    msgs = collect.parse_page(HTML)
    assert [m["id"] for m in msgs] == [358, 359, 360]
    assert "15-16 Ocak" in msgs[1]["text"] and "\n" in msgs[1]["text"]


def test_to_events_and_summary():
    ev = collect.to_events("schengenradar", collect.parse_page(HTML))
    by = {e["country"]: e for e in ev}
    assert by["almanya"]["dates"] == ["2027-01-15", "2027-01-16"]
    assert "link" not in by["almanya"]
    assert by["cekya"]["kind"] == "waitlist"
    assert "text" not in by["cekya"]  # ham metin saklanmaz
    s = collect.summarize(ev, today=date(2026, 12, 9))
    assert s["countries"][0]["slug"] == "cekya"


def test_gaps_and_estimate():
    ev = [{"country": "cekya", "kind": "open", "dates": [], "cities": [],
           "posted_at": f"2026-11-{d:02d}T10:00:00+03:00"} for d in (1, 8, 15, 22)]
    c = collect.summarize(ev, today=date(2026, 11, 25))["countries"][0]
    assert c["mean_gap_days"] == 7 and c["next_estimate"] == "2026-11-29"
    assert c["top_weekday"] == "Pazar" and c["top_hour"] == 10


def test_incremental_pagination(monkeypatch):
    pages = {None: [{"id": i, "posted_at": "2026-12-09T10:00:00+03:00", "text": ""} for i in range(41, 61)],
             41: [{"id": i, "posted_at": "2026-12-09T10:00:00+03:00", "text": ""} for i in range(21, 41)]}
    monkeypatch.setattr(collect, "fetch", lambda c, ch, before=None: pages.get(before, []))
    monkeypatch.setattr(collect, "PAGE_DELAY", 0)
    new = collect.collect_channel(None, "x", last_id=30)
    assert [m["id"] for m in new] == list(range(31, 61))


def test_channels_file(tmp_path, monkeypatch):
    (tmp_path / "channels.txt").write_text("schengenradar\nhttps://t.me/Baska_Kanal\n# yorum\n@ucuncu\n")
    monkeypatch.setattr(collect, "ROOT", tmp_path)
    assert collect.channels() == ["schengenradar", "baska_kanal", "ucuncu"]


def test_ntfy_payload():
    from datetime import datetime
    e = {"country": "cekya", "kind": "waitlist", "cities": ["İzmir"], "dates": [],
         "posted_at": "2026-12-09T05:04:00+00:00"}
    p = collect.ntfy_payload(e, "konu", "https://site/", now=datetime(2026, 12, 9, 8, 14, tzinfo=collect.IST))
    assert p["topic"] == "konu" and p["click"] == "https://site/#cekya"
    assert "Bekleme listesi açıldı" in p["title"]
    assert "Kanal duyurusu: 9 Aralık 08:04" in p["message"]
    assert "Vizeli tespiti: 9 Aralık 08:14" in p["message"]


def test_notify_skips_seen_and_sends_ntfy(monkeypatch):
    sent = []

    class C:
        def post(self, url, json):
            sent.append(json)

            class R:
                def raise_for_status(self):
                    pass
            return R()

    monkeypatch.setenv("NTFY_TOPIC", "konu")
    monkeypatch.delenv("TELEGRAM_BOT_TOKEN", raising=False)
    monkeypatch.setattr(collect.time, "sleep", lambda s: None)
    base = {"cities": [], "dates": [], "posted_at": "2026-12-09T05:04:00+00:00"}
    collect.notify(C(), [{**base, "country": "cekya", "kind": "seen"},
                         {**base, "country": "almanya", "kind": "open"}])
    assert len(sent) == 1 and "Randevu açıldı" in sent[0]["title"]


def test_site_payload_skips_seen():
    base = {"cities": ["İstanbul"], "dates": ["2027-01"], "posted_at": "2026-12-09T05:04:00+00:00"}
    p = collect.site_payload([{**base, "country": "cekya", "kind": "seen"},
                              {**base, "country": "cekya", "kind": "waitlist"}])
    assert p == {"olaylar": [{"ulke": collect.country_name("cekya"), "tur": "w",
                              "sehirler": ["İstanbul"], "tarihler": ["2027-01"]}]}
