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
            assert len(y) == 2 and all(y), k
        for m in v.get("m", []):
            assert m[0] in kay.get(k, {}), (k, m[0])
