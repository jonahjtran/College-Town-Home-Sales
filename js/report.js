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
  function frame(chart, nRows, max, step, tickFmt, axisTitle, yTitle, thirdTitle) {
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
    for (var t = 0; t <= max; t += step) {
      var line = el('span');
      line.style.left = (t / max * 100) + '%';
      if (t === 0) line.style.borderLeftColor = 'var(--line-strong)';
      grid.appendChild(line);
    }
    chart.appendChild(grid);
    return function finish() {
      var ticks = el('div', 'hbar-ticks');
      for (var u = 0; u <= max; u += step) {
        var tk = el('span', '', tickFmt(u));
        tk.style.left = (u / max * 100) + '%';
        ticks.appendChild(tk);
      }
      ticks.style.gridRow = String(nRows + 2);
      chart.appendChild(ticks);
      var ax = el('div', 'hbar-axis-x', axisTitle);
      ax.style.gridRow = String(nRows + 3);
      chart.appendChild(ax);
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

  load('data/derived/report_q1.json', q1, 'q1-title', 'Q1');
  load('data/derived/report_q2.json', q2, 'q2-title', 'Q2');
})();
