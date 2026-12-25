"""Geçici: Adana için ADA ve COV kodlarında önbellek verisi sayısı. Yalnız sayı yazar."""
import os, time, httpx
T = os.environ["TRAVELPAYOUTS_TOKEN"].strip()
U = "https://api.travelpayouts.com/aviasales/v3/prices_for_dates"
c = httpx.Client(timeout=30, headers={"Accept-Encoding": "gzip"})
for o in ["ADA", "COV"]:
    tot, dest = 0, set()
    for a in ["2026-12","2027-01","2027-02","2027-03","2027-04","2027-05","2027-06"]:
        r = c.get(U, params={"origin": o, "departure_at": a, "one_way": "false", "currency": "try", "sorting": "price", "limit": 1000, "token": T}); time.sleep(0.2)
        d = (r.json() or {}).get("data") or [] if r.status_code == 200 else []
        tot += len(d); dest |= {x.get("destination") for x in d}
        print(o, a, r.status_code, len(d), flush=True)
    print("TOPLAM", o, tot, "varis", len(dest), " ".join(sorted(x for x in dest if x))[:400], flush=True)
