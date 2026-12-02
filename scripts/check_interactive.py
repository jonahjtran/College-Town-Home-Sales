#!/usr/bin/env python3
"""Check the browser calculations for Q7 to Q10 against pandas, on the original CSV.

Run from the repository root:

    python3 scripts/check_interactive.py

Needs Python 3.9+ with pandas, and Node. It computes the answers for many settings twice:
once here with pandas straight from data/college_town_home_sales.csv (the independent
answer), and once with js/compute.js on data/derived/sales_all.json (what the site uses).
It prints PASS or the first mismatches. Nothing is written except a temporary file.
"""

import json
import subprocess
import sys
import tempfile
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
LO, HI = 10_000, 5_000_000

df = pd.read_csv(ROOT / "data" / "college_town_home_sales.csv", dtype=str)
for c in ["sale_price", "beds", "miles_to_campus"]:
    df[c] = pd.to_numeric(df[c])
df["cs"] = df["city"] + ", " + df["state"]
df["dom"] = (pd.to_datetime(df["contract_date"]) - pd.to_datetime(df["list_date"])).dt.days
sd = pd.to_datetime(df["sale_date"])
df["year"], df["month"] = sd.dt.year, sd.dt.month
valid = df[(df["sale_price"] >= LO) & (df["sale_price"] <= HI)]
CITIES = sorted(df["cs"].unique())
CAMPUSES = sorted(df["university"].unique())


def med(s):
    s = s.dropna()
    return None if s.empty else float(s.median())


def exp_q7(beds):
    g = valid[valid["beds"] == beds].groupby("cs")["sale_price"]
    rows = [{"city": c, "n": int(g.size().get(c, 0)), "median": med(g.get_group(c)) if c in g.groups else None} for c in CITIES]
    have = [r for r in rows if r["n"] > 0]
    best = min(r["median"] for r in have) if have else None
    return {"rows": rows, "winners": [r["city"] for r in have if r["median"] == best]}


def exp_q8(lo, hi):
    lo, hi = max(lo, LO), min(hi, HI)
    s = valid[(valid["sale_price"] >= lo) & (valid["sale_price"] <= hi) & valid["dom"].notna()]
    g = s.groupby("cs")["dom"]
    rows = [{"city": c, "n": int(g.size().get(c, 0)), "median": med(g.get_group(c)) if c in g.groups else None} for c in CITIES]
    have = [r for r in rows if r["n"] > 0]
    best = min(r["median"] for r in have) if have else None
    return {"rows": rows, "winners": [r["city"] for r in have if r["median"] == best]}


def exp_q9(city, year):
    s = df[(df["cs"] == city) & (df["year"] == year)]
    counts = [int((s["month"] == m).sum()) for m in range(1, 13)]
    return {"counts": counts, "total": sum(counts)}


def exp_q10(campus, budget, min_beds):
    s = df[(df["university"] == campus) & (df["sale_price"] >= LO) & (df["sale_price"] <= min(budget, HI)) & (df["beds"] >= min_beds)]
    return {"n": int(len(s)), "median": med(s["miles_to_campus"])}


cases = []
for b in [0, 1, 2, 3, 4, 5, 6, 8, 12, 30, 34, 40]:
    cases.append({"q": 7, "args": [b], "want": exp_q7(b)})
for lo, hi in [(300000, 500000), (0, 100000), (10000, 10000), (400000, 400000), (500000, 300000),
               (250000, 250000), (1000000, 99999999), (4999999, 5000000), (5000000, 9000000), (0, 99999999), (123456, 234567)]:
    cases.append({"q": 8, "args": [lo, hi], "want": exp_q8(lo, hi)})
for city in CITIES:
    for year in [2023, 2024, 2025, 2026, 2022]:
        cases.append({"q": 9, "args": [city, year], "want": exp_q9(city, year)})
for campus in CAMPUSES:
    for budget, mb in [(400000, 3), (400000, 0), (250000, 4), (99999999, 1), (5000000, 5), (10000, 1), (9000, 1), (1000000, 6)]:
        cases.append({"q": 10, "args": [campus, budget, mb], "want": exp_q10(campus, budget, mb)})

with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as f:
    json.dump(cases, f)
    path = f.name

res = subprocess.run(["node", str(ROOT / "scripts" / "check_interactive.js"), path], capture_output=True, text=True)
sys.stdout.write(res.stdout)
sys.stderr.write(res.stderr)
Path(path).unlink(missing_ok=True)
sys.exit(res.returncode)
