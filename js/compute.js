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

  var api = { PRICE_MIN: PRICE_MIN, PRICE_MAX: PRICE_MAX, median: median, priceWindow: priceWindow,
              q7: q7, q8: q8, q9: q9, q10: q10 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Calc = api;
})(typeof window !== 'undefined' ? window : this);
