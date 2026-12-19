"""Ada ve bölge rotaları (site/veri/bolgeler.json): şehir anahtarı geçerli, her durakta konum, tür, süre ve bölge var."""
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def test_bolgeler_gecerli():
    bg = json.loads((ROOT / "site/veri/bolgeler.json").read_text())
    sv = json.loads((ROOT / "site/veri/sehirler.json").read_text())
    for k, v in bg.items():
        if k.startswith("_"):
            continue
        iso, ad = k.split("/", 1)
        sehir = next(c for c in sv[iso] if c[0] == ad)
        assert len(v["s"]) >= 8, k
        for x in v["s"]:
            assert x["n"] and x["en"] and x["z"] and x["k"] and 0 < x["h"] <= 8, x
            la1, lo1, la2, lo2 = map(math.radians, (x["la"], x["lo"], sehir[2], sehir[3]))
            km = 6371 * 2 * math.asin(math.sqrt(math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2))
            assert km <= 250, (x["n"], round(km))
            assert not x.get("ay") or all(1 <= a <= 12 for a in x["ay"]), x
            assert not x.get("kg") or all(0 <= g <= 6 for g in x["kg"]), x
