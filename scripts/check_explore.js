/* Run by scripts/check_explore.py: computes each filter case with Calc.explore (js/compute.js) on
 * data/derived/sales_all.json and compares with the pandas answer. */
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const Calc = require(path.join(root, 'js', 'compute.js'));
const d = JSON.parse(fs.readFileSync(path.join(root, 'data', 'derived', 'sales_all.json'), 'utf8'));
const cases = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));

function close(a, b) { return a === b || (a !== null && b !== null && Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b))); }
function same(got, want) {
  return got.n === want.n && close(got.price, want.price) && close(got.ppsf, want.ppsf) &&
         close(got.dom, want.dom) && close(got.miles, want.miles);
}
const bad = [];
let checks = 0;
cases.forEach(function (c, k) {
  const f = JSON.parse(JSON.stringify(c.f));
  if (f.loc) f.loc = { kind: f.loc.kind, index: (f.loc.kind === 'campus' ? d.campus_names : d.city_names).indexOf(f.loc.name) };
  const got = Calc.explore(d, f);
  const checkOne = function (label, g, w) {
    checks++;
    if (!same(Calc.summary(g), w)) bad.push({ case: k, where: label, got: Calc.summary(g), want: w });
  };
  checkOne('matching sales', got.all, c.want.all);
  d.campus_names.forEach(function (n, i) { checkOne('campus ' + n, got.campus[i], c.want.campus[n]); });
  d.city_names.forEach(function (n, i) { checkOne('city ' + n, got.city[i], c.want.city[n]); });
  if (got.rows.length !== c.want.all.n) bad.push({ case: k, where: 'row list length' });
});
if (bad.length) {
  console.log('FAIL: ' + bad.length + ' mismatches. First few:', JSON.stringify(bad.slice(0, 3), null, 1));
  process.exit(1);
}
console.log('PASS: ' + cases.length + ' filter settings, ' + checks + ' groups checked, all match pandas');
