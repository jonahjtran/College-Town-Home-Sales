/* The explore section: site-wide filters, key numbers, a map filter, charts, a two-location
 * comparison and a sortable table of the matching sales.
 *
 * Loads data/derived/sales_all.json (every sale) and data/derived/manifest.json (campus landmarks).
 * All calculations are in js/compute.js (Calc.explore and Calc.summary), so nothing here is a
 * fixed number. The filters are kept in the page address (?f_year=2025&f_beds=3&...), so a copied
 * link restores the same view. These filters change this section only; Q1 to Q6 use the full
 * dataset and Q7 to Q10 have their own settings.
 */
(function () {
  'use strict';

  var K = window.ReportKit;
  var Calc = window.Calc;
  var el = K.el, usd = K.usd, fmtInt = K.fmtInt;
  var PAGE = 25;
  var FEATURES = ['garage', 'basement', 'fireplace'];
  var FEATURE_CHOICES = [['any', 'Any'], ['yes', 'Yes'], ['no', 'No'], ['unknown', 'Unknown']];

  function byId(id) { return document.getElementById(id); }
  function dec1(v) { return v.toFixed(1); }
  function plural(n, one, many) { return n === 1 ? one : many; }
  function shortCampus(n) { return n.replace(/^The /, '').replace(/^University of /, '').replace(/ University$/, ''); }
  function num(s) {
    s = String(s).trim();
    if (s === '') return null;
    var v = Number(s);
    return isFinite(v) ? v : null;
  }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  var d, manifest;
  var D;                 // the default settings
  var S;                 // the current settings (what the controls show)
  var DMIN, DMAX, BMIN, BMAX;
  var ranges = {};       // the two slider groups
  var places = { campus: [], city: [] };
  var map, layer, fittedFor = null;
  var lastRes = null, sorted = [], shown = PAGE;
  var timer = null;

  // ---- settings in the page address ----------------------------------------------------------
  var KEYS = ['loc', 'year', 'beds', 'pmin', 'pmax', 'dlo', 'dhi', 'blo', 'bhi', 'garage', 'basement', 'fireplace', 'group', 'a', 'b', 'sort', 'dir'];
  function writeUrl() {
    var p = new URLSearchParams(location.search);
    KEYS.forEach(function (k) {
      if (String(S[k]) !== String(D[k])) p.set('f_' + k, S[k]); else p.delete('f_' + k);
    });
    var q = p.toString();
    try { history.replaceState(null, '', location.pathname + (q ? '?' + q : '') + location.hash); } catch (e) { /* ignore */ }
  }
  function readUrl() {
    var p = new URLSearchParams(location.search);
    function get(k) { return p.has('f_' + k) ? p.get('f_' + k) : null; }
    var v;
    if ((v = get('loc')) !== null && (v === 'all' || parseLoc(v))) S.loc = v;
    if ((v = get('year')) !== null && (v === 'all' || d.years.indexOf(Number(v)) >= 0)) S.year = v;
    if ((v = get('beds')) !== null && ['any', '1', '2', '3', '4', '5'].indexOf(v) >= 0) S.beds = v;
    ['pmin', 'pmax'].forEach(function (k) { if ((v = get(k)) !== null && (v === '' || num(v) !== null)) S[k] = v; });
    [['dlo', DMIN, DMAX], ['dhi', DMIN, DMAX], ['blo', BMIN, BMAX], ['bhi', BMIN, BMAX]].forEach(function (r) {
      if ((v = get(r[0])) !== null && num(v) !== null) S[r[0]] = clamp(num(v), r[1], r[2]);
    });
    FEATURES.forEach(function (k) {
      if ((v = get(k)) !== null && FEATURE_CHOICES.some(function (c) { return c[0] === v; })) S[k] = v;
    });
    if ((v = get('group')) === 'campus' || v === 'city') S.group = v;
    if ((v = get('a')) !== null && parseLoc(v)) S.a = v;
    if ((v = get('b')) !== null && parseLoc(v)) S.b = v;
    if ((v = get('sort')) !== null && COLS.some(function (c) { return c.key === v; })) S.sort = v;
    if ((v = get('dir')) === 'asc' || v === 'desc') S.dir = v;
  }

  // ---- locations -------------------------------------------------------------------------------
  /* "campus:The University of Iowa" or "city:Madison, WI" -> {kind, index}, or null. */
  function parseLoc(str) {
    if (!str || str === 'all') return null;
    var at = str.indexOf(':');
    var kind = str.slice(0, at), name = str.slice(at + 1);
    if (kind !== 'campus' && kind !== 'city') return null;
    var i = (kind === 'campus' ? d.campus_names : d.city_names).indexOf(name);
    return i < 0 ? null : { kind: kind, index: i };
  }
  function locName(loc) { return (loc.kind === 'campus' ? d.campus_names : d.city_names)[loc.index]; }

  function filters() {
    var pm = num(S.pmin), px = num(S.pmax);
    return {
      loc: parseLoc(S.loc),
      year: S.year === 'all' ? null : Number(S.year),
      beds: S.beds === 'any' ? null : Number(S.beds),
      pmin: pm, pmax: px,
      dmin: S.dlo <= DMIN ? null : S.dlo, dmax: S.dhi >= DMAX ? null : S.dhi,
      bmin: S.blo <= BMIN ? null : S.blo, bmax: S.bhi >= BMAX ? null : S.bhi,
      garage: S.garage, basement: S.basement, fireplace: S.fireplace
    };
  }

  // ---- controls --------------------------------------------------------------------------------
  function fillLocations(select, withAll) {
    select.textContent = '';
    if (withAll) {
      var all = el('option', '', 'All locations');
      all.value = 'all';
      select.appendChild(all);
    }
    [['Campus areas', 'campus', d.campus_names], ['Cities', 'city', d.city_names]].forEach(function (g) {
      var og = el('optgroup');
      og.label = g[0];
      g[2].map(function (n, i) { return [n, i]; }).sort(function (a, b) { return a[0] < b[0] ? -1 : 1; }).forEach(function (n) {
        var o = el('option', '', n[0]);
        o.value = g[1] + ':' + n[0];
        og.appendChild(o);
      });
      select.appendChild(og);
    });
  }

  function buildFeature(key) {
    var box = byId('ex-' + key);
    FEATURE_CHOICES.forEach(function (c) {
      var id = 'ex-' + key + '-' + c[0];
      var input = el('input');
      input.type = 'radio';
      input.name = 'ex-' + key;
      input.id = id;
      input.value = c[0];
      input.addEventListener('change', function () {
        if (!input.checked) return;
        S[key] = c[0];
        schedule(0);
      });
      var label = el('label', '', c[1]);
      label.htmlFor = id;
      box.appendChild(input);
      box.appendChild(label);
    });
  }

  /* A range filter: a draggable two-handle slider with a minimum and a maximum number box, kept in sync. */
  function buildRange(root, cfg, onChange) {
    var lo = cfg.min, hi = cfg.max;
    root.appendChild(el('span', 'range-title', cfg.title));
    var inputs = el('div', 'range-inputs');
    var nMin = el('input', 'num'), nMax = el('input', 'num');
    [nMin, nMax].forEach(function (n, i) {
      n.type = 'number';
      n.step = cfg.step;
      n.min = cfg.min;
      n.max = cfg.max;
      n.inputMode = 'decimal';
      n.setAttribute('aria-label', (i ? 'Maximum ' : 'Minimum ') + cfg.name);
    });
    inputs.appendChild(nMin);
    inputs.appendChild(el('span', '', 'to'));
    inputs.appendChild(nMax);
    root.appendChild(inputs);
    var dual = el('div', 'dual');
    var track = el('div', 'dual-track');
    var fill = el('div', 'dual-fill');
    track.appendChild(fill);
    var rMin = el('input'), rMax = el('input');
    [rMin, rMax].forEach(function (r, i) {
      r.type = 'range';
      r.min = cfg.min;
      r.max = cfg.max;
      r.step = cfg.step;
      r.setAttribute('aria-label', (i ? 'Maximum ' : 'Minimum ') + cfg.name + ' slider');
    });
    dual.appendChild(track);
    dual.appendChild(rMin);
    dual.appendChild(rMax);
    root.appendChild(dual);
    var scale = el('div', 'dual-scale');
    scale.appendChild(el('span', '', cfg.fmt(cfg.min)));
    scale.appendChild(el('span', '', cfg.fmt(cfg.max)));
    root.appendChild(scale);

    function round(v) { return Math.round(v / cfg.step) * cfg.step; }
    function paint(skipNumbers) {
      var span = cfg.max - cfg.min;
      fill.style.left = ((lo - cfg.min) / span * 100) + '%';
      fill.style.width = ((hi - lo) / span * 100) + '%';
      rMin.value = lo;
      rMax.value = hi;
      if (!skipNumbers) {
        nMin.value = Number(lo.toFixed(2));
        nMax.value = Number(hi.toFixed(2));
      }
      // keep the handle that can still move on top when both sit at the far end
      rMin.style.zIndex = lo > cfg.max - span * 0.1 ? 3 : 2;
    }
    rMin.addEventListener('input', function () { lo = Math.min(round(Number(rMin.value)), hi); paint(); onChange(lo, hi); });
    rMax.addEventListener('input', function () { hi = Math.max(round(Number(rMax.value)), lo); paint(); onChange(lo, hi); });
    nMin.addEventListener('input', function () {
      var v = num(nMin.value);
      if (v === null) return;
      lo = clamp(v, cfg.min, cfg.max);
      paint(true);
      onChange(lo, hi);
    });
    nMax.addEventListener('input', function () {
      var v = num(nMax.value);
      if (v === null) return;
      hi = clamp(v, cfg.min, cfg.max);
      paint(true);
      onChange(lo, hi);
    });
    // when a box is left, tidy it up: a blank or backwards value snaps back
    nMin.addEventListener('change', function () { if (lo > hi) lo = hi; paint(); onChange(lo, hi); });
    nMax.addEventListener('change', function () { if (hi < lo) hi = lo; paint(); onChange(lo, hi); });
    return { set: function (a, b) { lo = a; hi = b; paint(); } };
  }

  function syncControls() {
    byId('ex-loc').value = S.loc;
    byId('ex-year').value = S.year;
    byId('ex-beds').value = S.beds;
    byId('ex-pmin').value = S.pmin;
    byId('ex-pmax').value = S.pmax;
    ranges.dist.set(S.dlo, S.dhi);
    ranges.built.set(S.blo, S.bhi);
    FEATURES.forEach(function (k) { byId('ex-' + k + '-' + S[k]).checked = true; });
    byId('ex-group-' + S.group).checked = true;
    byId('ex-a').value = S.a;
    byId('ex-b').value = S.b;
  }

  function schedule(ms) {
    clearTimeout(timer);
    timer = setTimeout(function () { requestAnimationFrame(render); }, ms);
  }

  function toggleLoc(kind, name) {
    var v = kind + ':' + name;
    S.loc = S.loc === v ? 'all' : v;
    byId('ex-loc').value = S.loc;
    render();
  }

  // ---- key numbers and summary -----------------------------------------------------------------
  function describeFilters(f) {
    var out = [];
    if (f.loc) out.push(locName(f.loc));
    if (f.year !== null) out.push('sold in ' + f.year);
    if (f.beds !== null) out.push(f.beds >= 5 ? '5 or more bedrooms' : f.beds + ' ' + plural(f.beds, 'bedroom', 'bedrooms'));
    if (f.pmin !== null || f.pmax !== null) {
      out.push(f.pmin !== null && f.pmax !== null ? usd(f.pmin) + ' to ' + usd(f.pmax) : f.pmin !== null ? usd(f.pmin) + ' or more' : 'up to ' + usd(f.pmax));
    }
    if (f.dmin !== null || f.dmax !== null) out.push(dec1(S.dlo) + ' to ' + dec1(S.dhi) + ' miles from campus');
    if (f.bmin !== null || f.bmax !== null) out.push('built ' + S.blo + ' to ' + S.bhi);
    FEATURES.forEach(function (k) {
      if (S[k] !== 'any') out.push(k + ': ' + S[k].charAt(0).toUpperCase() + S[k].slice(1));
    });
    return out;
  }

  function drawNumbers(res) {
    var sm = Calc.summary(res.all);
    var has = sm.n > 0;
    byId('ex-n').textContent = fmtInt.format(sm.n);
    byId('ex-n-note').textContent = has ? 'Priced $10,000 to $5,000,000' : 'None match';
    byId('ex-price').textContent = has ? usd(sm.price) : '–';
    byId('ex-ppsf').textContent = sm.ppsfN ? usd(sm.ppsf) : '–';
    byId('ex-ppsf-note').textContent = sm.ppsfN ? fmtInt.format(sm.ppsfN) + ' with a living area' : ' ';
    byId('ex-dom').textContent = sm.domN ? dec1(sm.dom) + ' days' : '–';
    byId('ex-dom-note').textContent = sm.domN ? fmtInt.format(sm.domN) + ' with both dates' : ' ';
    byId('ex-miles').textContent = has ? dec1(sm.miles) : '–';
    var f = filters();
    var list = describeFilters(f);
    byId('ex-summary').textContent = fmtInt.format(sm.n) + ' ' + plural(sm.n, 'sale matches', 'sales match') +
      (list.length ? ' these filters: ' + list.join('; ') + '.' : '. No filters are set, so every sale priced $10,000 to $5,000,000 is counted.');
    byId('ex-empty').hidden = has;
    byId('ex-hist-card').hidden = !has;
    byId('ex-table-card').hidden = !has;
    return sm;
  }

  // ---- map ---------------------------------------------------------------------------------------
  function buildPlaces() {
    manifest.campuses.forEach(function (c) {
      var i = d.campus_names.indexOf(c.university);
      if (i >= 0) places.campus[i] = { kind: 'campus', index: i, name: c.university, lat: c.campus_location.lat, lon: c.campus_location.lon };
    });
    var lat = d.city_names.map(function () { return []; }), lon = d.city_names.map(function () { return []; });
    for (var i = 0; i < d.rows; i++) {
      if (d.lat[i] === null || d.lon[i] === null) continue;
      lat[d.city[i]].push(d.lat[i]);
      lon[d.city[i]].push(d.lon[i]);
    }
    d.city_names.forEach(function (n, c) {
      places.city[c] = { kind: 'city', index: c, name: n, lat: Calc.median(lat[c]), lon: Calc.median(lon[c]) };
    });
  }

  function initMap() {
    map = L.map('ex-map', { zoomSnap: 0.5, scrollWheelZoom: false });
    map.on('focus click', function () { map.scrollWheelZoom.enable(); });
    map.on('blur', function () { map.scrollWheelZoom.disable(); });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);
    layer = L.layerGroup().addTo(map);
  }

  function drawMap(res) {
    var group = S.group;
    var list = places[group].filter(Boolean);
    var maxN = Math.max.apply(null, list.map(function (p) { return res[group][p.index].n; })) || 1;
    layer.clearLayers();
    var selected = parseLoc(S.loc);
    var bounds = [];
    var order = list.slice().sort(function (a, b) {   // selected last, so it sits on top
      var sa = selected && selected.kind === a.kind && selected.index === a.index ? 1 : 0;
      var sb = selected && selected.kind === b.kind && selected.index === b.index ? 1 : 0;
      return sa - sb;
    });
    order.forEach(function (p) {
      var b = res[group][p.index];
      var sm = Calc.summary(b);
      var isSel = selected && selected.kind === p.kind && selected.index === p.index;
      var m = L.circleMarker([p.lat, p.lon], {
        radius: b.n ? 6 + 18 * Math.sqrt(b.n / maxN) : 6,
        weight: 2,
        className: 'ex-dot' + (isSel ? ' is-selected' : '') + (b.n ? '' : ' is-empty')
      });
      var html = '<strong>' + p.name + '</strong><br>' + (b.n
        ? 'Median sale price: ' + usd(sm.price) + '<br>Sales: ' + fmtInt.format(b.n)
        : 'No sales match the filters');
      m.bindTooltip(html, { className: 'sale-tip', direction: 'top', offset: [0, -4], opacity: 1 });
      m.on('click', function () { toggleLoc(p.kind, p.name); });
      m.addTo(layer);
      bounds.push([p.lat, p.lon]);
    });
    map.invalidateSize();
    if (fittedFor !== group && bounds.length) {
      map.fitBounds(bounds, { padding: [32, 32], maxZoom: 12 });
      fittedFor = group;
    }
  }

  // ---- median price by location ------------------------------------------------------------------
  function drawBars(res) {
    var g = S.group;
    var names = g === 'campus' ? d.campus_names : d.city_names;
    var rows = names.map(function (nm, i) {
      var sm = Calc.summary(res[g][i]);
      return { name: nm, label: g === 'campus' ? shortCampus(nm) : nm, n: sm.n, median: sm.price };
    }).sort(function (a, b) {
      if ((a.n > 0) !== (b.n > 0)) return a.n > 0 ? -1 : 1;
      return (b.median || 0) - (a.median || 0) || (a.name < b.name ? -1 : 1);
    });
    var total = rows.reduce(function (t, r) { return t + r.n; }, 0);
    byId('ex-bars-sub').textContent = 'US dollars. Uses every filter except Location (n = ' + fmtInt.format(total) + ' sales). The selected location is in orange.';
    var chart = byId('exb-chart');
    byId('exb-tip').hidden = true;
    var top = Math.max.apply(null, rows.filter(function (r) { return r.n > 0; }).map(function (r) { return r.median; }));
    if (!isFinite(top)) top = 100000;
    var step = K.niceStep(top * 1.1, window.innerWidth < 520 ? 3 : 4), max = K.niceMax(top * 1.1, step);
    var finish = K.frame(chart, rows.length, max, step, K.tickUsd, 'Median sale price (USD)', g === 'campus' ? 'Campus area' : 'City', 'Sales');
    var selected = parseLoc(S.loc);
    var items = [];
    rows.forEach(function (r, i) {
      var isSel = selected && selected.kind === g && locName(selected) === r.name;
      var row = el('div', 'hbar-row ex-pick' + (isSel ? ' is-answer' : '') + (r.n ? '' : ' is-empty'));
      row.tabIndex = 0;
      row.setAttribute('role', 'button');
      row.setAttribute('aria-pressed', isSel ? 'true' : 'false');
      row.setAttribute('aria-label', r.n ? r.name + ': median ' + usd(r.median) + ', ' + fmtInt.format(r.n) + ' sales. Select to filter.' : r.name + ': no sales. Select to filter.');
      var label = el('div', 'hbar-label', r.label);
      var track = el('div', 'hbar-track');
      if (r.n > 0) {
        var p = r.median / max * 100;
        var bar = el('div', 'hbar-bar');
        bar.style.width = p + '%';
        var val = el('span', 'hbar-value' + (p > 80 ? ' inside' : ''), usd(r.median));
        val.style.left = p + '%';
        track.appendChild(bar);
        track.appendChild(val);
        items.push({ row: row, anchor: bar, title: r.name, lines: [['Median sale price', usd(r.median)], ['Sales', fmtInt.format(r.n)]] });
      } else {
        track.appendChild(el('span', 'hbar-none', 'No sales'));
      }
      var n = el('div', 'hbar-n', fmtInt.format(r.n));
      row.appendChild(label);
      row.appendChild(track);
      row.appendChild(n);
      chart.appendChild(row);
      label.style.gridRow = track.style.gridRow = n.style.gridRow = String(i + 2);
      row.addEventListener('click', function () { toggleLoc(g, r.name); });
      row.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleLoc(g, r.name); }
      });
    });
    finish();
    K.attachTips(chart.parentNode, byId('exb-tip'), items);
  }

  // ---- price histogram -----------------------------------------------------------------------------
  function drawHist(res) {
    var prices = res.all.price.slice().sort(function (a, b) { return a - b; });
    var n = prices.length;
    if (!n) return;
    var cap = prices[Math.min(n - 1, Math.floor(n * 0.95))];
    var width = K.niceStep(cap, 10);
    var nb = Math.max(2, Math.ceil(cap / width));
    var bins = [];
    for (var b = 0; b < nb; b++) bins.push(0);
    prices.forEach(function (p) { bins[Math.min(Math.floor(p / width), nb - 1)]++; });
    var med = Calc.median(prices);
    function k(v) { return v >= 1000000 ? '$' + (v / 1000000) + 'M' : '$' + Math.round(v / 1000) + 'K'; }
    var xl = [];
    var every = nb > 8 ? 2 : 1;
    for (var e = 0; e < nb; e += every) xl.push({ text: k(e * width), at: e / nb });   // the far edge is left unlabeled so it never gets cut off
    byId('ex-hist-sub').textContent = 'Number of sales in each price group (n = ' + fmtInt.format(n) + '). The last group includes every higher price.';
    byId('exh-tip').hidden = true;
    K.columns('exh', {
      values: bins, answer: [], showValues: false, hist: true, xLabels: xl,
      yTitle: 'Sales', xTitle: 'Sale price (USD)',
      marker: { at: Math.min(med / (nb * width), 1), label: 'Median ' + usd(med) },
      tip: function (i) {
        return {
          title: i === nb - 1 ? usd(i * width) + ' or more' : usd(i * width) + ' to ' + usd((i + 1) * width),
          lines: [['Sales', fmtInt.format(bins[i])], ['Share of matching sales', (bins[i] / n * 100).toFixed(1) + '%']]
        };
      }
    });
  }

  // ---- compare two locations ------------------------------------------------------------------------
  function drawCompare(res) {
    var a = parseLoc(S.a), b = parseLoc(S.b);
    var box = byId('ex-cmp');
    box.textContent = '';
    var lede = byId('ex-cmp-lede');
    var sa = Calc.summary(res[a.kind][a.index]), sb = Calc.summary(res[b.kind][b.index]);
    var na = locName(a), nb = locName(b);
    if (S.a === S.b) {
      lede.textContent = 'Choose two different locations to compare.';
    } else if (!sa.n || !sb.n) {
      var none = [!sa.n ? na : null, !sb.n ? nb : null].filter(Boolean);
      lede.textContent = K.joinList(none) + (none.length > 1 ? ' have' : ' has') + ' no sales that match the filters, so there is nothing to compare. Try widening the filters.';
    } else {
      var diff = (sa.price - sb.price) / sb.price * 100;
      lede.textContent = na + ' has a median sale price of ' + usd(sa.price) + ' from ' + fmtInt.format(sa.n) + ' sales. ' + nb + ' has ' + usd(sb.price) + ' from ' +
        fmtInt.format(sb.n) + ' sales' + (diff === 0 ? ', the same median.' : '. ' + na + ' is ' + Math.abs(diff).toFixed(1) + '% ' + (diff > 0 ? 'higher' : 'lower') + '.');
    }
    var metrics = [
      ['Sales', sa.n, sb.n, function (v) { return fmtInt.format(v); }],
      ['Median sale price', sa.price, sb.price, usd],
      ['Median price per sq ft', sa.ppsf, sb.ppsf, usd],
      ['Median days on market', sa.dom, sb.dom, function (v) { return dec1(v) + ' days'; }],
      ['Median miles to campus', sa.miles, sb.miles, dec1]
    ];
    var head = el('div', 'cmp-row cmp-head');
    head.appendChild(el('span', ''));
    head.appendChild(el('span', 'cmp-name is-a', na));
    head.appendChild(el('span', 'cmp-name is-b', nb));
    box.appendChild(head);
    metrics.forEach(function (m) {
      var row = el('div', 'cmp-row');
      row.appendChild(el('span', 'cmp-metric', m[0]));
      var top = Math.max(m[1] || 0, m[2] || 0);
      [[m[1], 'is-a'], [m[2], 'is-b']].forEach(function (c) {
        var cell = el('div', 'cmp-cell');
        if (c[0] === null || c[0] === undefined || (m[0] === 'Sales' ? false : !(c[0] > 0 || c[0] === 0))) {
          cell.appendChild(el('span', 'cmp-value muted', '–'));
        } else {
          var bar = el('div', 'cmp-bar ' + c[1]);
          bar.style.width = (top ? c[0] / top * 100 : 0) + '%';
          cell.appendChild(bar);
          cell.appendChild(el('span', 'cmp-value', m[3](c[0])));
        }
        row.appendChild(cell);
      });
      box.appendChild(row);
    });
  }

  // ---- sortable table ----------------------------------------------------------------------------------
  var COLS = [
    { key: 'city', label: 'City', text: true, get: function (i) { return d.city_names[d.city[i]]; } },
    { key: 'campus', label: 'Campus area', text: true, get: function (i) { return shortCampus(d.campus_names[d.campus[i]]); } },
    { key: 'year', label: 'Sold', get: function (i) { return d.year[i]; }, fmt: String },
    { key: 'price', label: 'Price', get: function (i) { return d.price[i]; }, fmt: usd },
    { key: 'beds', label: 'Beds', get: function (i) { return d.beds[i]; }, fmt: String },
    { key: 'sqft', label: 'Sq ft', get: function (i) { return d.sqft[i] > 0 ? d.sqft[i] : null; }, fmt: function (v) { return fmtInt.format(v); } },
    { key: 'built', label: 'Built', get: function (i) { return d.built[i]; }, fmt: String },
    { key: 'miles', label: 'Miles', get: function (i) { return d.miles[i]; }, fmt: dec1 },
    { key: 'dom', label: 'Days on market', get: function (i) { return d.dom[i]; }, fmt: String }
  ];
  function col(key) { return COLS.filter(function (c) { return c.key === key; })[0]; }
  var SORT_ICON = '<svg class="sort-icon" viewBox="0 0 10 14" aria-hidden="true"><path class="up" d="M1.5 5.5L5 2l3.5 3.5"/><path class="dn" d="M1.5 8.5L5 12l3.5-3.5"/></svg>';

  function buildTable() {
    var wrap = byId('ex-table');
    wrap.textContent = '';
    var table = el('table', 'sortable');
    var thead = el('thead');
    var tr = el('tr');
    COLS.forEach(function (c) {
      var th = el('th');
      th.dataset.key = c.key;
      if (c.text) th.className = 'is-text';
      var btn = el('button', 'sort-btn');
      btn.type = 'button';
      btn.innerHTML = '<span></span>' + SORT_ICON;
      btn.firstChild.textContent = c.label;
      btn.addEventListener('click', function () {
        if (S.sort === c.key) S.dir = S.dir === 'asc' ? 'desc' : 'asc';
        else { S.sort = c.key; S.dir = c.text ? 'asc' : 'desc'; }
        shown = PAGE;
        drawTable(lastRes, true);
        writeUrl();
      });
      th.appendChild(btn);
      tr.appendChild(th);
    });
    thead.appendChild(tr);
    table.appendChild(thead);
    table.appendChild(el('tbody'));
    wrap.appendChild(table);
  }

  function drawTable(res, resort) {
    if (!res.rows.length) return;
    var c = col(S.sort);
    if (resort) {
      var sign = S.dir === 'asc' ? 1 : -1;
      sorted = res.rows.slice().sort(function (x, y) {
        var a = c.get(x), b = c.get(y);
        if (a === null || a === undefined) return (b === null || b === undefined) ? x - y : 1;   // blanks last
        if (b === null || b === undefined) return -1;
        var r = c.text ? (a < b ? -1 : a > b ? 1 : 0) : a - b;
        return r ? r * sign : x - y;
      });
    }
    Array.prototype.forEach.call(byId('ex-table').querySelectorAll('th'), function (th) {
      var active = th.dataset.key === S.sort;
      th.setAttribute('aria-sort', active ? (S.dir === 'asc' ? 'ascending' : 'descending') : 'none');
      th.classList.toggle('is-sorted', active);
      th.classList.toggle('is-asc', active && S.dir === 'asc');
      th.classList.toggle('is-desc', active && S.dir === 'desc');
    });
    var tbody = byId('ex-table').querySelector('tbody');
    tbody.textContent = '';
    sorted.slice(0, shown).forEach(function (i) {
      var tr = el('tr');
      COLS.forEach(function (cc) {
        var v = cc.get(i);
        var td = el('td', cc.text ? 'is-text' : '', v === null || v === undefined ? '–' : (cc.fmt ? cc.fmt(v) : v));
        if (v === null || v === undefined) td.classList.add('muted');
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    var total = sorted.length;
    var shownN = Math.min(shown, total);
    byId('ex-count').textContent = 'Showing ' + fmtInt.format(shownN) + ' of ' + fmtInt.format(total) + ' ' + plural(total, 'sale', 'sales') + ', sorted by ' + c.label.toLowerCase() +
      (c.text ? (S.dir === 'asc' ? ' (A to Z)' : ' (Z to A)') : (S.dir === 'asc' ? ' (low to high)' : ' (high to low)'));
    var more = byId('ex-more');
    more.hidden = shownN >= total;
    more.textContent = 'Show ' + fmtInt.format(Math.min(PAGE, total - shownN)) + ' more';
  }

  // ---- render everything ---------------------------------------------------------------------------------
  function render() {
    lastRes = Calc.explore(d, filters());
    drawNumbers(lastRes);
    drawMap(lastRes);
    drawBars(lastRes);
    drawHist(lastRes);
    drawCompare(lastRes);
    shown = PAGE;
    drawTable(lastRes, true);
    writeUrl();
  }

  function resetAll() {
    S = JSON.parse(JSON.stringify(D));
    syncControls();
    render();
  }

  function copyLink() {
    var btn = byId('ex-copy');
    function done(ok) {
      var old = 'Copy link to this view';
      btn.textContent = ok ? 'Link copied' : 'Copy the address bar instead';
      setTimeout(function () { btn.textContent = old; }, 2200);
    }
    var url = location.href;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { done(true); }, function () { done(false); });
    } else {
      done(false);
    }
  }

  // ---- data and methods numbers ---------------------------------------------------------------------------
  function fillMethods() {
    var scope = 0, domMissing = 0, noBasement = 0, noFire = 0, noSqft = 0;
    for (var i = 0; i < d.rows; i++) {
      if (d.price[i] >= Calc.PRICE_MIN && d.price[i] <= Calc.PRICE_MAX) {
        scope++;
        if (d.dom[i] === null) domMissing++;
      }
      if (d.basement[i] === null) noBasement++;
      if (d.fireplace[i] === null) noFire++;
      if (d.sqft[i] === null || d.sqft[i] <= 0) noSqft++;
    }
    byId('dm-rows').textContent = fmtInt.format(d.rows);
    byId('dm-scope').textContent = fmtInt.format(scope);
    byId('dm-dom').textContent = fmtInt.format(domMissing);
    byId('dm-basement').textContent = fmtInt.format(noBasement);
    byId('dm-fireplace').textContent = fmtInt.format(noFire);
    byId('dm-sqft').textContent = fmtInt.format(noSqft);
  }

  // ---- start --------------------------------------------------------------------------------------------------
  function start(files) {
    d = files[0];
    manifest = files[1];
    var years = [];
    d.year.forEach(function (y) { if (y !== null && years.indexOf(y) < 0) years.push(y); });
    years.sort(function (a, b) { return a - b; });
    d.years = years;
    var miles = d.miles.filter(function (v) { return v !== null; }), built = d.built.filter(function (v) { return v !== null; });
    DMIN = Math.floor(Math.min.apply(null, miles));
    DMAX = Math.ceil(Math.max.apply(null, miles));
    BMIN = Math.min.apply(null, built);
    BMAX = Math.max.apply(null, built);
    D = {
      loc: 'all', year: 'all', beds: 'any', pmin: '', pmax: '', dlo: DMIN, dhi: DMAX, blo: BMIN, bhi: BMAX,
      garage: 'any', basement: 'any', fireplace: 'any', group: 'campus',
      a: 'campus:University of Illinois Urbana-Champaign', b: 'campus:University of Wisconsin-Madison', sort: 'price', dir: 'desc'
    };
    S = JSON.parse(JSON.stringify(D));
    readUrl();

    fillLocations(byId('ex-loc'), true);
    fillLocations(byId('ex-a'), false);
    fillLocations(byId('ex-b'), false);
    var ys = byId('ex-year');
    [['all', 'All years']].concat(years.map(function (y) { return [String(y), y === years[years.length - 1] ? y + ' (partial year)' : String(y)]; })).forEach(function (o) {
      var op = el('option', '', o[1]);
      op.value = o[0];
      ys.appendChild(op);
    });
    FEATURES.forEach(buildFeature);
    ranges.dist = buildRange(byId('ex-dist'), { title: 'Distance from campus (miles)', name: 'distance from campus in miles', min: DMIN, max: DMAX, step: 0.1, fmt: function (v) { return v + ' mi'; } },
      function (lo, hi) { S.dlo = lo; S.dhi = hi; schedule(80); });
    ranges.built = buildRange(byId('ex-built'), { title: 'Year built', name: 'year built', min: BMIN, max: BMAX, step: 1, fmt: String },
      function (lo, hi) { S.blo = lo; S.bhi = hi; schedule(80); });

    [['loc', 'ex-loc'], ['year', 'ex-year'], ['beds', 'ex-beds'], ['a', 'ex-a'], ['b', 'ex-b']].forEach(function (p) {
      byId(p[1]).addEventListener('change', function () { S[p[0]] = byId(p[1]).value; schedule(0); });
    });
    [['pmin', 'ex-pmin'], ['pmax', 'ex-pmax']].forEach(function (p) {
      byId(p[1]).addEventListener('input', function () { S[p[0]] = byId(p[1]).value.trim(); schedule(250); });
    });
    Array.prototype.forEach.call(document.querySelectorAll('input[name="ex-group"]'), function (r) {
      r.addEventListener('change', function () { if (r.checked) { S.group = r.value; schedule(0); } });
    });
    byId('ex-more').addEventListener('click', function () { shown += PAGE; drawTable(lastRes, false); });
    byId('ex-reset').addEventListener('click', resetAll);
    byId('ex-empty-reset').addEventListener('click', resetAll);
    byId('ex-copy').addEventListener('click', copyLink);
    window.addEventListener('themechange', function () { if (map) map.invalidateSize(); });

    buildPlaces();
    buildTable();
    fillMethods();
    byId('ex-status').hidden = true;
    byId('ex-filters').hidden = false;
    byId('ex-body').hidden = false;
    initMap();
    syncControls();
    render();
    window.__exploreReady = true;
  }

  function getJson(file) {
    return fetch(file).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }
  Promise.all([getJson('data/derived/sales_all.json'), getJson('data/derived/manifest.json')])
    .then(start)
    .catch(function (e) {
      if (window.console) console.error(e);
      byId('ex-status').textContent = 'The explore section could not load its data. Please refresh the page.';
    });
})();
