/* The case study report: one section per question (Q1 to Q10).
 *
 * Q1 reads data/derived/report_q1.json, made by scripts/build_report_data.py from
 * the full CSV, and draws a sorted horizontal bar chart. Every number on the page
 * comes from that file; nothing is typed in here.
 */
(function () {
  'use strict';

  var fmtInt = new Intl.NumberFormat('en-US');
  var fmtUsd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function usd(v) { return fmtUsd.format(Math.round(v)); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function joinList(a) {
    return a.length < 3 ? a.join(' and ') : a.slice(0, -1).join(', ') + ', and ' + a[a.length - 1];
  }

  function pct(v) { return v.toFixed(1) + '%'; }

  /* A tooltip in the distance chart's style. `rows` is [{row, anchor, title, lines:[[k,v]]}]. */
  function attachTips(figure, tip, items) {
    function show(item) {
      tip.textContent = '';
      tip.appendChild(el('div', 'tip-title', item.title));
      item.lines.forEach(function (r) {
        var d = el('div', 'tip-row');
        d.appendChild(el('span', '', r[0]));
        d.appendChild(el('strong', '', r[1]));
        tip.appendChild(d);
      });
      tip.hidden = false;
      var f = figure.getBoundingClientRect();
      var r = item.anchor.getBoundingClientRect();
      tip.style.left = Math.max(80, Math.min(r.right - f.left, f.width - 80)) + 'px';
      tip.style.top = (r.top - f.top - 6) + 'px';
    }
    items.forEach(function (item) {
      item.row.addEventListener('mouseenter', function () { show(item); });
      item.row.addEventListener('focus', function () { show(item); });
      item.row.addEventListener('click', function () { show(item); });
      item.row.addEventListener('mouseleave', function () { tip.hidden = true; });
      item.row.addEventListener('blur', function () { tip.hidden = true; });
    });
  }

  function fillTable(id, headers, rows) {
    var table = el('table');
    var hr = el('tr');
    headers.forEach(function (h) { hr.appendChild(el('th', '', h)); });
    table.appendChild(el('thead')).appendChild(hr);
    var tbody = el('tbody');
    rows.forEach(function (r) {
      var tr = el('tr');
      r.forEach(function (cell, i) {
        if (i === 0) tr.appendChild(el('th', '', cell)).scope = 'row';
        else tr.appendChild(el('td', '', cell));
      });
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    table.style.minWidth = '0';
    var wrap = document.getElementById(id);
    wrap.textContent = '';
    wrap.appendChild(table);
  }

  /* The plot area shared by both charts: gridlines, tick labels and axis titles. */
  function frame(chart, nRows, max, step, tickFmt, axisTitle, yTitle, thirdTitle, min) {
    min = min || 0;
    var span = max - min;
    chart.textContent = '';
    chart.style.setProperty('--rows', nRows);
    var head = el('div', 'hbar-axis-y', yTitle);
    head.style.gridRow = '1';
    chart.appendChild(head);
    if (thirdTitle) {
      var h3 = el('div', 'hbar-axis-y hbar-col3', thirdTitle);
      h3.style.gridRow = '1';
      chart.appendChild(h3);
    }
    var grid = el('div', 'hbar-grid');
    for (var t = min; t <= max; t += step) {
      var line = el('span');
      line.style.left = ((t - min) / span * 100) + '%';
      if (t === 0) line.style.borderLeftColor = 'var(--line-strong)';
      grid.appendChild(line);
    }
    chart.appendChild(grid);
    return function finish() {
      var ticks = el('div', 'hbar-ticks');
      for (var u = min; u <= max; u += step) {
        var tk = el('span', '', tickFmt(u));
        tk.style.left = ((u - min) / span * 100) + '%';
        ticks.appendChild(tk);
      }
      ticks.style.gridRow = String(nRows + 2);
      chart.appendChild(ticks);
      var ax = el('div', 'hbar-axis-x', axisTitle);
      ax.style.gridRow = String(nRows + 3);
      chart.appendChild(ax);
      // On a narrow screen a value label past the end of a long bar can run into the next column; move it inside.
      chart.querySelectorAll('.hbar-value:not(.inside)').forEach(function (v) {
        var track = v.parentNode.getBoundingClientRect();
        if (track.width > 0 && v.getBoundingClientRect().right > track.right - 6) v.classList.add('inside');
      });
    };
  }
  function tickUsd(u) {
    return u === 0 ? '$0' : u >= 1000000 ? '$' + (u / 1000000) + 'M' : '$' + (u / 1000) + 'K';
  }

  function q1(data) {
    var cities = data.cities;                       // already sorted, highest first
    var winners = data.winners;
    var top = cities[0];
    var second = cities.filter(function (c) { return winners.indexOf(c.city) < 0; })[0];
    var low = cities[cities.length - 1];
    var many = winners.length > 1;

    document.getElementById('q1-title').textContent =
      joinList(winners) + (many ? ' tie for' : ' has') + ' the highest median sale price, at ' + usd(top.median);

    var ans = document.getElementById('q1-answer');
    ans.textContent = '';
    ans.appendChild(el('p', '', joinList(winners) + (many ? ' have' : ' has') + ' the highest median sale price of the ' +
      cities.length + ' cities, at ' + usd(top.median) + ' across ' + fmtInt.format(top.sales) + ' sales.'));
    var ul = el('ul');
    var gap = top.median - second.median;
    ul.appendChild(el('li', '', second.city + ' is next at ' + usd(second.median) + ', only ' + usd(gap) + ' (' +
      (gap / second.median * 100).toFixed(1) + '%) lower, but it rests on just ' + fmtInt.format(second.sales) +
      ' sales against ' + fmtInt.format(top.sales) + ' for ' + top.city + '.'));
    ul.appendChild(el('li', '', 'The spread is wide: the highest median is ' + (top.median / low.median).toFixed(1) +
      ' times the lowest, ' + low.city + ' at ' + usd(low.median) + '.'));
    ans.appendChild(ul);

    // Chart
    var max = 1000000;
    var chart = document.getElementById('q1-chart');
    var finish = frame(chart, cities.length, max, 250000, tickUsd, 'Median sale price (USD)', 'City');
    var items = [];
    cities.forEach(function (c, i) {
      var isAns = winners.indexOf(c.city) >= 0;
      var row = el('div', 'hbar-row' + (isAns ? ' is-answer' : ''));
      row.tabIndex = 0;
      row.setAttribute('aria-label', c.city + ': median ' + usd(c.median) + ' from ' + fmtInt.format(c.sales) + ' sales');
      var label = el('div', 'hbar-label', c.city);
      var track = el('div', 'hbar-track');
      var p = Math.min(c.median / max, 1) * 100;
      var bar = el('div', 'hbar-bar');
      bar.style.width = p + '%';
      var val = el('span', 'hbar-value' + (p > 82 ? ' inside' : ''), usd(c.median));
      val.style.left = p + '%';
      track.appendChild(bar);
      track.appendChild(val);
      row.appendChild(label);
      row.appendChild(track);
      chart.appendChild(row);
      label.style.gridRow = track.style.gridRow = String(i + 2);
      items.push({ row: row, anchor: bar, title: c.city,
                   lines: [['Median sale price', usd(c.median)], ['Sales', fmtInt.format(c.sales)]] });
    });
    finish();
    attachTips(chart.parentNode, document.getElementById('q1-tip'), items);

    document.getElementById('q1-source').textContent =
      'Source: College-town home sales dataset, version 1.0 (2026). Sales priced $10,000 to $5,000,000 inclusive ' +
      '(n = ' + fmtInt.format(data.rows_used) + ' of ' + fmtInt.format(data.rows_total) + '). City is city and state together. ' +
      'The median is the middle price: half of sales cost less, half more.';

    fillTable('q1-table', ['City', 'Median sale price', 'Sales'], cities.map(function (c) {
      return [c.city, usd(c.median), fmtInt.format(c.sales)];
    }));
  }

  function q2(data) {
    var cities = data.cities;                       // sorted by gap, largest first
    var winners = data.winners;
    var top = cities[0];
    var next = cities.filter(function (c) { return winners.indexOf(c.city) < 0; })[0];
    var many = winners.length > 1;

    document.getElementById('q2-title').textContent =
      joinList(winners) + (many ? ' tie for' : ' has') + ' the largest gap between mean and median, at ' + pct(top.gap_pct);

    var ans = document.getElementById('q2-answer');
    ans.textContent = '';
    ans.appendChild(el('p', '', top.city + '\u2019s mean sale price (' + usd(top.mean) + ') is ' + pct(top.gap_pct) +
      ' above its median (' + usd(top.median) + '), the largest gap of the ' + cities.length + ' cities.'));
    var ul = el('ul');
    var drop = top.mean - top.mean_without_top;
    ul.appendChild(el('li', '', 'A few extreme sales cause the gap. ' + top.city + ' has one sale at ' + usd(top.max_price) + ', ' +
      Math.round(top.max_price / top.median) + ' times its median, and ' + fmtInt.format(top.sales_over_max) +
      ' sales above $5,000,000 in all. That one sale alone adds ' + usd(drop) + ' to the mean, because the mean counts every dollar while the median only counts the middle sale.'));
    ul.appendChild(el('li', '', 'With the $10,000 to $5,000,000 price rule, the mean falls to ' + usd(top.mean_in_scope) +
      '. ' + next.city + ' is next, at ' + pct(next.gap_pct) + '.'));
    ans.appendChild(ul);

    var max = 1200000;
    var chart = document.getElementById('q2-chart');
    var finish = frame(chart, cities.length, max, 300000, tickUsd, 'Sale price (USD)', 'City', 'Gap');
    var items = [];
    cities.forEach(function (c, i) {
      var isAns = winners.indexOf(c.city) >= 0;
      var row = el('div', 'hbar-row' + (isAns ? ' is-answer' : ''));
      row.tabIndex = 0;
      row.setAttribute('aria-label', c.city + ': median ' + usd(c.median) + ', mean ' + usd(c.mean) + ', gap ' + pct(c.gap_pct));
      var label = el('div', 'hbar-label', c.city);
      var track = el('div', 'hbar-track');
      var lo = c.median / max * 100, hi = c.mean / max * 100;
      var link = el('div', 'db-link');
      link.style.left = lo + '%';
      link.style.width = (hi - lo) + '%';
      var dm = el('div', 'db-median');
      dm.style.left = lo + '%';
      var dn = el('div', 'db-mean');
      dn.style.left = hi + '%';
      var vl = el('span', 'db-val db-val-left', usd(c.median));
      vl.style.left = lo + '%';
      var vr = el('span', 'db-val db-val-right', usd(c.mean));
      vr.style.left = hi + '%';
      [link, dm, dn, vl, vr].forEach(function (n) { track.appendChild(n); });
      var gap = el('div', 'db-gap', pct(c.gap_pct));
      row.appendChild(label);
      row.appendChild(track);
      row.appendChild(gap);
      chart.appendChild(row);
      label.style.gridRow = track.style.gridRow = gap.style.gridRow = String(i + 2);
      items.push({ row: row, anchor: dn, title: c.city,
                   lines: [['Median', usd(c.median)], ['Mean', usd(c.mean)], ['Gap', pct(c.gap_pct)],
                           ['Highest sale', usd(c.max_price)], ['Sales', fmtInt.format(c.sales)]] });
    });
    finish();
    attachTips(chart.parentNode, document.getElementById('q2-tip'), items);

    document.getElementById('q2-source').textContent =
      'Source: College-town home sales dataset, version 1.0 (2026). All rows, with no price rule (n = ' +
      fmtInt.format(data.rows_used) + '). City is city and state together. Gap = (mean \u2212 median) \u00f7 median.';

    fillTable('q2-table', ['City', 'Mean', 'Median', 'Gap', 'Highest sale', 'Sales'], cities.map(function (c) {
      return [c.city, usd(c.mean), usd(c.median), pct(c.gap_pct), usd(c.max_price), fmtInt.format(c.sales)];
    }));
  }

  function q3(data) {
    var cities = data.cities;                      // sorted by rank with all rows
    var movers = cities.filter(function (c) { return c.places_gained !== 0; });
    function ord(n) { var v = n % 100; return n + (v >= 11 && v <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'); }
    function places(n) { return Math.abs(n) + (Math.abs(n) === 1 ? ' place' : ' places'); }
    function moveText(c) { return c.places_gained > 0 ? 'up ' + places(c.places_gained) : 'down ' + places(c.places_gained); }
    var nWords = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
    var count = movers.length;

    document.getElementById('q3-title').textContent = count === 0
      ? 'No city changes rank when sales outside the price rule are removed'
      : (nWords[count] || count) + (count === 1 ? ' city changes' : ' cities change') + ' rank, led by ' +
        movers.slice().sort(function (a, b) { return Math.abs(b.places_gained) - Math.abs(a.places_gained); })[0].city;

    var ans = document.getElementById('q3-answer');
    ans.textContent = '';
    ans.appendChild(el('p', '', (nWords[count] || count) + ' of ' + cities.length + ' cities change rank when the ranking moves from all rows to sales priced $10,000 to $5,000,000: ' +
      joinList(movers.map(function (c) { return c.city + ' (' + ord(c.rank_all) + ' to ' + ord(c.rank_scope) + ', ' + moveText(c) + ')'; })) +
      '. The other ' + (cities.length - count) + ' keep their rank.'));
    var ul = el('ul');
    var big = movers.slice().sort(function (a, b) { return Math.abs(b.places_gained) - Math.abs(a.places_gained); })[0];
    if (big) {
      var passed = cities.filter(function (c) { return c !== big && big.places_gained < 0 && c.rank_scope < big.rank_scope && c.rank_all > big.rank_all; });
      ul.appendChild(el('li', '', big.city + '\u2019s mean falls from ' + usd(big.mean_all) + ' to ' + usd(big.mean_scope) + ' (' + usd(big.mean_all - big.mean_scope) +
        ') once its extreme sales are removed' + (passed.length ? ', which drops it below ' + joinList(passed.map(function (c) { return c.city + ' (' + usd(c.mean_scope) + ')'; })) : '') + '.'));
    }
    ul.appendChild(el('li', '', 'The rule removes ' + fmtInt.format(data.rows_all - data.rows_scope) + ' of ' + fmtInt.format(data.rows_all) + ' sales (' +
      fmtInt.format(data.removed_low) + ' under $10,000 and ' + fmtInt.format(data.removed_high) + ' over $5,000,000). Several other means move too, but not enough to change a rank.'));
    ans.appendChild(ul);

    // Slope chart: left labels, lines in the middle, right labels
    var chart = document.getElementById('q3-chart');
    chart.textContent = '';
    chart.style.setProperty('--n', cities.length);
    var byScope = cities.slice().sort(function (a, b) { return a.rank_scope - b.rank_scope || (a.city < b.city ? -1 : 1); });
    var hL = el('div', 'slope-head slope-head-left'); hL.appendChild(el('strong', '', 'All rows')); hL.appendChild(el('span', '', 'Mean, no price rule'));
    var hM = el('div', 'slope-head');
    var hR = el('div', 'slope-head slope-head-right'); hR.appendChild(el('strong', '', 'Price rule')); hR.appendChild(el('span', '', 'Sales $10,000 to $5,000,000'));
    [hL, hM, hR].forEach(function (n) { chart.appendChild(n); });

    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'slope-lines');
    svg.setAttribute('viewBox', '0 0 100 ' + cities.length);
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    var lines = {};
    cities.forEach(function (c) {
      var ln = document.createElementNS(NS, 'line');
      ln.setAttribute('x1', 0); ln.setAttribute('x2', 100);
      ln.setAttribute('y1', c.rank_all - 0.5); ln.setAttribute('y2', c.rank_scope - 0.5);
      ln.setAttribute('class', 'slope-line' + (c.places_gained !== 0 ? ' is-answer' : ''));
      lines[c.city] = ln;
    });
    // quiet lines first so highlighted ones sit on top
    cities.filter(function (c) { return c.places_gained === 0; }).forEach(function (c) { svg.appendChild(lines[c.city]); });
    cities.filter(function (c) { return c.places_gained !== 0; }).forEach(function (c) { svg.appendChild(lines[c.city]); });

    var left = el('ul', 'slope-list slope-left');
    var right = el('ul', 'slope-list slope-right');
    var items = [], byCity = {};
    function tipLines(c) {
      return [['Rank, all rows', ord(c.rank_all) + ' (' + usd(c.mean_all) + ')'],
              ['Rank, price rule', ord(c.rank_scope) + ' (' + usd(c.mean_scope) + ')'],
              ['Change', c.places_gained === 0 ? 'No change' : moveText(c)],
              ['Sales', fmtInt.format(c.sales_all) + ' / ' + fmtInt.format(c.sales_scope)]];
    }
    function label(c, side) {
      var li = el('li', 'slope-item' + (c.places_gained !== 0 ? ' is-answer' : ''));
      li.tabIndex = 0;
      var rank = side === 'left' ? c.rank_all : c.rank_scope;
      var mean = side === 'left' ? c.mean_all : c.mean_scope;
      li.setAttribute('aria-label', c.city + ': rank ' + c.rank_all + ' with all rows, rank ' + c.rank_scope + ' with the price rule');
      li.appendChild(el('span', 'slope-rank', String(rank)));
      li.appendChild(el('span', 'slope-city', c.city));
      li.appendChild(el('span', 'slope-mean', usd(mean)));
      if (side === 'right' && c.places_gained !== 0) li.appendChild(el('span', 'slope-move', (c.places_gained > 0 ? '+' : '\u2212') + Math.abs(c.places_gained)));
      (byCity[c.city] = byCity[c.city] || []).push(li);
      items.push({ row: li, anchor: li, title: c.city, lines: tipLines(c) });
      return li;
    }
    cities.forEach(function (c) { left.appendChild(label(c, 'left')); });
    byScope.forEach(function (c) { right.appendChild(label(c, 'right')); });
    chart.appendChild(left);
    var mid = el('div', 'slope-mid');
    mid.appendChild(svg);
    chart.appendChild(mid);
    chart.appendChild(right);

    function hot(city, on) {
      (byCity[city] || []).forEach(function (n) { n.classList.toggle('is-hot', on); });
      lines[city].classList.toggle('is-hot', on);
    }
    cities.forEach(function (c) {
      (byCity[c.city] || []).forEach(function (n) {
        ['mouseenter', 'focus'].forEach(function (ev) { n.addEventListener(ev, function () { hot(c.city, true); }); });
        ['mouseleave', 'blur'].forEach(function (ev) { n.addEventListener(ev, function () { hot(c.city, false); }); });
      });
    });
    attachTips(chart.parentNode, document.getElementById('q3-tip'), items);

    document.getElementById('q3-source').textContent =
      'Source: College-town home sales dataset, version 1.0 (2026). Left: all ' + fmtInt.format(data.rows_all) + ' rows. Right: sales priced $10,000 to $5,000,000 inclusive (n = ' +
      fmtInt.format(data.rows_scope) + '). City is city and state together. Rank 1 is the highest mean.';

    fillTable('q3-table', ['City', 'Rank, all rows', 'Mean, all rows', 'Rank, price rule', 'Mean, price rule', 'Change'], cities.map(function (c) {
      return [c.city, String(c.rank_all), usd(c.mean_all), String(c.rank_scope), usd(c.mean_scope), c.places_gained === 0 ? 'No change' : moveText(c)];
    }));
  }

  function q4(data) {
    var rows = data.campuses;                       // sorted by change, largest increase first
    var winners = data.largest_increase;
    var falls = rows.filter(function (c) { return c.pct_change < 0; });
    var rises = rows.filter(function (c) { return c.pct_change >= 0; });
    function sgn(v) { return (v > 0 ? '+' : v < 0 ? '\u2212' : '') + Math.abs(v).toFixed(1) + '%'; }
    function nm(c) { return c.short; }
    var top = rows[0];
    var small = rows.slice().sort(function (a, b) { return Math.min(a.sales_2024, a.sales_2025) - Math.min(b.sales_2024, b.sales_2025); })[0];

    document.getElementById('q4-title').textContent =
      joinList(rows.filter(function (c) { return winners.indexOf(c.campus) >= 0; }).map(nm)) +
      (winners.length > 1 ? ' tie for' : ' has') + ' the largest increase in median sale price, at ' + sgn(top.pct_change);

    var ans = document.getElementById('q4-answer');
    ans.textContent = '';
    ans.appendChild(el('p', '', nm(top) + ' rose ' + pct(top.pct_change) + ' from 2024 to 2025, the largest increase of the ' + rows.length +
      ' campus areas (median ' + usd(top.median_2024) + ' to ' + usd(top.median_2025) + '). ' +
      (falls.length ? (['No', 'One', 'Two', 'Three', 'Four', 'Five'][falls.length] || falls.length) + ' campus area' + (falls.length === 1 ? ' fell' : 's fell') + ': ' +
        joinList(falls.slice().reverse().map(function (c) { return nm(c) + ' (' + sgn(c.pct_change) + ', ' + usd(c.median_2024) + ' to ' + usd(c.median_2025) + ')'; })) + '.'
        : 'No campus area fell.')));
    var ul = el('ul');
    ul.appendChild(el('li', '', 'The other ' + (rises.length - 1) + ' campus areas rose between ' + pct(rises[rises.length - 1].pct_change) + ' (' + nm(rises[rises.length - 1]) + ') and ' + pct(rises[1].pct_change) + ' (' + nm(rises[1]) + ').'));
    ul.appendChild(el('li', '', 'Change is (2025 median \u2212 2024 median) \u00f7 2024 median. The thinnest comparison is ' + nm(small) + ', with ' +
      fmtInt.format(small.sales_2024) + ' sales in 2024 and ' + fmtInt.format(small.sales_2025) + ' in 2025, so its change moves more with a few sales.'));
    ans.appendChild(ul);

    var chart = document.getElementById('q4-chart');
    var lo = -6, hi = 9;
    var finish = frame(chart, rows.length, hi, 3, function (u) { return u === 0 ? '0%' : (u > 0 ? '+' : '\u2212') + Math.abs(u) + '%'; },
      'Change in median sale price, 2024 to 2025', 'Campus area', null, lo);
    var items = [];
    rows.forEach(function (c, i) {
      var isUp = winners.indexOf(c.campus) >= 0, isDown = c.pct_change < 0;
      var row = el('div', 'hbar-row' + (isUp ? ' is-answer' : '') + (isDown ? ' is-down' : ''));
      row.tabIndex = 0;
      row.setAttribute('aria-label', c.short + ': ' + sgn(c.pct_change) + ', median ' + usd(c.median_2024) + ' in 2024 and ' + usd(c.median_2025) + ' in 2025');
      var label = el('div', 'hbar-label', c.short);
      var track = el('div', 'hbar-track');
      var zero = (0 - lo) / (hi - lo) * 100, end = (c.pct_change - lo) / (hi - lo) * 100;
      var bar = el('div', 'hbar-bar');
      bar.style.left = Math.min(zero, end) + '%';
      bar.style.width = Math.abs(end - zero) + '%';
      bar.style.borderRadius = c.pct_change >= 0 ? '0 3px 3px 0' : '3px 0 0 3px';
      var neg = c.pct_change < 0;
      var inside = end > 80 || end < 20;
      var val = el('span', 'hbar-value' + (inside ? ' inside' : ''), sgn(c.pct_change));
      if (neg) {
        val.style.left = end + '%';
        val.style.transform = inside ? 'translateY(-50%)' : 'translate(-100%, -50%)';
        val.style.margin = inside ? '0 0 0 0.5rem' : '0 0.375rem 0 0';
      } else {
        val.style.left = end + '%';
      }
      track.appendChild(bar);
      track.appendChild(val);
      row.appendChild(label);
      row.appendChild(track);
      chart.appendChild(row);
      label.style.gridRow = track.style.gridRow = String(i + 2);
      items.push({ row: row, anchor: bar, title: c.campus,
                   lines: [['Median, 2024', usd(c.median_2024)], ['Median, 2025', usd(c.median_2025)], ['Change', sgn(c.pct_change)],
                           ['Sales, 2024 / 2025', fmtInt.format(c.sales_2024) + ' / ' + fmtInt.format(c.sales_2025)]] });
    });
    finish();
    attachTips(chart.parentNode, document.getElementById('q4-tip'), items);

    document.getElementById('q4-source').textContent =
      'Source: College-town home sales dataset, version 1.0 (2026). Sales priced $10,000 to $5,000,000 inclusive, closed in 2024 or 2025 (n = ' +
      fmtInt.format(data.rows_used) + '). Campus area is the nearest campus. Year comes from the sale date.';

    fillTable('q4-table', ['Campus area', 'Median, 2024', 'Median, 2025', 'Change', 'Sales, 2024', 'Sales, 2025'], rows.map(function (c) {
      return [c.campus, usd(c.median_2024), usd(c.median_2025), sgn(c.pct_change), fmtInt.format(c.sales_2024), fmtInt.format(c.sales_2025)];
    }));
  }

  function q5(data) {
    var rows = data.campuses.slice().reverse();     // slowest first; ties keep a fixed order
    var byName = {};
    rows.forEach(function (c) { byName[c.campus] = c; });
    var slow = data.slowest.map(function (n) { return byName[n]; });
    var fast = data.fastest.map(function (n) { return byName[n]; });
    function days(v) { return v.toFixed(1) + ' days'; }
    function nm(c) { return c.short; }
    var many = fast.length > 1;

    document.getElementById('q5-title').textContent = joinList(slow.map(nm)) + ' is the slowest campus area at ' + days(slow[0].median) +
      ' median days on market; ' + (many ? joinList(fast.map(nm)) + ' tie for the fastest' : nm(fast[0]) + ' is the fastest') + ' at ' + days(fast[0].median);

    var ans = document.getElementById('q5-answer');
    ans.textContent = '';
    ans.appendChild(el('p', '', joinList(slow.map(nm)) + ' is the slowest campus area, with a median of ' + days(slow[0].median) + ' from listing to contract (' +
      fmtInt.format(slow[0].sales) + ' sales). ' + (many ? (['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'][fast.length] || fast.length) + ' campus areas tie for the fastest at ' + days(fast[0].median) + ': ' + joinList(fast.map(nm)) + '.'
        : nm(fast[0]) + ' is the fastest at ' + days(fast[0].median) + ' (' + fmtInt.format(fast[0].sales) + ' sales).')));
    var ul = el('ul');
    // split the campus areas at the biggest jump between neighbouring medians
    var asc = data.campuses;
    var cut = 1, jump = 0;
    for (var k = 1; k < asc.length; k++) {
      if (asc[k].median - asc[k - 1].median > jump) { jump = asc[k].median - asc[k - 1].median; cut = k; }
    }
    var slowGroup = asc.slice(cut).reverse();
    ul.appendChild(el('li', '', 'The campus areas split into two groups. ' + (['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'][slowGroup.length] || slowGroup.length) +
      ' sit well above the rest: ' + joinList(slowGroup.map(function (c) { return nm(c) + ' (' + days(c.median) + ')'; })) + '. The other ' + cut + ' range from ' +
      days(asc[0].median) + ' to ' + days(asc[cut - 1].median) + '.'));
    var longest = asc.slice().sort(function (a, b) { return b.max - a.max; })[0];
    var sameDay = asc.reduce(function (t, c) { return t + c.same_day; }, 0);
    ul.appendChild(el('li', '', 'Every campus area has a long tail: the longest wait was ' + fmtInt.format(longest.max) + ' days (' + nm(longest) + '), and ' +
      fmtInt.format(sameDay) + ' sales went under contract the day they were listed. That is why the median, not the mean, is used.'));
    ul.appendChild(el('li', '', 'Only sales with both a list date and a contract date count: ' + fmtInt.format(data.rows_used) + ' of ' + fmtInt.format(data.rows_valid_price) +
      ' sales in the price scope. A blank date is left out, not treated as zero days.'));
    ans.appendChild(ul);

    var AX = 200;
    var chart = document.getElementById('q5-chart');
    var finish = frame(chart, rows.length, AX, 50, function (u) { return String(u); }, 'Days from listing to contract (axis cut at ' + AX + ' days)', 'Campus area', 'Median');
    var items = [];
    rows.forEach(function (c, i) {
      var isSlow = data.slowest.indexOf(c.campus) >= 0, isFast = data.fastest.indexOf(c.campus) >= 0;
      var row = el('div', 'hbar-row' + (isSlow ? ' is-answer' : '') + (isFast ? ' is-fast' : ''));
      row.tabIndex = 0;
      row.setAttribute('aria-label', c.short + ': median ' + days(c.median) + ', middle half ' + c.q1.toFixed(1) + ' to ' + c.q3.toFixed(1) + ' days, ' + fmtInt.format(c.sales) + ' sales');
      var label = el('div', 'hbar-label', c.short);
      var track = el('div', 'hbar-track');
      function pos(v) { return Math.min(v, AX) / AX * 100; }
      var wh = el('div', 'bp-whisker');
      wh.style.left = pos(c.whisker_lo) + '%';
      wh.style.width = (pos(c.whisker_hi) - pos(c.whisker_lo)) + '%';
      track.appendChild(wh);
      var cap = el('div', 'bp-cap');
      cap.style.left = pos(c.whisker_hi) + '%';
      track.appendChild(cap);
      var beyond = 0;
      c.outliers.forEach(function (o) {
        if (o > AX) { beyond++; return; }
        var dot = el('div', 'bp-dot');
        dot.style.left = pos(o) + '%';
        track.appendChild(dot);
      });
      var box = el('div', 'bp-box');
      box.style.left = pos(c.q1) + '%';
      box.style.width = Math.max(pos(c.q3) - pos(c.q1), 0.4) + '%';
      var med = el('div', 'bp-median');
      med.style.left = pos(c.median) + '%';
      track.appendChild(box);
      track.appendChild(med);
      var val = el('div', 'db-gap', c.median.toFixed(1));
      row.appendChild(label);
      row.appendChild(track);
      row.appendChild(val);
      chart.appendChild(row);
      label.style.gridRow = track.style.gridRow = val.style.gridRow = String(i + 2);
      items.push({ row: row, anchor: box, title: c.campus,
                   lines: [['Median', days(c.median)], ['Middle half', c.q1.toFixed(1) + ' to ' + c.q3.toFixed(1) + ' days'],
                           ['Whiskers', c.whisker_lo.toFixed(1) + ' to ' + c.whisker_hi.toFixed(1) + ' days'],
                           ['Longest', fmtInt.format(c.max) + ' days'], ['Beyond the axis', fmtInt.format(beyond) + ' sales'],
                           ['Sales used', fmtInt.format(c.sales)]] });
    });
    finish();
    attachTips(chart.parentNode, document.getElementById('q5-tip'), items);

    document.getElementById('q5-source').textContent =
      'Source: College-town home sales dataset, version 1.0 (2026). Sales priced $10,000 to $5,000,000 inclusive with both a list date and a contract date (n = ' +
      fmtInt.format(data.rows_used) + '). Days on market = contract date minus list date. Campus area is the nearest campus.';

    fillTable('q5-table', ['Campus area', 'Median days', '25th pct', '75th pct', 'Longest', 'Sales used'], rows.map(function (c) {
      return [c.campus, c.median.toFixed(1), c.q1.toFixed(1), c.q3.toFixed(1), fmtInt.format(c.max), fmtInt.format(c.sales)];
    }));
  }

  function q6(data) {
    var rows = data.campuses;                        // highest burden first
    var byName = {};
    rows.forEach(function (c) { byName[c.campus] = c; });
    var hi = data.highest.map(function (n) { return byName[n]; });
    var lo = data.lowest.map(function (n) { return byName[n]; });
    function p2(v) { return v.toFixed(2) + '%'; }
    function nm(c) { return c.short; }

    document.getElementById('q6-title').textContent = joinList(hi.map(nm)) + ' has the highest tax burden at ' + p2(hi[0].pct) +
      ' of sale price; ' + joinList(lo.map(nm)) + ' has the lowest at ' + p2(lo[0].pct);

    var ans = document.getElementById('q6-answer');
    ans.textContent = '';
    ans.appendChild(el('p', '', joinList(hi.map(nm)) + ' has the highest tax burden: ' + usd(hi[0].tax_total) + ' of annual property tax on ' + usd(hi[0].price_total) +
      ' of sales, or ' + p2(hi[0].pct) + '. ' + joinList(lo.map(nm)) + ' has the lowest, at ' + p2(lo[0].pct) + ' (' + usd(lo[0].tax_total) + ' on ' + usd(lo[0].price_total) + ').'));
    var ul = el('ul');
    ul.appendChild(el('li', '', 'The highest burden is ' + (hi[0].pct / lo[0].pct).toFixed(1) + ' times the lowest, a spread of ' + (hi[0].pct - lo[0].pct).toFixed(2) + ' percentage points.'));
    var dropped = data.dropped_missing + data.dropped_zero + data.dropped_high;
    ul.appendChild(el('li', '', 'Burden is total tax divided by total sale price for each campus area. ' + fmtInt.format(dropped) + ' of ' + fmtInt.format(data.rows_valid_price) +
      ' sales are left out: ' + fmtInt.format(data.dropped_missing) + ' with no tax amount, ' + fmtInt.format(data.dropped_zero) + ' with a tax of zero, and ' + fmtInt.format(data.dropped_high) +
      ' with a tax of 10% or more of the sale price, including one bill of ' + usd(data.dropped_max_tax) + '.'));
    ans.appendChild(ul);

    var AX = 2.5;
    var chart = document.getElementById('q6-chart');
    var finish = frame(chart, rows.length, AX, 0.5, function (u) { return String(u) + '%'; }, 'Annual property tax as a percent of sale price', 'Campus area');
    var items = [];
    rows.forEach(function (c, i) {
      var isHi = data.highest.indexOf(c.campus) >= 0, isLo = data.lowest.indexOf(c.campus) >= 0;
      var row = el('div', 'hbar-row' + (isHi ? ' is-answer' : '') + (isLo ? ' is-down' : ''));
      row.tabIndex = 0;
      row.setAttribute('aria-label', c.short + ': tax is ' + p2(c.pct) + ' of sale price');
      var label = el('div', 'hbar-label', c.short);
      var track = el('div', 'hbar-track');
      var x = c.pct / AX * 100;
      var stem = el('div', 'lp-stem');
      stem.style.width = x + '%';
      var dot = el('div', 'lp-dot');
      dot.style.left = x + '%';
      var val = el('span', 'hbar-value', p2(c.pct));
      val.style.left = x + '%';
      val.style.marginLeft = '0.875rem';
      [stem, dot, val].forEach(function (n) { track.appendChild(n); });
      row.appendChild(label);
      row.appendChild(track);
      chart.appendChild(row);
      label.style.gridRow = track.style.gridRow = String(i + 2);
      items.push({ row: row, anchor: dot, title: c.campus,
                   lines: [['Tax as a share of price', p2(c.pct)], ['Total annual tax', usd(c.tax_total)], ['Total sale price', usd(c.price_total)], ['Sales used', fmtInt.format(c.sales)]] });
    });
    finish();
    attachTips(chart.parentNode, document.getElementById('q6-tip'), items);

    document.getElementById('q6-source').textContent =
      'Source: College-town home sales dataset, version 1.0 (2026). Sales priced $10,000 to $5,000,000 inclusive with a tax amount above $0 and below 10% of the sale price (n = ' +
      fmtInt.format(data.rows_used) + ' of ' + fmtInt.format(data.rows_valid_price) + '). Burden = sum of tax_annual_amount \u00f7 sum of sale_price. Campus area is the nearest campus.';

    fillTable('q6-table', ['Campus area', 'Tax as % of price', 'Total annual tax', 'Total sale price', 'Sales used'], rows.map(function (c) {
      return [c.campus, p2(c.pct), usd(c.tax_total), usd(c.price_total), fmtInt.format(c.sales)];
    }));
  }

  function p1(data) {
    var rows = data.campuses.slice().reverse();     // slowest first, like Q5
    var byName = {};
    data.campuses.forEach(function (c) { byName[c.campus] = c; });
    function days(v) { return v.toFixed(1) + ' days'; }
    function nm(c) { return c.short; }
    var o = data.overall;
    var cityLo = data.cities[0], cityHi = data.cities[data.cities.length - 1];
    var byPct = data.campuses.slice().sort(function (a, b) { return b.pct_excluded - a.pct_excluded; });
    var campusLo = byPct[byPct.length - 1], campusHi = byPct[0], campus2 = byPct[1];
    var nc = data.new_construction;
    var fast = data.fastest.map(function (n) { return byName[n]; });
    var fastZero = data.fastest_zero.map(function (n) { return byName[n]; });
    var slow = byName[data.slowest[0]];
    // the campus area that the wrong rule would crown fastest, if it is not a true fastest
    var flip = fastZero.filter(function (c) { return data.fastest.indexOf(c.campus) < 0; })[0] || null;
    var flipSlowRank = flip ? data.campuses.length - data.campuses.indexOf(flip) : 0;   // 1 = slowest
    var ordinal = ['', 'slowest', 'second slowest', 'third slowest', 'fourth slowest', 'fifth slowest', 'sixth slowest'];

    document.getElementById('p1-title').textContent = flip
      ? 'Counting blank dates as zero would make ' + nm(flip) + ' look like the fastest campus area; with both dates required it is the ' +
        (ordinal[flipSlowRank] || 'number ' + flipSlowRank + ' slowest') + ', at ' + days(flip.median)
      : 'Requiring both dates changes the median days on market from ' + days(o.median_zero) + ' to ' + days(o.median);

    var ans = document.getElementById('p1-answer');
    ans.textContent = '';
    var share = pct(data.rows_excluded / data.rows_valid_price * 100);
    ans.appendChild(el('p', '', 'I found that how I interpreted blank dates changed what the data said. Days on market is the contract date minus the list date, so I computed it only for sales with both dates: ' +
      fmtInt.format(data.rows_used) + ' of ' + fmtInt.format(data.rows_valid_price) + ' sales in the price scope. The other ' + fmtInt.format(data.rows_excluded) + ' (' + share +
      ') have a blank date. I left them out instead of counting them as zero days, because a blank is not zero.'));
    var ul = el('ul');
    if (flip) {
      var slower = data.campuses.filter(function (c) { return c.median > flip.median; }).reverse();
      ul.appendChild(el('li', '', nm(flip) + ' shows the difference. If blanks counted as zero, its median would fall from ' + days(flip.median) + ' to ' + days(flip.median_zero) +
        ' and it would rank as the fastest campus area. With both dates required it is the ' + (ordinal[flipSlowRank] || 'number ' + flipSlowRank + ' slowest') +
        (slower.length ? ', behind ' + joinList(slower.map(function (c) { return nm(c) + ' (' + days(c.median) + ')'; })) : '') + '.'));
      ul.appendChild(el('li', '', nm(flip) + ' moves most because its blanks are not random. ' + fmtInt.format(flip.excluded) + ' of its ' + fmtInt.format(flip.sales) + ' sales (' + pct(flip.pct_excluded) +
        ') have a blank date, ' + (flip.campus === campusHi.campus ? 'the highest share of any campus area' : 'against ' + pct(campusLo.pct_excluded) + ' at ' + nm(campusLo)) +
        '. Across all campus areas, sales with no list date are more often new construction (' + pct(nc.no_list_pct) + ' against ' + pct(nc.listed_pct) + ' of listed sales), and sales missing a date have a lower median price (' +
        usd(data.price_median_missing) + ' against ' + usd(data.price_median_both) + ').'));
      ul.appendChild(el('li', '', 'So ' + nm(flip) + '\u2019s ' + days(flip.median) + ' describes its ' + fmtInt.format(flip.used) + ' listed sales, not every sale. The same choice moves the overall median from ' +
        days(o.median) + ' to ' + days(o.median_zero) + ', and with the rule ' + (fast.length > 1 ? joinList(fast.map(nm)) + ' tie for fastest' : nm(fast[0]) + ' is fastest') + ' at ' + days(fast[0].median) + '.'));
    } else {
      ul.appendChild(el('li', '', 'Counting blanks as zero would cut the overall median from ' + days(o.median) + ' to ' + days(o.median_zero) + '.'));
      ul.appendChild(el('li', '', 'The blanks are not random: the share left out runs from ' + pct(campusLo.pct_excluded) + ' at ' + nm(campusLo) + ' to ' + pct(campusHi.pct_excluded) + ' at ' + nm(campusHi) + '.'));
    }
    ans.appendChild(ul);

    var MAX = 30;
    var chart = document.getElementById('p1-chart');
    var finish = frame(chart, rows.length, MAX, 5, function (u) { return String(u); }, 'Median days from listing to contract', 'Campus area', 'Change');
    var items = [];
    rows.forEach(function (c, i) {
      var isAns = flip && c.campus === flip.campus;
      var row = el('div', 'hbar-row' + (isAns ? ' is-answer' : ''));
      row.tabIndex = 0;
      row.setAttribute('aria-label', c.short + ': median ' + days(c.median) + ' with both dates required, ' + days(c.median_zero) + ' if blanks counted as zero');
      var label = el('div', 'hbar-label', c.short);
      var track = el('div', 'hbar-track');
      var lo = c.median_zero / MAX * 100, hi = c.median / MAX * 100;
      var link = el('div', 'db-link');
      link.style.left = lo + '%';
      link.style.width = (hi - lo) + '%';
      var dm = el('div', 'db-median');
      dm.style.left = hi + '%';
      var dn = el('div', 'db-mean');
      dn.style.left = lo + '%';
      var vl = el('span', 'db-val db-val-left', c.median_zero.toFixed(1));
      vl.style.left = lo + '%';
      var vr = el('span', 'db-val db-val-right', c.median.toFixed(1));
      vr.style.left = hi + '%';
      [link, dm, dn, vl, vr].forEach(function (n) { track.appendChild(n); });
      var diff = c.median_zero - c.median;
      var gap = el('div', 'db-gap', (diff < 0 ? '\u2212' : '+') + Math.abs(diff).toFixed(1));
      row.appendChild(label);
      row.appendChild(track);
      row.appendChild(gap);
      chart.appendChild(row);
      label.style.gridRow = track.style.gridRow = gap.style.gridRow = String(i + 2);
      items.push({ row: row, anchor: dm, title: c.campus,
                   lines: [['Both dates required', days(c.median)], ['Blank as zero', days(c.median_zero)],
                           ['Sales left out', fmtInt.format(c.excluded) + ' (' + pct(c.pct_excluded) + ')'], ['Sales used', fmtInt.format(c.used)]] });
    });
    finish();
    attachTips(chart.parentNode, document.getElementById('p1-tip'), items);

    var src = 'Source: College-town home sales dataset, version 1.0 (2026). Sales priced $10,000 to $5,000,000 inclusive (n = ' + fmtInt.format(data.rows_valid_price) +
      '). Days on market = contract date minus list date; the correct rule uses the ' + fmtInt.format(data.rows_used) +
      ' sales with both dates, and the wrong rule treats a blank date as zero days for all ' + fmtInt.format(data.rows_valid_price) + '.';
    document.getElementById('p1-source').textContent = src;
    document.getElementById('p1-source2').textContent = 'Source: College-town home sales dataset, version 1.0 (2026). Sales priced $10,000 to $5,000,000 inclusive. New construction = built in the sale year or the year before.';

    var tableRows = data.campuses.slice().reverse().map(function (c) {
      return [c.campus, fmtInt.format(c.sales), fmtInt.format(c.excluded), pct(c.pct_excluded), c.median.toFixed(1), c.median_zero.toFixed(1)];
    });
    tableRows.push(['All campus areas', fmtInt.format(data.rows_valid_price), fmtInt.format(data.rows_excluded), pct(data.rows_excluded / data.rows_valid_price * 100),
                    o.median.toFixed(1), o.median_zero.toFixed(1)]);
    fillTable('p1-table', ['Campus area', 'Sales in scope', 'Left out', 'Share left out', 'Median days (both dates)', 'Median days (blank as zero)'], tableRows);
  }

  function load(file, draw, titleId, name) {
    fetch(file)
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(draw)
      .catch(function () {
        document.getElementById(titleId).textContent = 'The ' + name + ' answer could not be loaded. Please refresh the page.';
      });
  }
  function setAll(open) {
    Array.prototype.forEach.call(document.querySelectorAll('details.question'), function (d) { d.open = open; });
  }
  document.getElementById('expand-all').addEventListener('click', function () { setAll(true); });
  document.getElementById('collapse-all').addEventListener('click', function () { setAll(false); });

  // Shared with js/interactive.js (Q7 to Q10)
  window.ReportKit = { el: el, usd: usd, fmtInt: fmtInt, joinList: joinList, pct: pct, frame: frame,
                       attachTips: attachTips, fillTable: fillTable, tickUsd: tickUsd };

  load('data/derived/report_q1.json', q1, 'q1-title', 'Q1');
  load('data/derived/report_q2.json', q2, 'q2-title', 'Q2');
  load('data/derived/report_q3.json', q3, 'q3-title', 'Q3');
  load('data/derived/report_q4.json', q4, 'q4-title', 'Q4');
  load('data/derived/report_q5.json', q5, 'q5-title', 'Q5');
  load('data/derived/report_q6.json', q6, 'q6-title', 'Q6');
  load('data/derived/report_p1.json', p1, 'p1-title', 'P1');
})();
