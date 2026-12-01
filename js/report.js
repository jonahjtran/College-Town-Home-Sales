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
    var step = 250000;
    var chart = document.getElementById('q1-chart');
    chart.textContent = '';
    chart.style.setProperty('--rows', cities.length);
    var head = el('div', 'hbar-axis-y', 'City');
    chart.appendChild(head);
    var grid = el('div', 'hbar-grid');
    for (var t = 0; t <= max; t += step) {
      var line = el('span');
      line.style.left = (t / max * 100) + '%';
      if (t === 0) line.style.borderLeftColor = 'var(--line-strong)';
      grid.appendChild(line);
    }
    chart.appendChild(grid);
    // grid sits in row 2.. so the header row is row 1
    head.style.gridRow = '1';
    var tip = document.getElementById('q1-tip');
    var rows = [];

    cities.forEach(function (c, i) {
      var isAns = winners.indexOf(c.city) >= 0;
      var row = el('div', 'hbar-row' + (isAns ? ' is-answer' : ''));
      row.tabIndex = 0;
      row.setAttribute('aria-label', c.city + ': median ' + usd(c.median) + ' from ' + fmtInt.format(c.sales) + ' sales');
      var label = el('div', 'hbar-label', c.city);
      var track = el('div', 'hbar-track');
      var pct = Math.min(c.median / max, 1) * 100;
      var bar = el('div', 'hbar-bar');
      bar.style.width = pct + '%';
      var val = el('span', 'hbar-value' + (pct > 82 ? ' inside' : ''), usd(c.median));
      val.style.left = pct + '%';
      track.appendChild(bar);
      track.appendChild(val);
      row.appendChild(label);
      row.appendChild(track);
      chart.appendChild(row);
      label.style.gridRow = track.style.gridRow = String(i + 2);
      rows.push({ row: row, c: c });
    });

    var ticks = el('div', 'hbar-ticks');
    for (var u = 0; u <= max; u += step) {
      var tk = el('span', '', u === 0 ? '$0' : u >= 1000000 ? '$' + (u / 1000000) + 'M' : '$' + (u / 1000) + 'K');
      tk.style.left = (u / max * 100) + '%';
      ticks.appendChild(tk);
    }
    var tickRow = String(cities.length + 2);
    ticks.style.gridRow = tickRow;
    chart.appendChild(ticks);
    var axisRow = String(cities.length + 3);
    var ax = el('div', 'hbar-axis-x', 'Median sale price (USD)');
    ax.style.gridRow = axisRow;
    chart.appendChild(ax);

    // Tooltip, in the same style as the distance chart's
    var figure = chart.parentNode;
    function showTip(item) {
      var c = item.c;
      tip.textContent = '';
      tip.appendChild(el('div', 'tip-title', c.city));
      [['Median sale price', usd(c.median)], ['Sales', fmtInt.format(c.sales)]].forEach(function (r) {
        var d = el('div', 'tip-row');
        d.appendChild(el('span', '', r[0]));
        d.appendChild(el('strong', '', r[1]));
        tip.appendChild(d);
      });
      tip.hidden = false;
      var f = figure.getBoundingClientRect();
      var r = item.row.querySelector('.hbar-bar').getBoundingClientRect();
      var x = Math.max(70, Math.min(r.right - f.left, f.width - 70));
      tip.style.left = x + 'px';
      tip.style.top = (r.top - f.top - 6) + 'px';
    }
    rows.forEach(function (item) {
      item.row.addEventListener('mouseenter', function () { showTip(item); });
      item.row.addEventListener('focus', function () { showTip(item); });
      item.row.addEventListener('mouseleave', function () { tip.hidden = true; });
      item.row.addEventListener('blur', function () { tip.hidden = true; });
    });

    document.getElementById('q1-source').textContent =
      'Source: College-town home sales dataset, version 1.0 (2026). Sales priced $10,000 to $5,000,000 inclusive ' +
      '(n = ' + fmtInt.format(data.rows_used) + ' of ' + fmtInt.format(data.rows_total) + '). City is city and state together. ' +
      'The median is the middle price: half of sales cost less, half more.';

    // Table
    var table = el('table');
    var thead = el('thead');
    var hr = el('tr');
    ['City', 'Median sale price', 'Sales'].forEach(function (h) { hr.appendChild(el('th', '', h)); });
    thead.appendChild(hr);
    table.appendChild(thead);
    var tbody = el('tbody');
    cities.forEach(function (c) {
      var tr = el('tr');
      tr.appendChild(el('th', '', c.city)).scope = 'row';
      tr.appendChild(el('td', '', usd(c.median)));
      tr.appendChild(el('td', '', fmtInt.format(c.sales)));
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    var wrap = document.getElementById('q1-table');
    wrap.textContent = '';
    wrap.appendChild(table);
    table.style.minWidth = '0';
  }

  fetch('data/derived/report_q1.json')
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(q1)
    .catch(function () {
      document.getElementById('q1-title').textContent = 'The Q1 answer could not be loaded. Please refresh the page.';
    });
})();
