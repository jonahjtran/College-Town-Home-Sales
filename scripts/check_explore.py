#!/usr/bin/env python3
"""Check the explore section's filter calculations against pandas, on the original CSV.

Run from the repository root:

    python3 scripts/check_explore.py

Needs Python 3.9+ with pandas, and Node. For many random filter settings it computes the
number of matching sales and the medians (sale price, price per square foot, days on market,
miles to campus) twice: here with pandas straight from data/college_town_home_sales.csv (the
independent answer), and with Calc.explore in js/compute.js on data/derived/sales_all.json (what
the site uses). It prints PASS or the first mismatches. Only a temporary file is written.
"""

import json
import random
import subprocess
import sys
import tempfile
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
LO, HI = 10_000, 5_000_000

df = pd.read_csv(ROOT / "data" / "college_town_home_sales.csv", dtype=str)
for c in ["sale_price", "beds", "miles_to_campus", "year_built", "living_area_sqft",
          "has_garage", "has_basement", "has_fireplace"]:
    df[c] = pd.to_numeric(df[c])
df["cs"] = df["city"] + ", " + df["state"]
df["year"] = pd.to_datetime(df["sale_date"]).dt.year
df["dom"] = (pd.to_datetime(df["contract_date"]) - pd.to_datetime(df["list_date"])).dt.days
sq = df["living_area_sqft"].where(df["living_area_sqft"] > 0)
df["ppsf"] = df["sale_price"] / sq
CITIES = sorted(df["cs"].unique())
CAMPUSES = sorted(df["university"].unique())


def med(s):
    s = s.dropna()
    return None if s.empty else float(s.median())


def summary(g):
    return {"n": int(len(g)), "price": med(g["sale_price"]), "ppsf": med(g["ppsf"]),
            "dom": med(g["dom"]), "miles": med(g["miles_to_campus"])}


def feature(series, want):
    if want == "yes":
        return series == 1
    if want == "no":
        return series == 0
    if want == "unknown":
        return series.isna()
    return pd.Series(True, index=series.index)


def expected(f):
    lo = max(LO, f["pmin"] if f["pmin"] is not None else LO)
    hi = min(HI, f["pmax"] if f["pmax"] is not None else HI)
    m = (df["sale_price"] >= lo) & (df["sale_price"] <= hi)
    if f["year"] is not None:
        m &= df["year"] == f["year"]
    if f["beds"] is not None:
        m &= (df["beds"] >= 5) if f["beds"] >= 5 else (df["beds"] == f["beds"])
    if f["dmin"] is not None:
        m &= df["miles_to_campus"] >= f["dmin"]
    if f["dmax"] is not None:
        m &= df["miles_to_campus"] <= f["dmax"]
    if f["bmin"] is not None:
        m &= df["year_built"] >= f["bmin"]
    if f["bmax"] is not None:
        m &= df["year_built"] <= f["bmax"]
    m &= feature(df["has_garage"], f["garage"]) & feature(df["has_basement"], f["basement"]) & feature(df["has_fireplace"], f["fireplace"])
    base = df[m]
    out = {"campus": {c: summary(base[base["university"] == c]) for c in CAMPUSES},
           "city": {c: summary(base[base["cs"] == c]) for c in CITIES}}
    loc = f["loc"]
    if loc is None:
        sel = base
    elif loc["kind"] == "campus":
        sel = base[base["university"] == loc["name"]]
    else:
        sel = base[base["cs"] == loc["name"]]
    out["all"] = summary(sel)
    return out


def random_case(rng):
    f = {"loc": None, "year": None, "beds": None, "pmin": None, "pmax": None, "dmin": None, "dmax": None,
         "bmin": None, "bmax": None, "garage": "any", "basement": "any", "fireplace": "any"}
    if rng.random() < 0.5:
        kind = rng.choice(["campus", "city"])
        f["loc"] = {"kind": kind, "name": rng.choice(CAMPUSES if kind == "campus" else CITIES)}
    if rng.random() < 0.5:
        f["year"] = rng.choice([2023, 2024, 2025, 2026])
    if rng.random() < 0.5:
        f["beds"] = rng.choice([1, 2, 3, 4, 5])
    if rng.random() < 0.5:
        f["pmin"] = rng.choice([0, 10_000, 150_000, 300_000, 400_000])
    if rng.random() < 0.5:
        f["pmax"] = rng.choice([200_000, 400_000, 600_000, 5_000_000, 9_000_000])
    if rng.random() < 0.4:
        f["dmin"] = rng.choice([0.5, 1.0, 2.0])
    if rng.random() < 0.4:
        f["dmax"] = rng.choice([1.0, 3.0, 5.0, 10.0])
    if rng.random() < 0.4:
        f["bmin"] = rng.choice([1950, 1990, 2010])
    if rng.random() < 0.4:
        f["bmax"] = rng.choice([1980, 2005, 2020])
    for k in ("garage", "basement", "fireplace"):
        if rng.random() < 0.4:
            f[k] = rng.choice(["yes", "no", "unknown"])
    return f


def main():
    rng = random.Random(475)
    cases = [random_case(rng) for _ in range(150)]
    cases.append({"loc": None, "year": None, "beds": None, "pmin": None, "pmax": None, "dmin": None, "dmax": None,
                  "bmin": None, "bmax": None, "garage": "any", "basement": "any", "fireplace": "any"})
    payload = [{"f": f, "want": expected(f)} for f in cases]
    with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as tmp:
        json.dump(payload, tmp)
        path = tmp.name
    result = subprocess.run(["node", str(ROOT / "scripts" / "check_explore.js"), path])
    Path(path).unlink()
    sys.exit(result.returncode)


if __name__ == "__main__":
    main()
