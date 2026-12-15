"""Herkese açık Telegram kanal önizlemelerini (t.me/s/<kanal>) okur, olayları çıkarır,
docs/data altına yazar ve yeni olaylar için (isteğe bağlı) Telegram bildirimi gönderir.

Ham mesaj metni ve kaynak linki saklanmaz/yayınlanmaz; yalnızca ülke, şehir, tarih ve zaman tutulur.
Kullanım: python -m scripts.collect   (depo kökünden)
"""
import json
import os
import pathlib
import re
import statistics
import sys
import time
from collections import Counter
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import httpx
from bs4 import BeautifulSoup

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from core.catalog import COUNTRIES, country_name, country_operator  # noqa: E402
from core.extract import extract_events  # noqa: E402

DATA = ROOT / "docs" / "data"
IST = ZoneInfo("Europe/Istanbul")
UA = "VizeliCollector/0.1 (public channel preview reader)"
MAX_BACKFILL_PAGES = int(os.getenv("MAX_BACKFILL_PAGES", "80"))
PAGE_DELAY = 2.0  # sayfalar arası bekleme (sn), Telegram'ı yormamak için


def load(name, default):
    p = DATA / name
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else default


def save(name, obj):
    DATA.mkdir(parents=True, exist_ok=True)
    (DATA / name).write_text(json.dumps(obj, ensure_ascii=False, indent=1), encoding="utf-8")


def channels() -> list[str]:
    raw = (ROOT / "channels.txt").read_text(encoding="utf-8").splitlines()
    out = []
    for l in raw:
        l = l.split("#")[0].strip()
        if not l:
            continue
        for p in ("https://", "http://", "t.me/s/", "t.me/", "@"):
            if l.lower().startswith(p):
                l = l[len(p):]
        out.append(l.split("/")[0].lower())
    return list(dict.fromkeys(out))


def parse_page(html: str) -> list[dict]:
    """t.me/s sayfasındaki mesajları döner: [{id, posted_at, text}] (eskiden yeniye)."""
    soup = BeautifulSoup(html, "html.parser")
    msgs = []
    for div in soup.select("div.tgme_widget_message[data-post]"):
        post = div["data-post"]
        try:
            mid = int(post.rsplit("/", 1)[1])
        except (ValueError, IndexError):
            continue
        t = div.select_one(".tgme_widget_message_date time[datetime]") or div.select_one("time[datetime]")
        if not t:
            continue
        txt_el = div.select_one(".tgme_widget_message_text")
        text = ""
        if txt_el:
            for br in txt_el.find_all("br"):
                br.replace_with("\n")
            text = txt_el.get_text()
        msgs.append({"id": mid, "posted_at": t["datetime"], "text": text})
    msgs.sort(key=lambda m: m["id"])
    return msgs


def fetch(client: httpx.Client, channel: str, before: int | None = None) -> list[dict]:
    url = f"https://t.me/s/{channel}" + (f"?before={before}" if before else "")
    for attempt in range(3):
        r = client.get(url)
        if r.status_code == 429:
            time.sleep(10 * (attempt + 1))
            continue
        r.raise_for_status()
        return parse_page(r.text)
    return []


def collect_channel(client, channel: str, last_id: int | None) -> list[dict]:
    """last_id'den yeni tüm mesajları getirir. last_id yoksa geçmişi tarar (backfill)."""
    got: dict[int, dict] = {}
    page = fetch(client, channel)
    pages = 1
    while page:
        for m in page:
            got[m["id"]] = m
        oldest = page[0]["id"]
        if last_id is not None and oldest <= last_id + 1:
            break
        if pages >= MAX_BACKFILL_PAGES or oldest <= 1:
            break
        time.sleep(PAGE_DELAY)
        page = fetch(client, channel, before=oldest)
        pages += 1
    new = [m for i, m in sorted(got.items()) if last_id is None or i > last_id]
    print(f"{channel}: {pages} sayfa, {len(new)} yeni mesaj")
    return new


def to_events(channel: str, msgs: list[dict]) -> list[dict]:
    out = []
    for m in msgs:
        posted = datetime.fromisoformat(m["posted_at"]).astimezone(IST)
        for i, e in enumerate(extract_events(m["text"], posted.date())):
            ts = e.pop("detected_at", None)
            if ts:
                # Özet raporundaki tespit anı: aynı ülke/şehir/zaman birden çok raporda tekrar eder, tek kayıt olsun
                when = datetime.fromisoformat(ts).replace(tzinfo=IST)
                eid = f"seen/{e['country']}/{'-'.join(e['cities']) or 'x'}/{ts}"
            else:
                when, eid = posted, f"{channel}/{m['id']}#{i}"
            out.append({
                "id": eid,
                "posted_at": when.isoformat(),
                **e,
            })
    return out


DAYS_TR = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"]


def summarize(events: list[dict], today: date | None = None) -> dict:
    today = today or datetime.now(IST).date()
    by_country: dict[str, list[dict]] = {}
    for e in events:
        by_country.setdefault(e["country"], []).append(e)
    countries = []
    for slug, evs in by_country.items():
        evs.sort(key=lambda e: e["posted_at"])
        live = evs
        days = sorted({e["posted_at"][:10] for e in live})
        dd = [date.fromisoformat(d) for d in days]
        gaps = [(b - a).days for a, b in zip(dd, dd[1:])]
        mean_gap = statistics.mean(gaps) if gaps else None  # proje kuralı: aritmetik ortalama
        last = live[-1] if live else evs[-1]
        next_est = None
        if mean_gap and len(dd) >= 3:
            nxt = dd[-1] + timedelta(days=round(mean_gap))
            while nxt < today:
                nxt += timedelta(days=max(1, round(mean_gap)))
            next_est = nxt.isoformat()
        wd = Counter(datetime.fromisoformat(e["posted_at"]).weekday() for e in live)
        hr = Counter(datetime.fromisoformat(e["posted_at"]).hour for e in live)
        countries.append({
            "slug": slug,
            "name": country_name(slug),
            "operator": country_operator(slug),
            "last_posted_at": last["posted_at"],
            "last_kind": last["kind"],
            "last_dates": last["dates"],
            "last_cities": last["cities"],
            "open_days": days,
            "open_count": len(days),
            "last_30_days": sum(1 for d in dd if (today - d).days <= 30),
            "mean_gap_days": round(mean_gap, 1) if gaps else None,
            "next_estimate": next_est,
            "by_weekday": [wd.get(i, 0) for i in range(7)],
            "by_hour": [hr.get(i, 0) for i in range(24)],
            "top_weekday": DAYS_TR[wd.most_common(1)[0][0]] if wd else None,
            "top_hour": hr.most_common(1)[0][0] if hr else None,
        })
    countries.sort(key=lambda c: c["last_posted_at"], reverse=True)
    return {"generated_at": datetime.now(timezone.utc).replace(microsecond=0).isoformat(),
            "countries": countries,
            "catalog": [{"slug": k, "name": v[0], "operator": v[1]} for k, v in COUNTRIES.items()]}


TR_MONTHS = ["", "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül",
             "Ekim", "Kasım", "Aralık"]


def fmt_dates(ds: list[str]) -> str:
    out = []
    for iso in ds[:10]:
        b = iso.split("-")
        out.append(f"{TR_MONTHS[int(b[1])]} {b[0]}" if len(b) == 2 else f"{int(b[2])} {TR_MONTHS[int(b[1])]}")
    return ", ".join(out) + (f" (+{len(ds) - 10})" if len(ds) > 10 else "") if out else "tarih belirtilmedi"


KIND_TR = {"open": "Randevu açıldı", "waitlist": "Bekleme listesi açıldı"}


def fmt_time(iso: str) -> str:
    t = datetime.fromisoformat(iso).astimezone(IST)
    return f"{t.day} {TR_MONTHS[t.month]} {t:%H:%M}"


def ntfy_payload(e: dict, topic: str, site: str = "", now: datetime | None = None) -> dict:
    """Telefona (ntfy uygulaması) gidecek bildirim: ülke, durum, duyuru ve tespit zamanı."""
    now = now or datetime.now(IST)
    city = " • " + ", ".join(e["cities"]) if e["cities"] else ""
    msg = (f"Durum: {KIND_TR.get(e['kind'], e['kind'])}\n"
           f"Ülke: {country_name(e['country'])}{city}\n"
           f"Tarihler: {fmt_dates(e['dates'])}\n"
           f"Kanal duyurusu: {fmt_time(e['posted_at'])}\n"
           f"Vizeli tespiti: {fmt_time(now.isoformat())}\n"
           f"Kaynak: Herkese açık Telegram duyuruları. Randevuyu yalnızca resmî siteden alın.")
    p = {"topic": topic, "title": f"{country_name(e['country'])}: {KIND_TR.get(e['kind'], e['kind'])}",
         "message": msg, "tags": ["green_circle" if e["kind"] == "open" else "yellow_circle"],
         "priority": 4}
    if site:
        p["click"] = f"{site}#{e['country']}"
    return p


def send_ntfy(client: httpx.Client, payload: dict):
    server = os.getenv("NTFY_SERVER", "https://ntfy.sh").rstrip("/")
    try:
        client.post(server + "/", json=payload).raise_for_status()
    except httpx.HTTPError as ex:
        print(f"ntfy bildirimi gönderilemedi ({type(ex).__name__})")


def site_payload(events: list[dict]) -> dict:
    """vizeli.online'daki "Açılınca haber ver" üyelerine gidecek olaylar (açık görüldü özetleri hariç)."""
    return {"olaylar": [{"ulke": country_name(e["country"]), "tur": "w" if e["kind"] == "waitlist" else "o",
                         "sehirler": e["cities"], "tarihler": e["dates"]}
                        for e in events if e["kind"] in ("open", "waitlist")]}


def notify_site(client: httpx.Client, events: list[dict]):
    key, url = os.getenv("VIZELI_TETIK"), os.getenv("VIZELI_HABER_URL", "https://vizeli.online/api/haber.php")
    p = site_payload(events)
    if not key or not p["olaylar"]:
        return
    try:
        r = client.post(url, json=p, headers={"X-Vizeli-Anahtar": key})
        r.raise_for_status()
        print(f"Üye e-postası: {r.json().get('gonderilen', 0)}")
    except (httpx.HTTPError, ValueError) as ex:
        print(f"Üyelere haber verilemedi ({type(ex).__name__})")


def notify(client: httpx.Client, events: list[dict]):
    notify_site(client, events)
    token, chat = os.getenv("TELEGRAM_BOT_TOKEN"), os.getenv("TELEGRAM_CHAT_ID")
    topic = os.getenv("NTFY_TOPIC")
    site = os.getenv("SITE_URL", "")
    if not ((token and chat) or topic):
        return
    for e in events:
        if e["kind"] == "seen":
            continue  # özet raporundan gelen geçmiş tespitler bildirim olarak gönderilmez
        if topic:
            send_ntfy(client, ntfy_payload(e, topic, site))
        if token and chat:
            head = "🟡 Bekleme listesi açıldı" if e["kind"] == "waitlist" else "🟢 Randevu açıldı"
            city = " • " + ", ".join(e["cities"]) if e["cities"] else ""
            text = (f"{head}: {country_name(e['country'])}{city}\n📅 {fmt_dates(e['dates'])}\n"
                    f"🏢 {country_operator(e['country'])}\n#{e['country']}\n"
                    f"Randevuyu yalnızca resmi siteden alın.\n{site}#{e['country']}")
            client.post(f"https://api.telegram.org/bot{token}/sendMessage",
                        json={"chat_id": chat, "text": text, "disable_web_page_preview": True})
        time.sleep(1)


def test_notify():
    """Kurulumu doğrulamak için telefona tek bir deneme bildirimi gönderir."""
    topic = os.getenv("NTFY_TOPIC")
    if not topic:
        sys.exit("NTFY_TOPIC gizli bilgisi tanımlı değil (Settings → Secrets and variables → Actions).")
    now = datetime.now(IST)
    p = {"topic": topic, "title": "Vizeli deneme bildirimi", "priority": 3, "tags": ["sunny"],
         "message": f"Kurulum çalışıyor. Gönderim: {fmt_time(now.isoformat())}. "
                    "Gerçek açılışlarda ülke, durum ve tespit zamanı burada görünecek."}
    with httpx.Client(timeout=30) as c:
        c.post(os.getenv("NTFY_SERVER", "https://ntfy.sh").rstrip("/") + "/", json=p).raise_for_status()
    print("Deneme bildirimi gönderildi.")


def main():
    state = load("state.json", {})
    events = load("events.json", [])
    for e in events:  # eski kayıtlardan kaynak bilgisini temizle
        e.pop("link", None)
        e.pop("channel", None)
    known = {e["id"] for e in events}
    fresh: list[dict] = []
    with httpx.Client(timeout=30, headers={"User-Agent": UA, "Accept-Language": "tr"}, follow_redirects=True) as c:
        for ch in channels():
            last_id = state.get(ch)
            try:
                msgs = collect_channel(c, ch, last_id)
            except httpx.HTTPError as ex:
                print(f"{ch}: okunamadı ({ex})")
                continue
            if msgs:
                state[ch] = max(m["id"] for m in msgs)
            new_ev = []
            for e in to_events(ch, msgs):
                if e["id"] not in known:
                    known.add(e["id"])
                    new_ev.append(e)
            events.extend(new_ev)
            if last_id is not None:  # geçmiş taramasında bildirim atma
                fresh.extend(new_ev)
        events.sort(key=lambda e: e["posted_at"])
        save("events.json", events)
        save("state.json", state)
        save("summary.json", summarize(events))
        notify(c, fresh)
    print(f"Toplam olay: {len(events)}, yeni: {len(fresh)}")


if __name__ == "__main__":
    test_notify() if "--test-notify" in sys.argv else main()
