/* ============================================================
 * PhishGuard — repro: "fails for amazon/linkedin, shows only 10%,
 * doesn't check pics and txt" (user report after v0.5.2)
 *
 * Run:  node test/repro_brands.js     (from the phishguard folder)
 * ============================================================ */
'use strict';
const fs = require('fs');
const path = require('path');
eval(fs.readFileSync(path.join(__dirname, '..', 'rules.js'), 'utf8'));

function show(label, url, hints, link) {
  const r = link
    ? SurakshitRules.analyzeLink(link.href, link.text, link.pageHost)
    : SurakshitRules.analyze(url, hints || {});
  const f = (r.flags || []).map((x) => x.id + (x.b ? '(' + x.b + ')' : '') + '+' + x.w).join(', ') || '(none)';
  console.log('\n' + label);
  console.log('  ', link ? 'LINK ' + link.href + '  page=' + link.pageHost : url);
  console.log('   -> score ' + r.score + '/100  ' + r.level.toUpperCase());
  console.log('   flags: ' + f);
  return r;
}

console.log('=== A. fake AMAZON — brand ONLY in page text + logo (no brand in URL) ===');
show('A1. fresh SPA, form not rendered yet (no hints at all)',
     'https://account-secure-alerts.com/signin', {});
show('A2. login form + Amazon title + Amazon logo loaded late',
     'https://account-secure-alerts.com/signin',
     { titleBrand: 'Amazon', imgBrands: ['Amazon'], passwordField: true,
       bodyText: 'Your KYC has expired. Update your KYC now to avoid account suspension.' });

console.log('\n=== B. fake LINKEDIN via short CTA links inside a real page ===');
show('B1. lnkd.in link ON real linkedin.com (legit infra, must be safe)',
     null, null, { href: 'https://lnkd.in/eX3mpl', text: 'Read the post', pageHost: 'www.linkedin.com' });
show('B2. same lnkd.in link from a random site (should still warn)',
     null, null, { href: 'https://lnkd.in/eX3mpl', text: 'Read the post', pageHost: 'news.example.com' });

console.log('\n=== C. WhatsApp-lottery scam page — scam lives in the TEXT, no password form ===');
show('C1. lottery + processing-fee text on a cheap TLD',
     'https://lucky-draw-2026.xyz/',
     { bodyText: 'Congratulations! You have won the lucky draw. Pay Rs 2,000 processing fee to claim your prize now.' });

console.log('\n=== D. trusted real sites — how the popup reads them today ===');
show('D1. real amazon.com', 'https://www.amazon.com/', {});
show('D2. real linkedin.com', 'https://www.linkedin.com/feed/', {});
