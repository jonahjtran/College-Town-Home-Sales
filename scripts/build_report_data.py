#!/usr/bin/env python3
"""Build the small answer files for the case study report (Q1 to Q6), from the CSV.

Run from the repository root:

    python3 scripts/build_report_data.py

Needs Python 3.9+ with pandas. The dataset is only read, never changed, and
running the script again on the same CSV writes byte-identical files.

Writes to data/derived/:

    report_q1.json   median sale price of every city, with the number of sales

Rules (the assignment's analysis rules, following docs/data_description_sheet.md):

  * Price scope: sale_price from $10,000 to $5,000,000, inclusive.
  * City means "city, state" together (18 values), for example "Champaign, IL".
  * The median is used unless a question asks for the mean.
  * Rows are never removed for sharing a street address; listing_id is the key.
"""

import json
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "data" / "college_town_home_sales.csv"
OUT_DIR = ROOT / "data" / "derived"

PRICE_MIN = 10_000
PRICE_MAX = 5_000_000


def load():
    # zipcode, county_fips and parcel_number are text; the rest is read normally.
    df = pd.read_csv(SOURCE, dtype={"zipcode": str, "county_fips": str, "parcel_number": str})
    df["city_state"] = df["city"] + ", " + df["state"]
    return df


def valid_price(df):
    return df[(df["sale_price"] >= PRICE_MIN) & (df["sale_price"] <= PRICE_MAX)]


def write(name, obj):
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    path = OUT_DIR / name
    path.write_text(json.dumps(obj, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print("wrote", path.relative_to(ROOT))


def q1(df):
    """Median sale price of every city, valid prices only."""
    v = valid_price(df)
    g = v.groupby("city_state")["sale_price"].agg(["median", "count"]).reset_index()
    g = g.sort_values(["median", "city_state"], ascending=[False, True])
    rows = [{"city": r.city_state, "median": float(r["median"]), "sales": int(r["count"])}
            for _, r in g.iterrows()]
    top = max(r["median"] for r in rows)
    return {
        "rule": {"price_min": PRICE_MIN, "price_max": PRICE_MAX},
        "rows_used": int(len(v)),
        "rows_total": int(len(df)),
        "winners": [r["city"] for r in rows if r["median"] == top],
        "cities": rows,
    }


def main():
    df = load()
    write("report_q1.json", q1(df))


if __name__ == "__main__":
    main()
