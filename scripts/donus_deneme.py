import os, json, httpx
T = os.environ["TRAVELPAYOUTS_TOKEN"]
c = httpx.Client(timeout=30)
G = "https://api.travelpayouts.com/aviasales/v3/grouped_prices"
V3 = "https://api.travelpayouts.com/aviasales/v3/prices_for_dates"
out = {}
for o, d, months in [("IST","GVA",["2027-02","2027-03"]),("IST","PAR",["2027-01","2027-02"]),("ESB","ROM",["2027-01","2027-02"]),("IST","ROM",["2027-03"]),("ADB","BER",["2027-02"])]:
    for a, b in ((o, d), (d, o)):
        for m in months:
            r = c.get(G, params={"origin": a, "destination": b, "departure_at": m, "group_by": "departure_at", "one_way": "true", "currency": "try", "token": T})
            j = r.json(); dat = j.get("data") or {}
            g = {k: v.get("price") for k, v in dat.items()} if isinstance(dat, dict) else {}
            r2 = c.get(V3, params={"origin": a, "destination": b, "departure_at": m, "one_way": "true", "sorting": "price", "limit": 1000, "currency": "try", "token": T})
            days = {}
            for x in (r2.json().get("data") or []):
                k = (x.get("departure_at") or "")[:10]
                if k and (k not in days or x["price"] < days[k]): days[k] = x["price"]
            out[f"{a}-{b}-{m}"] = {"grouped": len(g), "grouped_status": r.status_code, "v3_oneway": len(days), "ornek": dict(sorted(g.items())[:8]), "err": j.get("error")}
print("JSON_BEGIN"); print(json.dumps(out, ensure_ascii=False)); print("JSON_END")
