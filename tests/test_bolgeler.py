"""Ada ve bölge rotaları (site/veri/bolgeler.json): şehir anahtarı geçerli, her durakta konum, tür, süre ve bölge var."""
import json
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
        assert len(v["s"]) >= 10, k
        for x in v["s"]:
            assert x["n"] and x["en"] and x["z"] and x["k"] and 0 < x["h"] <= 8, x
            assert abs(x["la"] - sehir[2]) < 1.5 and abs(x["lo"] - sehir[3]) < 1.5, x
