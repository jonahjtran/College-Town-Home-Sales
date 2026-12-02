#!/usr/bin/env python3
"""Build data/derived/sales_all.json: every sale, with the columns the site's filters and
interactive questions (Q7 to Q10) need, stored as columns to keep the file small.

Run from the repository root:

    python3 scripts/build_sales_all.py

Needs Python 3.9+ with pandas. The dataset is only read, never changed, and running the
script again on the same CSV writes a byte-identical file.

Rules, following docs/data_description_sheet.md:

  * ALL 35,442 rows are kept, in CSV order. No price rule is applied here, because Q9 uses
    all rows; the site applies the $10,000 to $5,000,000 price rule where a question needs it.
  * A blank stays null. It is never turned into 0 or "no". For the 0/1 home features,
    null means "not reported" (Unknown).
  * Days on market (dom) = contract_date minus list_date in days, null unless both dates exist.
  * City is "city, state" together. Campus area is the university column.
  * Year and month come from sale_date (null for the 6 rows without one).
  * Rows are keyed by position; listing_id is not needed by the site. Nothing is deduplicated.

Columns (all arrays of the same length), plus the two lookup lists city_names and campus_names:

  city, campus   index into city_names / campus_names
  price          sale_price in US dollars
  beds           bedrooms
  dom            days on market
  year, month    from sale_date
  miles          miles_to_campus
  sqft           living_area_sqft (null where blank)
  built          year_built
  garage, basement, fireplace   1 = yes, 0 = no, null = not reported
  lat, lon       latitude and longitude, 5 decimals
"""

import json
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "data" / "college_town_home_sales.csv"
OUT = ROOT / "data" / "derived" / "sales_all.json"


def ints(series):
    """A list of ints, with None where the value is missing."""
    return [None if pd.isna(v) else int(v) for v in series]


def main():
    df = pd.read_csv(SOURCE, dtype={"zipcode": str, "county_fips": str, "parcel_number": str})
    city = df["city"] + ", " + df["state"]
    city_names = sorted(city.unique())
    campus_names = sorted(df["university"].unique())
    sale = pd.to_datetime(df["sale_date"])
    dom = (pd.to_datetime(df["contract_date"]) - pd.to_datetime(df["list_date"])).dt.days

    data = {
        "source": "data/college_town_home_sales.csv",
        "built_by": "scripts/build_sales_all.py",
        "rows": int(len(df)),
        "city_names": city_names,
        "campus_names": campus_names,
        "city": [city_names.index(c) for c in city],
        "campus": [campus_names.index(c) for c in df["university"]],
        "price": ints(df["sale_price"]),
        "beds": ints(df["beds"]),
        "dom": ints(dom),
        "year": ints(sale.dt.year),
        "month": ints(sale.dt.month),
        "miles": [None if pd.isna(v) else float(v) for v in df["miles_to_campus"]],
        "sqft": ints(df["living_area_sqft"]),
        "built": ints(df["year_built"]),
        "garage": ints(df["has_garage"]),
        "basement": ints(df["has_basement"]),
        "fireplace": ints(df["has_fireplace"]),
        "lat": [None if pd.isna(v) else round(float(v), 5) for v in df["latitude"]],
        "lon": [None if pd.isna(v) else round(float(v), 5) for v in df["longitude"]],
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, separators=(",", ":"), ensure_ascii=False) + "\n", encoding="utf-8")
    print("wrote", OUT.relative_to(ROOT), f"({OUT.stat().st_size / 1e6:.2f} MB, {len(df):,} rows)")


if __name__ == "__main__":
    main()
