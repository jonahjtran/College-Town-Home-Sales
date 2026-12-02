/* Run by scripts/check_interactive.py: computes each case with js/compute.js on
 * data/derived/sales_all.json and compares with the pandas answer. */
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const Calc = require(path.join(root, 'js', 'compute.js'));
const d = JSON.parse(fs.readFileSync(path.join(root, 'data', 'derived', 'sales_all.json'), 'utf8'));
const cases = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));

function close(a, b) { return a === b || (a !== null && b !== null && Math.abs(a - b) < 1e-9); }
const bad = [];
cases.forEach(function (c) {
  let got, ok = true;
  if (c.q === 7 || c.q === 8) {
    got = c.q === 7 ? Calc.q7(d, c.args[0]) : Calc.q8(d, c.args[0], c.args[1]);
    ok = got.rows.length === c.want.rows.length && got.rows.every(function (r, i) {
      const w = c.want.rows[i];
      return r.city === w.city && r.n === w.n && close(r.median, w.median);
    }) && JSON.stringify(got.winners) === JSON.stringify(c.want.winners);
  } else if (c.q === 9) {
    got = Calc.q9(d, c.args[0], c.args[1]);
    ok = JSON.stringify(got.counts) === JSON.stringify(c.want.counts) && got.total === c.want.total;
  } else {
    got = Calc.q10(d, c.args[0], c.args[1], c.args[2]);
    ok = got.n === c.want.n && close(got.median, c.want.median);
  }
  if (!ok) bad.push({ q: c.q, args: c.args });
});
const counts = {};
cases.forEach(function (c) { counts['Q' + c.q] = (counts['Q' + c.q] || 0) + 1; });
if (bad.length) {
  console.log('FAIL: ' + bad.length + ' of ' + cases.length + ' cases differ. First few:', JSON.stringify(bad.slice(0, 5)));
  process.exit(1);
}
console.log('PASS: all ' + cases.length + ' cases match pandas (' + Object.keys(counts).map(function (k) { return k + ' x' + counts[k]; }).join(', ') + ')');
