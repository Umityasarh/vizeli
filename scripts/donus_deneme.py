import os, json, datetime as dt, httpx
T = os.environ["TRAVELPAYOUTS_TOKEN"]
c = httpx.Client(timeout=30)
def get(u, **p):
    p["token"] = T
    try:
        r = c.get(u, params=p); return r.status_code, r.json()
    except Exception as e:
        return 0, {"err": str(e)}
V3 = "https://api.travelpayouts.com/aviasales/v3/prices_for_dates"
out = {}
for o, d, dep in [("IST","GVA","2027-02-11"),("IST","PAR","2027-01-29"),("ESB","ROM","2027-01-16"),("IST","ROM","2027-03-12")]:
    k = f"{o}-{d}-{dep}"; res = {}
    dd = dt.date.fromisoformat(dep)
    m1 = dep[:7]; m2 = (dd.replace(day=1)+dt.timedelta(days=32)).strftime("%Y-%m")
    # A: fixed departure, return month
    days = {}
    for m in (m1, m2):
        s, j = get(V3, origin=o, destination=d, departure_at=dep, return_at=m, one_way="false", currency="try", sorting="price", limit=1000)
        for b in (j.get("data") or []):
            r = (b.get("return_at") or "")[:10]
            if r and (r not in days or b["price"] < days[r]): days[r] = b["price"]
    res["A_v3_ret_month"] = days
    # A2: fixed departure, no return filter
    s, j = get(V3, origin=o, destination=d, departure_at=dep, one_way="false", currency="try", sorting="price", limit=1000)
    days = {}
    for b in (j.get("data") or []):
        r = (b.get("return_at") or "")[:10]
        if r and (r not in days or b["price"] < days[r]): days[r] = b["price"]
    res["A2_v3_dep_only"] = days
    # B: week matrix
    s, j = get("https://api.travelpayouts.com/v2/prices/week-matrix", origin=o, destination=d, depart_date=dep, return_date=(dd+dt.timedelta(days=7)).isoformat(), currency="try", show_to_affiliates="true")
    days = {}
    for b in (j.get("data") or []):
        if b.get("depart_date") == dep:
            r = b.get("return_date"); p = b.get("value")
            if r and (r not in days or p < days[r]): days[r] = p
    res["B_week_matrix"] = days; res["B_status"] = s; res["B_rows"] = len(j.get("data") or [])
    # D: grouped by return_at
    for gb in ("return_at",):
        s, j = get("https://api.travelpayouts.com/aviasales/v3/grouped_prices", origin=o, destination=d, departure_at=dep, group_by=gb, currency="try")
        dat = j.get("data") or {}
        res["D_grouped_"+gb] = {kk: (v.get("price") if isinstance(v, dict) else v) for kk, v in (dat.items() if isinstance(dat, dict) else [])}
        res["D_status"] = s; res["D_err"] = j.get("error") if isinstance(j, dict) else None
    # C: v1 calendar by return_date
    s, j = get("https://api.travelpayouts.com/v1/prices/calendar", origin=o, destination=d, depart_date=m1, calendar_type="return_date", currency="try")
    dat = j.get("data") or {}
    res["C_v1_cal_return"] = {kk: (v.get("price"), (v.get("departure_at") or "")[:10]) for kk, v in dat.items()} if isinstance(dat, dict) else {}
    res["C_status"] = s
    # E: per-day exact queries d+1..d+21
    days = {}
    for n in range(1, 22):
        r = (dd+dt.timedelta(days=n)).isoformat()
        s, j = get(V3, origin=o, destination=d, departure_at=dep, return_at=r, one_way="false", currency="try", limit=1)
        for b in (j.get("data") or []):
            days[r] = b["price"]
    res["E_per_day"] = days
    out[k] = res
print("JSON_BEGIN"); print(json.dumps(out, ensure_ascii=False)); print("JSON_END")
