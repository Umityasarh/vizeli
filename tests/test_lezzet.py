"""Lezzet rehberi verisi: her şehir anahtarı sehirler.json'da olmalı, kaynaklar eksiksiz olmalı."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def test_lezzet_sehirleri_gecerli():
    lz = json.loads((ROOT / "site/veri/lezzet.json").read_text())
    sv = json.loads((ROOT / "site/veri/sehirler.json").read_text())
    kay = json.loads((ROOT / "scripts/lezzet_kaynaklar.json").read_text())
    for k, v in lz.items():
        if k.startswith("_"):
            continue
        iso, ad = k.split("/", 1)
        assert any(c[0] == ad for c in sv.get(iso, [])), k
        assert 2 <= len(v["y"]) <= 6, k
        for y in v["y"]:
            assert len(y) in (2, 3) and all(y[:2]), k
            if len(y) == 3:
                o = y[2]
                assert set(o) <= {"w", "q", "yer"}, (k, y[0])
                assert len(o.get("yer", [])) <= 2, (k, y[0])
                for m in o.get("yer", []):
                    assert len(m) == 2 and all(m) and len(m[1]) <= 90, (k, y[0], m)
                    assert "—" not in m[1], (k, m)
                    assert kay.get(k, {}).get(m[0], "").startswith("https://"), (k, m[0])
        for m in v.get("m", []):
            assert m[0] in kay.get(k, {}), (k, m[0])


def test_rehber_sehirleri_gecerli():
    rh = json.loads((ROOT / "site/veri/rehber.json").read_text())
    sv = json.loads((ROOT / "site/veri/sehirler.json").read_text())
    u = rh["_u"]
    for k in ("eur", "para", "priz", "su", "bah", "nak"):
        assert k in u
    for iso in sv:
        assert iso in u["eur"] or iso in u["para"], iso
    for k, v in rh.items():
        if k.startswith("_"):
            continue
        iso, ad = k.split("/", 1)
        assert any(c[0] == ad for c in sv.get(iso, [])), k
        assert set(v) <= {"f", "fp", "t", "a", "ul", "gun"}, k
