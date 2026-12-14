/* The calculations behind Q7 to Q10. Pure functions: no page, no DOM, so they can be
 * checked in Node against pandas (scripts/check_interactive.py).
 *
 * `d` is the object in data/derived/sales_all.json (one array per column, every sale).
 *
 * Rules (the assignment's analysis rules):
 *   - Price scope: sale_price from $10,000 to $5,000,000, inclusive. Q7, Q8 and Q10 use it.
 *     Q9 uses all rows.
 *   - Days on market = contract date minus list date; rows without both dates are left out.
 *   - Median unless a question says otherwise. All limits include their end values.
 *   - When cities tie, all of them are reported.
 */
(function (root) {
  'use strict';

  var PRICE_MIN = 10000;
  var PRICE_MAX = 5000000;

  function median(values) {
    var n = values.length;
    if (!n) return null;
    var s = values.slice().sort(function (a, b) { return a - b; });
    var mid = n >> 1;
    return n % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
  }

  function validPrice(p) { return p >= PRICE_MIN && p <= PRICE_MAX; }

  /* Group row values by city: returns one {city, n, median} per city name, in name order. */
  function byCity(d, keep, valueOf) {
    var groups = d.city_names.map(function () { return []; });
    for (var i = 0; i < d.rows; i++) {
      if (!keep(i)) continue;
      var v = valueOf(i);
      if (v === null || v === undefined) continue;
      groups[d.city[i]].push(v);
    }
    return groups.map(function (g, c) {
      return { city: d.city_names[c], n: g.length, median: median(g) };
    });
  }

  /* The cities with sales whose value is best (lowest), all of them when tied. */
  function lowest(rows) {
    var withSales = rows.filter(function (r) { return r.n > 0; });
    if (!withSales.length) return [];
    var best = Math.min.apply(null, withSales.map(function (r) { return r.median; }));
    return withSales.filter(function (r) { return r.median === best; }).map(function (r) { return r.city; });
  }

  /* Q7: median sale price per city for homes with exactly `beds` bedrooms (valid prices). */
  function q7(d, beds) {
    var rows = byCity(d, function (i) { return d.beds[i] === beds && validPrice(d.price[i]); },
      function (i) { return d.price[i]; });
    return { beds: beds, rows: rows, winners: lowest(rows), total: rows.reduce(function (t, r) { return t + r.n; }, 0) };
  }

  /* The price range that counts: the typed range cut to the price scope. */
  function priceWindow(min, max) {
    return { lo: Math.max(min, PRICE_MIN), hi: Math.min(max, PRICE_MAX) };
  }

  /* Q8: median days on market per city for sales priced min..max inclusive (valid prices only). */
  function q8(d, min, max) {
    var w = priceWindow(min, max);
    var rows = byCity(d, function (i) { return d.price[i] >= w.lo && d.price[i] <= w.hi; },
      function (i) { return d.dom[i]; });
    return { lo: w.lo, hi: w.hi, rows: rows, winners: lowest(rows), total: rows.reduce(function (t, r) { return t + r.n; }, 0) };
  }

  /* Q9: sales per month, January to December, for a city and year. All rows with a sale date. */
  function q9(d, cityName, year) {
    var c = d.city_names.indexOf(cityName);
    var counts = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (var i = 0; i < d.rows; i++) {
      if (d.city[i] === c && d.year[i] === year && d.month[i] !== null) counts[d.month[i] - 1]++;
    }
    var total = counts.reduce(function (t, v) { return t + v; }, 0);
    var peak = Math.max.apply(null, counts);
    var peakMonths = [];
    counts.forEach(function (v, m) { if (total > 0 && v === peak) peakMonths.push(m + 1); });
    return { city: cityName, year: year, counts: counts, total: total, peak: total ? peak : 0, peakMonths: peakMonths };
  }

  /* Q10: for a campus area, sales priced up to `budget` (inclusive, valid prices only) with at
   * least `minBeds` bedrooms: the median miles to campus and how many sales match. */
  function q10(d, campusName, budget, minBeds) {
    var c = d.campus_names.indexOf(campusName);
    var hi = Math.min(budget, PRICE_MAX);
    var miles = [];
    for (var i = 0; i < d.rows; i++) {
      if (d.campus[i] !== c) continue;
      var p = d.price[i];
      if (p < PRICE_MIN || p > hi) continue;
      if (d.beds[i] < minBeds) continue;
      if (d.miles[i] === null) continue;
      miles.push(d.miles[i]);
    }
    return { campus: campusName, budget: hi, minBeds: minBeds, n: miles.length, median: median(miles), miles: miles };
  }

  /* ---- The explore section: site-wide filters ----------------------------------------------
   * `f` holds the visitor's filters; null means "no filter":
   *   loc      {kind: 'campus' | 'city', index}   index into d.campus_names or d.city_names
   *   year     year of sale_date
   *   beds     1 to 4 = exactly that many, 5 = five or more
   *   pmin, pmax   price range in dollars, inclusive (the price scope always applies as well)
   *   dmin, dmax   miles to campus, inclusive
   *   bmin, bmax   year built, inclusive (a home with no year built is left out when either is set)
   *   garage, basement, fireplace   'any' | 'yes' | 'no' | 'unknown' (a blank is Unknown, never No)
   * Returns the matching row numbers, plus per-campus and per-city groups that use every filter
   * except the location, so the map, the bars and the comparison can show all locations at once. */
  function newBucket() { return { n: 0, price: [], ppsf: [], dom: [], miles: [] }; }
  function featureOk(want, v) {
    if (want === 'yes') return v === 1;
    if (want === 'no') return v === 0;
    if (want === 'unknown') return v === null;
    return true;
  }
  function explore(d, f) {
    var lo = Math.max(PRICE_MIN, f.pmin === null ? PRICE_MIN : f.pmin);
    var hi = Math.min(PRICE_MAX, f.pmax === null ? PRICE_MAX : f.pmax);
    var campus = d.campus_names.map(newBucket), city = d.city_names.map(newBucket);
    var all = newBucket(), rows = [];
    function add(b, i) {
      b.n++;
      b.price.push(d.price[i]);
      if (d.sqft[i] !== null && d.sqft[i] > 0) b.ppsf.push(d.price[i] / d.sqft[i]);
      if (d.dom[i] !== null) b.dom.push(d.dom[i]);
      if (d.miles[i] !== null) b.miles.push(d.miles[i]);
    }
    for (var i = 0; i < d.rows; i++) {
      var p = d.price[i];
      if (p < lo || p > hi) continue;
      if (f.year !== null && d.year[i] !== f.year) continue;
      if (f.beds !== null && (f.beds >= 5 ? d.beds[i] < 5 : d.beds[i] !== f.beds)) continue;
      if (f.dmin !== null || f.dmax !== null) {
        var m = d.miles[i];
        if (m === null || (f.dmin !== null && m < f.dmin) || (f.dmax !== null && m > f.dmax)) continue;
      }
      if (f.bmin !== null || f.bmax !== null) {
        var b = d.built[i];
        if (b === null || (f.bmin !== null && b < f.bmin) || (f.bmax !== null && b > f.bmax)) continue;
      }
      if (!featureOk(f.garage, d.garage[i]) || !featureOk(f.basement, d.basement[i]) || !featureOk(f.fireplace, d.fireplace[i])) continue;
      add(campus[d.campus[i]], i);
      add(city[d.city[i]], i);
      if (f.loc && (f.loc.kind === 'campus' ? d.campus[i] : d.city[i]) !== f.loc.index) continue;
      add(all, i);
      rows.push(i);
    }
    return { rows: rows, all: all, campus: campus, city: city };
  }
  /* Median sale price, price per square foot, days on market and distance, with how many sales each used. */
  function summary(b) {
    return {
      n: b.n, price: median(b.price),
      ppsf: median(b.ppsf), ppsfN: b.ppsf.length,
      dom: median(b.dom), domN: b.dom.length,
      miles: median(b.miles)
    };
  }

  var api = { PRICE_MIN: PRICE_MIN, PRICE_MAX: PRICE_MAX, median: median, priceWindow: priceWindow,
              q7: q7, q8: q8, q9: q9, q10: q10, explore: explore, summary: summary };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Calc = api;
})(typeof window !== 'undefined' ? window : this);
