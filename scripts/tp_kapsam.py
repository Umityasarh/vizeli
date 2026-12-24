"""Geçici kapsam testi: İstanbul dışı kalkışlarda Travelpayouts önbelleğinde ne kadar veri var. Yalnız sayı yazar."""
import os, time, httpx
from datetime import date
T = os.environ["TRAVELPAYOUTS_TOKEN"].strip()
U = "https://api.travelpayouts.com/aviasales/v3/prices_for_dates"
KALKIS = ["IST", "ANK", "ESB", "IZM", "AYT", "ADA", "GZT", "TZX", "ASR", "KYA", "SZF", "DIY", "ERZ", "VAN", "EZS", "DLM", "BJV"]
VARIS = ["BER", "MUC", "FRA", "DUS", "ROM", "MIL", "PAR", "AMS", "ATH", "BCN", "VIE", "PRG", "BUD", "ZRH"]
SCH = set("BER MUC FRA DUS HAM CGN STR HAJ NUE VIE SZG INN BRU SOF VAR PRG CPH BLL TLL HEL PAR NCE LYS MRS SXB ZAG DBV SPU AMS RTM EIN MAD BCN VLC AGP PMI STO GOT ZRH GVA BSL ROM MIL VCE NAP BLQ FLR PSA REK RIX VNO LUX BUD MLA OSL BGO WAW KRK LIS OPO BUH CLJ BTS LJU ATH SKG".split())
AYLAR = ["2027-01", "2027-03", "2027-06"]
c = httpx.Client(timeout=30, headers={"Accept-Encoding": "gzip"})
def q(**p):
    p.update({"one_way": "false", "currency": "try", "sorting": "price", "limit": 1000, "token": T})
    for _ in range(3):
        r = c.get(U, params=p); time.sleep(0.12)
        if r.status_code == 429: time.sleep(5); continue
        return r.status_code, (r.json() or {}).get("data") or [] if r.status_code == 200 else []
    return 429, []
print("kalkis | hedefli: sehir-ay dolu/toplam, gun toplami | hedefsiz: schengen sehir sayisi (3 ay birlesik), kayit")
for o in KALKIS:
    dolu = top = gun = 0; kodlar = set(); kayit = 0
    for d in VARIS:
        for a in AYLAR:
            s, rows = q(origin=o, destination=d, departure_at=a)
            top += 1; g = {x.get("departure_at", "")[:10] for x in rows}
            if g: dolu += 1; gun += len(g)
    for a in AYLAR:
        s, rows = q(origin=o, departure_at=a); kayit += len(rows)
        kodlar |= {x.get("destination") for x in rows} & SCH
    print(f"{o} | {dolu}/{top}, {gun} gun | {len(kodlar)} sehir, {kayit} kayit | {' '.join(sorted(kodlar))[:200]}", flush=True)
