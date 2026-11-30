/* ============================================================
 * PhishGuard — Node runner for the shared regression cases.
 * Runs the SAME cases as test/test.html (test/cases.js), so the
 * browser page and CI can never diverge. Works from any machine:
 *     node test/rules.node.js
 * Exit code 0 = all green.
 * ============================================================ */
'use strict';
const fs = require('fs');
const path = require('path');

require('./cases.js'); // defines globalThis.PHISHGUARD_CASES
const CASES = globalThis.PHISHGUARD_CASES;
eval(fs.readFileSync(path.join(__dirname, '..', 'rules.js'), 'utf8'));

let pass = 0, total = 0;
function check(ok, label, detail) {
  total++;
  if (ok) pass++;
  console.log(ok ? 'PASS' : 'FAIL', String(detail.score != null ? detail.score : '').padStart(3),
    String(detail.got).padEnd(10), 'exp:' + String(detail.exp).padEnd(10), label,
    '|', (detail.flags || []).join(','));
}

/* ---- page-level: SurakshitRules.analyze() ---- */
for (const [url, hints, exp] of CASES.page) {
  const r = SurakshitRules.analyze(url, hints);
  check(r.level === exp, url, { score: r.score, got: r.level, exp, flags: r.flags.map((f) => f.id) });
}

/* ---- link-level: SurakshitRules.analyzeLink() ---- */
for (const [href, text, pageHost, exp] of CASES.link) {
  const r = SurakshitRules.analyzeLink(href, text, pageHost);
  check(r.level === exp, href + '  («' + text + '»)', {
    score: r.score, got: r.level, exp, flags: (r.flags || []).map((f) => f.id)
  });
}

/* ---- registrable() — used by RDAP + link logic ---- */
for (const [host, exp] of CASES.reg) {
  const got = SurakshitRules.registrable(host);
  total++;
  if (got === exp) pass++;
  console.log(got === exp ? 'PASS' : 'FAIL', 'registrable(' + host + ') =', got, 'exp:', exp);
}

/* ---- brandFromText() — word-boundary matching ---- */
for (const [s, exp] of CASES.btext) {
  const got = SurakshitRules.brandFromText(s);
  total++;
  if (got === exp) pass++;
  console.log(got === exp ? 'PASS' : 'FAIL', 'brandFromText("' + s + '") =', JSON.stringify(got), 'exp:', JSON.stringify(exp));
}

console.log(`${pass}/${total} passed`);
process.exit(pass === total ? 0 : 1);
