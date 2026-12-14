/* Q7 to Q10: the four questions that depend on settings a visitor chooses.
 *
 * Loads data/derived/sales_all.json (every sale) once, then recomputes each answer, chart and
 * table with js/compute.js whenever a control changes. Nothing here is a fixed number.
 * The settings are kept in the page address (?q7_beds=3&...), so a copied link restores them.
 *
 * Uses the helpers that js/report.js shares through window.ReportKit.
 */
(function () {
  'use strict';

  var K = window.ReportKit;
  var Calc = window.Calc;
  var el = K.el, usd = K.usd, fmtInt = K.fmtInt;
  /* "A and B", or "A, B, and C"; semicolons when the names themselves contain commas (cities). */
  function joinList(a) {
    if (a.length < 3) return a.join(' and ');
    var sep = a.some(function (s) { return s.indexOf(',') >= 0; }) ? '; ' : ', ';
    return a.slice(0, -1).join(sep) + sep + 'and ' + a[a.length - 1];
  }

  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var DEFAULTS = {
    q7_beds: '3',
    q8_min: '300000', q8_max: '500000',
    q9_city: 'Madison, WI', q9_year: '2025',
    q10_campus: 'University of Illinois Urbana-Champaign', q10_budget: '400000', q10_beds: '3'
  };
  var PRICE_NOTE = 'Prices outside $10,000 to $5,000,000 are never counted.';

  function byId(id) { return document.getElementById(id); }
  function words(n) { return ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'][n] || fmtInt.format(n); }
  function plural(n, one, many) { return n === 1 ? one : many; }
  function dec1(v) { return v.toFixed(1); }

  /* A number from an input, or null when it is blank or not a number. */
  function num(input) {
    var s = input.value.trim();
    if (s === '') return null;
    var v = Number(s);
    return isFinite(v) ? v : null;
  }

  // ---- settings in the page address -------------------------------------------------------
  var params = new URLSearchParams(location.search);
  function saveSettings() {
    var p = new URLSearchParams(location.search);
    Object.keys(DEFAULTS).forEach(function (k) {
      var input = byId(k.replace('_', '-'));
      if (input) p.set(k, input.value);
    });
    var q = p.toString();
    try { history.replaceState(null, '', location.pathname + (q ? '?' + q : '') + location.hash); } catch (e) { /* ignore */ }
  }

  // ---- shared drawing helpers ---------------------------------------------------------------
  function niceStep(max, ticks) {
    var rough = max / ticks;
    var pow = Math.pow(10, Math.floor(Math.log10(rough)));
    var n = rough / pow;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * pow;
  }
  function niceMax(max, step) { return Math.max(step, Math.ceil(max / step) * step); }

  function setStatus(id, text) {
    var n = byId(id);
    n.textContent = text || '';
    n.hidden = !text;
  }

  /* The empty state: a friendly message in place of the answer, chart and table. */
  function showEmpty(q, title, message) {
    byId(q + '-title').textContent = title;
    var ans = byId(q + '-answer');
    ans.textContent = '';
    ans.appendChild(el('p', 'q-empty', message));
    byId(q + '-chart').textContent = '';
    byId(q + '-chart').hidden = true;
    byId(q + '-tip').hidden = true;
    byId(q + '-table').textContent = '';
    byId(q + '-figure').hidden = true;
    byId(q + '-details').hidden = true;
  }
  function showFull(q) {
    byId(q + '-chart').hidden = false;
    byId(q + '-figure').hidden = false;
    byId(q + '-details').hidden = false;
  }

  /* Horizontal bars for the 18 cities: lowest value first, cities with no sales last. */
  function cityBars(q, result, o) {
    var chart = byId(q + '-chart');
    var rows = result.rows.slice().sort(function (a, b) {
      if ((a.n > 0) !== (b.n > 0)) return a.n > 0 ? -1 : 1;
      if (a.n === 0) return a.city < b.city ? -1 : 1;
      return a.median - b.median || (a.city < b.city ? -1 : 1);
    });
    var top = Math.max.apply(null, rows.filter(function (r) { return r.n > 0; }).map(function (r) { return r.median; }));
    var step = niceStep(top * 1.1, 4);
    var max = niceMax(top * 1.1, step);
    var finish = K.frame(chart, rows.length, max, step, o.tickFmt, o.axisTitle, 'City', 'Sales');
    var items = [];
    rows.forEach(function (r, i) {
      var isAns = result.winners.indexOf(r.city) >= 0;
      var row = el('div', 'hbar-row' + (isAns ? ' is-answer' : '') + (r.n === 0 ? ' is-empty' : ''));
      row.tabIndex = 0;
      row.setAttribute('aria-label', r.n ? r.city + ': ' + o.fmt(r.median) + ' from ' + fmtInt.format(r.n) + ' sales' : r.city + ': no sales');
      var label = el('div', 'hbar-label', r.city);
      var track = el('div', 'hbar-track');
      if (r.n > 0) {
        var p = r.median / max * 100;
        var bar = el('div', 'hbar-bar');
        bar.style.width = p + '%';
        var val = el('span', 'hbar-value' + (p > 80 ? ' inside' : ''), o.fmt(r.median));
        val.style.left = p + '%';
        track.appendChild(bar);
        track.appendChild(val);
        items.push({ row: row, anchor: bar, title: r.city,
                     lines: [[o.valueName, o.fmt(r.median)], ['Sales used', fmtInt.format(r.n)]] });
      } else {
        track.appendChild(el('span', 'hbar-none', 'No sales'));
      }
      var n = el('div', 'hbar-n', fmtInt.format(r.n));
      row.appendChild(label);
      row.appendChild(track);
      row.appendChild(n);
      chart.appendChild(row);
      label.style.gridRow = track.style.gridRow = n.style.gridRow = String(i + 2);
    });
    finish();
    K.attachTips(chart.parentNode, byId(q + '-tip'), items);
    return rows;
  }

  /* A column chart: months (Q9) or distance bins (Q10, touching bars with a median marker). */
  function columns(q, o) {
    var chart = byId(q + '-chart');
    chart.textContent = '';
    var step = niceStep(Math.max.apply(null, o.values) * 1.05 || 1, 4);
    step = Math.max(1, Math.ceil(step));
    var max = niceMax(Math.max.apply(null, o.values), step);

    var yAxis = el('div', 'cols-y');
    var plot = el('div', 'cols-plot' + (o.hist ? ' is-hist' : ''));
    for (var t = 0; t <= max; t += step) {
      var line = el('span', 'cols-grid');
      line.style.bottom = (t / max * 100) + '%';
      plot.appendChild(line);
      var tk = el('span', 'cols-tick', fmtInt.format(t));
      tk.style.bottom = (t / max * 100) + '%';
      yAxis.appendChild(tk);
    }
    var items = [];
    var bars = el('div', 'cols-bars');
    o.values.forEach(function (v, i) {
      var col = el('div', 'col' + (o.answer.indexOf(i) >= 0 ? ' is-answer' : ''));
      col.tabIndex = 0;
      col.setAttribute('aria-label', o.tip(i).title + ': ' + fmtInt.format(v) + ' sales');
      var bar = el('div', 'col-bar');
      bar.style.height = (v / max * 100) + '%';
      if (o.showValues) bar.appendChild(el('span', 'col-val', fmtInt.format(v)));
      col.appendChild(bar);
      bars.appendChild(col);
      items.push({ row: col, anchor: bar, title: o.tip(i).title, lines: o.tip(i).lines });
    });
    plot.appendChild(bars);
    if (o.marker) {
      var m = el('div', 'cols-marker');
      m.style.left = (o.marker.at * 100) + '%';
      var ml = el('span', 'cols-marker-label' + (o.marker.at > 0.6 ? ' is-left' : ''), o.marker.label);
      m.appendChild(ml);
      plot.appendChild(m);
    }
    var xAxis = el('div', 'cols-x');
    o.xLabels.forEach(function (l) {
      var s = el('span', 'cols-xlabel', l.text);
      if (l.at !== undefined) s.style.left = (l.at * 100) + '%';
      xAxis.appendChild(s);
    });
    if (!o.xLabels[0] || o.xLabels[0].at === undefined) xAxis.classList.add('is-even');
    var yTitle = el('div', 'cols-ytitle', o.yTitle);
    var xTitle = el('div', 'cols-xtitle', o.xTitle);
    chart.appendChild(yTitle);
    chart.appendChild(yAxis);
    chart.appendChild(plot);
    chart.appendChild(xAxis);
    chart.appendChild(xTitle);
    K.attachTips(chart.parentNode, byId(q + '-tip'), items);
  }

  // ---- Q7 -----------------------------------------------------------------------------------
  function drawQ7(d) {
    var input = byId('q7-beds');
    var beds = num(input);
    if (beds === null || beds !== Math.floor(beds)) {
      showEmpty('q7', 'Enter a whole number of bedrooms', 'Type a whole number of bedrooms, such as 3, to see the answer.');
      return;
    }
    var r = Calc.q7(d, beds);
    var bedText = beds + '-bedroom';
    var bedsText = beds + ' ' + plural(beds, 'bedroom', 'bedrooms');
    if (r.total === 0) {
      showEmpty('q7', 'No homes with ' + bedsText + ' sold in the price scope', 'No sales with exactly ' + bedsText + ' are priced from $10,000 to $5,000,000. Try a different number of bedrooms.');
      return;
    }
    showFull('q7');
    var withSales = r.rows.filter(function (x) { return x.n > 0; }).sort(function (a, b) { return a.median - b.median; });
    var none = r.rows.filter(function (x) { return x.n === 0; });
    var best = withSales[0], worst = withSales[withSales.length - 1];
    var winners = withSales.filter(function (x) { return r.winners.indexOf(x.city) >= 0; });
    var tie = winners.length > 1;
    byId('q7-title').textContent = joinList(r.winners) + (tie ? ' tie for' : ' has') + ' the lowest median sale price for ' + bedText + ' homes, at ' + usd(best.median);

    var ans = byId('q7-answer');
    ans.textContent = '';
    ans.appendChild(el('p', '', 'Among homes with exactly ' + bedsText + ' priced $10,000 to $5,000,000, ' + joinList(r.winners) + (tie ? ' have' : ' has') +
      ' the lowest median sale price, ' + usd(best.median) + (tie ? ' each' : '') + ', from ' + (tie ? joinList(winners.map(function (w) { return fmtInt.format(w.n); })) : fmtInt.format(best.n)) + ' ' + plural(best.n, 'sale', 'sales') + '.'));
    var ul = el('ul');
    if (withSales.length > 1) {
      ul.appendChild(el('li', '', worst.city + ' is the highest at ' + usd(worst.median) + ', ' + (worst.median / best.median).toFixed(1) + ' times the lowest.'));
    }
    ul.appendChild(el('li', '', words(withSales.length) + ' of ' + r.rows.length + ' cities have ' + bedText + ' sales (' + fmtInt.format(r.total) + ' in all)' +
      (none.length ? '; ' + joinList(none.map(function (x) { return x.city; })) + (none.length === 1 ? ' has' : ' have') + ' none.' : '.')));
    var thin = winners.filter(function (w) { return w.n < 30; });
    if (thin.length) {
      ul.appendChild(el('li', '', 'Take care: ' + joinList(thin.map(function (w) { return w.city; })) + ' rests on only ' + fmtInt.format(thin[0].n) + ' ' + plural(thin[0].n, 'sale', 'sales') + ', so a few homes could change the answer.'));
    }
    ans.appendChild(ul);

    var rows = cityBars('q7', r, { fmt: usd, tickFmt: K.tickUsd, axisTitle: 'Median sale price (USD)', valueName: 'Median sale price' });
    byId('q7-source').textContent = 'Source: College-town home sales dataset, version 1.0 (2026). Homes with exactly ' + bedsText + ', sales priced $10,000 to $5,000,000 inclusive (n = ' +
      fmtInt.format(r.total) + '). City is city and state together.';
    K.fillTable('q7-table', ['City', 'Median sale price', 'Sales'], rows.map(function (x) {
      return [x.city, x.n ? usd(x.median) : 'No sales', fmtInt.format(x.n)];
    }));
  }

  // ---- Q8 -----------------------------------------------------------------------------------
  function drawQ8(d) {
    var min = num(byId('q8-min')), max = num(byId('q8-max'));
    var note = byId('q8-note');
    if (min === null || max === null) {
      setStatus('q8-note', '');
      showEmpty('q8', 'Enter a minimum and a maximum price', 'Type a minimum and a maximum price to see the answer.');
      return;
    }
    var w = Calc.priceWindow(min, max);
    setStatus('q8-note', (min < Calc.PRICE_MIN || max > Calc.PRICE_MAX) ? PRICE_NOTE + (w.lo <= w.hi ? ' The range used is ' + usd(w.lo) + ' to ' + usd(w.hi) + '.' : '') : '');
    if (w.lo > w.hi) {
      showEmpty('q8', 'The minimum price is above the maximum', 'The minimum price is higher than the maximum, so no sale can match. Lower the minimum or raise the maximum.');
      return;
    }
    var r = Calc.q8(d, min, max);
    var rangeText = r.lo === r.hi ? 'at ' + usd(r.lo) : usd(r.lo) + ' to ' + usd(r.hi);
    if (r.total === 0) {
      showEmpty('q8', 'No sales with both dates are priced ' + rangeText, 'No sale priced ' + rangeText + ' has both a list date and a contract date. Try a wider price range.');
      return;
    }
    showFull('q8');
    var withSales = r.rows.filter(function (x) { return x.n > 0; }).sort(function (a, b) { return a.median - b.median; });
    var none = r.rows.filter(function (x) { return x.n === 0; });
    var best = withSales[0], worst = withSales[withSales.length - 1];
    var winners = withSales.filter(function (x) { return r.winners.indexOf(x.city) >= 0; });
    var tie = winners.length > 1;
    byId('q8-title').textContent = joinList(r.winners) + (tie ? ' tie for' : ' has') + ' the shortest median days on market for sales priced ' + rangeText + ', at ' + dec1(best.median) + ' days';

    var ans = byId('q8-answer');
    ans.textContent = '';
    ans.appendChild(el('p', '', 'For sales priced ' + rangeText + ', ' + joinList(r.winners) + (tie ? ' have' : ' has') + ' the shortest median days on market: ' + dec1(best.median) + ' days' +
      (tie ? ' each' : '') + ', from ' + (tie ? joinList(winners.map(function (x) { return fmtInt.format(x.n); })) : fmtInt.format(best.n)) + ' ' + plural(best.n, 'sale', 'sales') + '.'));
    var ul = el('ul');
    if (withSales.length > 1) {
      ul.appendChild(el('li', '', worst.city + ' is the slowest at ' + dec1(worst.median) + ' days (' + fmtInt.format(worst.n) + ' ' + plural(worst.n, 'sale', 'sales') + ').'));
    }
    ul.appendChild(el('li', '', fmtInt.format(r.total) + ' ' + plural(r.total, 'sale', 'sales') + ' in ' + withSales.length + ' ' + plural(withSales.length, 'city', 'cities') + ' were used' +
      (none.length ? '; ' + joinList(none.map(function (x) { return x.city; })) + (none.length === 1 ? ' has' : ' have') + ' none in this range.' : '.')));
    var thin = winners.filter(function (x) { return x.n < 30; });
    if (thin.length) {
      ul.appendChild(el('li', '', 'Take care: ' + joinList(thin.map(function (x) { return x.city; })) + ' rests on only ' + fmtInt.format(thin[0].n) + ' ' + plural(thin[0].n, 'sale', 'sales') + ', so a few sales could change the answer.'));
    }
    ul.appendChild(el('li', '', 'Days on market is the contract date minus the list date. A sale needs both dates to count; a blank date is not zero days.'));
    ans.appendChild(ul);

    var rows = cityBars('q8', r, { fmt: function (v) { return dec1(v) + ' days'; }, tickFmt: function (u) { return String(u); }, axisTitle: 'Median days on market', valueName: 'Median days on market' });
    byId('q8-source').textContent = 'Source: College-town home sales dataset, version 1.0 (2026). Sales priced ' + rangeText + ' inclusive with both a list date and a contract date (n = ' +
      fmtInt.format(r.total) + '). Days on market = contract date minus list date.';
    K.fillTable('q8-table', ['City', 'Median days on market', 'Sales used'], rows.map(function (x) {
      return [x.city, x.n ? dec1(x.median) : 'No sales', fmtInt.format(x.n)];
    }));
  }

  // ---- Q9 -----------------------------------------------------------------------------------
  function drawQ9(d) {
    var city = byId('q9-city').value, year = Number(byId('q9-year').value);
    var r = Calc.q9(d, city, year);
    var latest = Math.max.apply(null, d.year.filter(function (y) { return y !== null; }));
    setStatus('q9-note', year === latest ? 'The data was collected in March 2026, so ' + year + ' covers only part of the year.' : '');
    if (r.total === 0) {
      showEmpty('q9', 'No sales were recorded in ' + city + ' in ' + year, 'There are no sales with a sale date in ' + city + ' in ' + year + '. Try another year.');
      return;
    }
    showFull('q9');
    var peakNames = r.peakMonths.map(function (m) { return MONTHS[m - 1]; });
    var tie = peakNames.length > 1;
    byId('q9-title').textContent = joinList(peakNames) + (tie ? ' tie for' : ' was') + ' the ' + (tie ? 'most sales' : 'busiest month') + ' in ' + city + ' in ' + year + ', with ' + fmtInt.format(r.peak) + ' ' + plural(r.peak, 'sale', 'sales') + (tie ? ' each' : '');

    var ans = byId('q9-answer');
    ans.textContent = '';
    ans.appendChild(el('p', '', city + ' recorded ' + fmtInt.format(r.total) + ' ' + plural(r.total, 'sale', 'sales') + ' in ' + year + '. ' + joinList(peakNames) + (tie ? ' tie' : ' had') + ' the most' + (tie ? '' : ', ') +
      (tie ? ', ' : '') + fmtInt.format(r.peak) + (tie ? ' each' : '') + '.'));
    var ul = el('ul');
    var low = Math.min.apply(null, r.counts);
    var lowNames = [];
    r.counts.forEach(function (v, m) { if (v === low) lowNames.push(MONTHS[m]); });
    ul.appendChild(el('li', '', 'The fewest sales: ' + joinList(lowNames) + ' with ' + fmtInt.format(low) + (lowNames.length > 1 ? ' each' : '') + '. The busiest month is ' + (low > 0 ? (r.peak / low).toFixed(1) + ' times as busy' : 'busier than ' + words(lowNames.length).toLowerCase() + ' ' + plural(lowNames.length, 'month', 'months') + ' with no sales') + '.'));
    ul.appendChild(el('li', '', 'Every row with a sale date counts, with no price rule. The month comes from the sale date.'));
    ans.appendChild(ul);

    columns('q9', {
      values: r.counts, answer: r.peakMonths.map(function (m) { return m - 1; }), showValues: true,
      xLabels: MONTHS.map(function (m) { return { text: m.slice(0, 3) }; }),
      yTitle: 'Sales', xTitle: 'Month of sale, ' + year,
      tip: function (i) { return { title: MONTHS[i] + ' ' + year, lines: [['Sales', fmtInt.format(r.counts[i])], ['Share of the year', (r.counts[i] / r.total * 100).toFixed(1) + '%']] }; }
    });
    byId('q9-source').textContent = 'Source: College-town home sales dataset, version 1.0 (2026). All rows with a sale date in ' + city + ' in ' + year + ', with no price rule (n = ' + fmtInt.format(r.total) + ').';
    K.fillTable('q9-table', ['Month', 'Sales'], r.counts.map(function (v, i) { return [MONTHS[i], fmtInt.format(v)]; }));
  }

  // ---- Q10 ----------------------------------------------------------------------------------
  function drawQ10(d) {
    var campus = byId('q10-campus').value;
    var budget = num(byId('q10-budget')), minBeds = num(byId('q10-beds'));
    if (budget === null || minBeds === null || minBeds !== Math.floor(minBeds)) {
      setStatus('q10-note', '');
      showEmpty('q10', 'Enter a maximum budget and a minimum number of bedrooms', 'Type a maximum budget and a whole number of bedrooms to see the answer.');
      return;
    }
    setStatus('q10-note', budget > Calc.PRICE_MAX ? PRICE_NOTE + ' The budget used is ' + usd(Calc.PRICE_MAX) + '.' : (budget < Calc.PRICE_MIN ? PRICE_NOTE : ''));
    var r = Calc.q10(d, campus, budget, minBeds);
    var cond = 'sales at ' + campus + ' priced up to ' + usd(r.budget) + ' with at least ' + minBeds + ' ' + plural(minBeds, 'bedroom', 'bedrooms');
    if (r.n === 0) {
      showEmpty('q10', 'No sales meet these conditions', 'No ' + cond + ' fall within the price scope ($10,000 to $5,000,000). Try a higher budget or fewer bedrooms.');
      return;
    }
    showFull('q10');
    byId('q10-title').textContent = 'The median distance to campus is ' + dec1(r.median) + ' miles across ' + fmtInt.format(r.n) + ' ' + plural(r.n, 'sale', 'sales');
    var sorted = r.miles.slice().sort(function (a, b) { return a - b; });
    var within1 = r.miles.filter(function (m) { return m < 1; }).length;
    var ans = byId('q10-answer');
    ans.textContent = '';
    ans.appendChild(el('p', '', fmtInt.format(r.n) + ' ' + plural(r.n, 'sale meets', 'sales meet') + ' the conditions (' + cond + '). Their median distance to campus is ' + dec1(r.median) + ' miles.'));
    var ul = el('ul');
    ul.appendChild(el('li', '', 'Distances run from ' + dec1(sorted[0]) + ' to ' + dec1(sorted[sorted.length - 1]) + ' miles, in a straight line to the campus landmark.'));
    ul.appendChild(el('li', '', fmtInt.format(within1) + ' of the ' + fmtInt.format(r.n) + ' sales (' + (within1 / r.n * 100).toFixed(1) + '%) are closer than 1 mile.'));
    ans.appendChild(ul);

    var maxEdge = Math.max(2, Math.floor(sorted[sorted.length - 1]) + 1);
    var bins = [];
    for (var b = 0; b < maxEdge; b++) bins.push(0);
    r.miles.forEach(function (m) { bins[Math.min(Math.floor(m), maxEdge - 1)]++; });
    var every = maxEdge > 10 ? 2 : 1;
    var xl = [];
    for (var e = 0; e <= maxEdge; e += every) xl.push({ text: String(e), at: e / maxEdge });
    columns('q10', {
      values: bins, answer: [], showValues: false, hist: true, xLabels: xl,
      yTitle: 'Sales', xTitle: 'Miles to campus (1-mile groups)',
      marker: { at: r.median / maxEdge, label: 'Median ' + dec1(r.median) + ' mi' },
      tip: function (i) { return { title: i + ' to ' + (i + 1) + ' miles', lines: [['Sales', fmtInt.format(bins[i])], ['Share of matching sales', (bins[i] / r.n * 100).toFixed(1) + '%']] }; }
    });
    byId('q10-source').textContent = 'Source: College-town home sales dataset, version 1.0 (2026). ' + campus + ', sales priced $10,000 to ' + usd(r.budget) + ' inclusive with at least ' + minBeds + ' ' +
      plural(minBeds, 'bedroom', 'bedrooms') + ' (n = ' + fmtInt.format(r.n) + '). Distance is miles_to_campus. A bin includes its lower edge, so a home exactly 1 mile out is in the 1 to 2 mile group.';
    K.fillTable('q10-table', ['Miles to campus', 'Sales'], bins.map(function (v, i) { return [i + ' to ' + (i + 1), fmtInt.format(v)]; }));
  }

  // ---- wiring -------------------------------------------------------------------------------
  function fillSelect(select, values, labelOf) {
    select.textContent = '';
    values.forEach(function (v) {
      var o = el('option', '', labelOf ? labelOf(v) : v);
      o.value = v;
      select.appendChild(o);
    });
  }

  function start(d) {
    var years = Array.from(new Set(d.year.filter(function (y) { return y !== null; }))).sort(function (a, b) { return a - b; });
    fillSelect(byId('q9-city'), d.city_names);
    fillSelect(byId('q9-year'), years.map(String));
    fillSelect(byId('q10-campus'), d.campus_names);

    // Apply the saved settings (from the page address) or the defaults.
    Object.keys(DEFAULTS).forEach(function (k) {
      var input = byId(k.replace('_', '-'));
      var v = params.has(k) ? params.get(k) : DEFAULTS[k];
      if (input.tagName === 'SELECT') {
        var ok = Array.prototype.some.call(input.options, function (o) { return o.value === v; });
        input.value = ok ? v : DEFAULTS[k];
      } else {
        input.value = v;
      }
    });

    var draws = { q7: drawQ7, q8: drawQ8, q9: drawQ9, q10: drawQ10 };
    var timer;
    function redraw(q) {
      draws[q](d);
      saveSettings();
    }
    Object.keys(draws).forEach(function (q) {
      var form = byId(q + '-controls');
      Array.prototype.forEach.call(form.querySelectorAll('input, select'), function (c) {
        c.disabled = false;
        c.addEventListener('input', function () {
          clearTimeout(timer);
          timer = setTimeout(function () { redraw(q); }, c.tagName === 'SELECT' ? 0 : 120);
        });
      });
      redraw(q);
    });
    window.__interactiveReady = true;
  }

  // Shared with js/explore.js
  K.niceStep = niceStep; K.niceMax = niceMax; K.columns = columns; K.joinList = joinList;

  fetch('data/derived/sales_all.json')
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(start)
    .catch(function () {
      ['q7', 'q8', 'q9', 'q10'].forEach(function (q) {
        byId(q + '-title').textContent = 'The ' + q.toUpperCase() + ' answer could not be loaded. Please refresh the page.';
      });
    });
})();
