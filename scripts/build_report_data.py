#!/usr/bin/env python3
"""Build the small answer files for the case study report (Q1 to Q6), from the CSV.

Run from the repository root:

    python3 scripts/build_report_data.py

Needs Python 3.9+ with pandas. The dataset is only read, never changed, and
running the script again on the same CSV writes byte-identical files.

Writes to data/derived/:

    report_q1.json   median sale price of every city, with the number of sales
    report_q2.json   mean and median of every city using ALL rows, and the gap between them
    report_q3.json   rank of every city by mean sale price, with all rows and with the price rule
    report_q4.json   median sale price of every campus area in 2024 and 2025, and the percent change
    report_q5.json   days on market of every campus area: median, quartiles, whiskers and outliers
    report_q6.json   annual property tax as a percent of total sale price, per campus area
    report_p1.json   Insights P1: days on market with the correct rule versus blank-as-zero, per campus area

Rules (the assignment's analysis rules, following docs/data_description_sheet.md):

  * Price scope: sale_price from $10,000 to $5,000,000, inclusive.
  * City means "city, state" together (18 values), for example "Champaign, IL".
  * Days on market = contract_date - list_date in days, only on rows with both dates (blank is not zero).
  * Q6 keeps rows with a valid price and 0 < tax_annual_amount < 10% of sale_price (a few tax
    amounts are obvious errors, one is $1,000,000,000), then sums tax and price per campus area.
  * Year comes from sale_date. Q4 compares 2024 with 2025.
  * The median is used unless a question asks for the mean.
  * Q2 uses all rows, with no price rule. Q3 ranks with all rows and again with the rule.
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


def q2(df):
    """Mean and median of every city using all rows; gap = (mean - median) / median."""
    rows = []
    for city, d in df.groupby("city_state"):
        p = d["sale_price"]
        mean, median = float(p.mean()), float(p.median())
        top = p.idxmax()
        rows.append({
            "city": city,
            "mean": mean,
            "median": median,
            "gap_pct": (mean - median) / median * 100,
            "sales": int(len(d)),
            "max_price": int(p.max()),
            "sales_over_max": int((p > PRICE_MAX).sum()),
            "mean_without_top": float(p.drop(top).mean()),
            "mean_in_scope": float(p[(p >= PRICE_MIN) & (p <= PRICE_MAX)].mean()),
        })
    rows.sort(key=lambda r: (-r["gap_pct"], r["city"]))
    top_gap = rows[0]["gap_pct"]
    return {
        "rows_used": int(len(df)),
        "winners": [r["city"] for r in rows if r["gap_pct"] == top_gap],
        "cities": rows,
    }


def q3(df):
    """Rank cities by mean sale price twice. Rank 1 is the highest mean; ties share a rank."""
    v = valid_price(df)
    all_g = df.groupby("city_state")["sale_price"].agg(["mean", "count"])
    scope_g = v.groupby("city_state")["sale_price"].agg(["mean", "count"])
    t = all_g.join(scope_g, lsuffix="_all", rsuffix="_scope")
    t["rank_all"] = t["mean_all"].rank(ascending=False, method="min").astype(int)
    t["rank_scope"] = t["mean_scope"].rank(ascending=False, method="min").astype(int)
    rows = []
    for city, r in t.iterrows():
        rows.append({
            "city": city,
            "mean_all": float(r["mean_all"]),
            "mean_scope": float(r["mean_scope"]),
            "rank_all": int(r["rank_all"]),
            "rank_scope": int(r["rank_scope"]),
            "places_gained": int(r["rank_all"] - r["rank_scope"]),  # positive = moved up
            "sales_all": int(r["count_all"]),
            "sales_scope": int(r["count_scope"]),
        })
    rows.sort(key=lambda r: (r["rank_all"], r["city"]))
    return {
        "rule": {"price_min": PRICE_MIN, "price_max": PRICE_MAX},
        "rows_all": int(len(df)),
        "rows_scope": int(len(v)),
        "removed_low": int((df["sale_price"] < PRICE_MIN).sum()),
        "removed_high": int((df["sale_price"] > PRICE_MAX).sum()),
        "cities": rows,
    }


def short_campus(name):
    """A label that fits a chart: 'The University of Iowa' becomes 'Iowa'."""
    n = name.removeprefix("The ").removeprefix("University of ").removesuffix(" University")
    return n


def q4(df):
    """Percent change in median sale price from 2024 to 2025, per campus area (valid prices)."""
    v = valid_price(df).copy()
    v["year"] = pd.to_datetime(v["sale_date"]).dt.year
    rows = []
    for campus, d in v.groupby("university"):
        a = d[d["year"] == 2024]["sale_price"]
        b = d[d["year"] == 2025]["sale_price"]
        m24, m25 = float(a.median()), float(b.median())
        rows.append({
            "campus": campus,
            "short": short_campus(campus),
            "median_2024": m24,
            "median_2025": m25,
            "pct_change": (m25 - m24) / m24 * 100,
            "sales_2024": int(len(a)),
            "sales_2025": int(len(b)),
        })
    rows.sort(key=lambda r: (-r["pct_change"], r["campus"]))
    top = rows[0]["pct_change"]
    return {
        "rule": {"price_min": PRICE_MIN, "price_max": PRICE_MAX},
        "rows_used": int(len(v[v["year"].isin([2024, 2025])])),
        "largest_increase": [r["campus"] for r in rows if r["pct_change"] == top],
        "decreases": [r["campus"] for r in rows if r["pct_change"] < 0],
        "campuses": rows,
    }


def q5(df):
    """Days on market per campus area: median, quartiles, Tukey whiskers (1.5 x IQR) and outliers."""
    v = valid_price(df).copy()
    v["dom"] = (pd.to_datetime(v["contract_date"]) - pd.to_datetime(v["list_date"])).dt.days
    d = v.dropna(subset=["dom"])
    rows = []
    for campus, g in d.groupby("university"):
        x = g["dom"]
        q1, med, q3 = float(x.quantile(0.25)), float(x.median()), float(x.quantile(0.75))
        fence = q3 + 1.5 * (q3 - q1)
        whisker_hi = float(x[x <= fence].max())
        outliers = sorted(int(o) for o in x[x > fence])
        rows.append({
            "campus": campus,
            "short": short_campus(campus),
            "median": med,
            "q1": q1,
            "q3": q3,
            "whisker_lo": float(x.min()),
            "whisker_hi": whisker_hi,
            "max": int(x.max()),
            "sales": int(len(x)),
            "same_day": int((x == 0).sum()),
            "outliers": outliers,
        })
    rows.sort(key=lambda r: (r["median"], r["campus"]))
    return {
        "rule": {"price_min": PRICE_MIN, "price_max": PRICE_MAX},
        "rows_valid_price": int(len(v)),
        "rows_used": int(len(d)),
        "slowest": [r["campus"] for r in rows if r["median"] == max(x["median"] for x in rows)],
        "fastest": [r["campus"] for r in rows if r["median"] == rows[0]["median"]],
        "campuses": rows,
    }


def q6(df):
    """Total annual tax as a percent of total sale price, per campus area."""
    v = valid_price(df)
    tax = v["tax_annual_amount"]
    keep = v[(tax > 0) & (tax < 0.10 * v["sale_price"])]
    rows = []
    for campus, g in keep.groupby("university"):
        t, p = float(g["tax_annual_amount"].sum()), float(g["sale_price"].sum())
        rows.append({
            "campus": campus,
            "short": short_campus(campus),
            "tax_total": t,
            "price_total": p,
            "pct": t / p * 100,
            "sales": int(len(g)),
        })
    rows.sort(key=lambda r: (-r["pct"], r["campus"]))
    hi, lo = rows[0]["pct"], rows[-1]["pct"]
    dropped = v[~v.index.isin(keep.index)]
    return {
        "rule": {"price_min": PRICE_MIN, "price_max": PRICE_MAX, "tax_max_share": 0.10},
        "rows_valid_price": int(len(v)),
        "rows_used": int(len(keep)),
        "dropped_missing": int(tax.isna().sum()),
        "dropped_zero": int((tax <= 0).sum()),
        "dropped_high": int((tax >= 0.10 * v["sale_price"]).sum()),
        "dropped_max_tax": float(dropped["tax_annual_amount"].max()),
        "highest": [r["campus"] for r in rows if r["pct"] == hi],
        "lowest": [r["campus"] for r in rows if r["pct"] == lo],
        "campuses": rows,
    }


def p1(df):
    """Insights P1 (data quality): days on market needs both dates, and a blank is not zero.

    Compares the correct rule (only rows with both dates) with the wrong one (a blank date
    counts as zero days), by campus area, and shows that the missing dates are not random.
    New construction = built in the sale year or the year before.
    """
    v = valid_price(df).copy()
    lst, con = pd.to_datetime(v["list_date"]), pd.to_datetime(v["contract_date"])
    v["dom"] = (con - lst).dt.days
    v["dom_zero"] = v["dom"].fillna(0)
    v["has_both"] = v["dom"].notna()
    v["new"] = v["year_built"] >= pd.to_datetime(v["sale_date"]).dt.year - 1
    ok = v[v["has_both"]]
    no_list = v[v["list_date"].isna()]
    listed = v[v["list_date"].notna()]
    missing = v[~v["has_both"]]

    def share_new(d):
        d = d[d["year_built"].notna()]
        return float(d["new"].mean() * 100), int(d["new"].sum()), int(len(d))

    rows = []
    for campus, g in v.groupby("university"):
        used = g[g["has_both"]]
        rows.append({
            "campus": campus,
            "short": short_campus(campus),
            "sales": int(len(g)),
            "used": int(len(used)),
            "excluded": int(len(g) - len(used)),
            "pct_excluded": float((len(g) - len(used)) / len(g) * 100),
            "median": float(used["dom"].median()),
            "median_zero": float(g["dom_zero"].median()),
        })
    rows.sort(key=lambda r: (r["median"], r["campus"]))

    def extremes(key):
        hi, lo = max(r[key] for r in rows), min(r[key] for r in rows)
        return ([r["campus"] for r in rows if r[key] == hi], [r["campus"] for r in rows if r[key] == lo])

    cities = []
    for city, g in v.groupby("city_state"):
        cities.append({"city": city, "sales": int(len(g)),
                       "pct_excluded": float((~g["has_both"]).mean() * 100)})
    cities.sort(key=lambda r: (r["pct_excluded"], r["city"]))
    slowest, fastest = extremes("median")[0], extremes("median")[1]
    slowest_z, fastest_z = extremes("median_zero")[0], extremes("median_zero")[1]
    new_nolist = share_new(no_list)
    new_listed = share_new(listed)
    return {
        "rule": {"price_min": PRICE_MIN, "price_max": PRICE_MAX},
        "rows_valid_price": int(len(v)),
        "rows_used": int(len(ok)),
        "rows_excluded": int(len(missing)),
        "no_list": int(v["list_date"].isna().sum()),
        "no_contract": int(v["contract_date"].isna().sum()),
        "neither": int((v["list_date"].isna() & v["contract_date"].isna()).sum()),
        "overall": {
            "median": float(ok["dom"].median()), "median_zero": float(v["dom_zero"].median()),
            "mean": float(ok["dom"].mean()), "mean_zero": float(v["dom_zero"].mean()),
        },
        "price_median_missing": float(missing["sale_price"].median()),
        "price_median_both": float(ok["sale_price"].median()),
        "new_construction": {
            "no_list_pct": new_nolist[0], "no_list_n": new_nolist[1], "no_list_of": new_nolist[2],
            "listed_pct": new_listed[0], "listed_n": new_listed[1], "listed_of": new_listed[2],
        },
        "slowest": slowest, "fastest": fastest,
        "slowest_zero": slowest_z, "fastest_zero": fastest_z,
        "cities": cities,
        "campuses": rows,
    }


def main():
    df = load()
    write("report_q1.json", q1(df))
    write("report_q2.json", q2(df))
    write("report_q3.json", q3(df))
    write("report_q4.json", q4(df))
    write("report_q5.json", q5(df))
    write("report_q6.json", q6(df))
    write("report_p1.json", p1(df))


if __name__ == "__main__":
    main()
