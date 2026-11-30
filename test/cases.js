/* ============================================================
 * PhishGuard — shared regression cases (v0.4.0)
 * Loaded by BOTH runners so they can never diverge again:
 *   - test/test.html        (browser, via <script src>)
 *   - test/rules.node.js    (Node, via require) — inside the zip
 *
 * Groups:
 *   page  : [url, hints, expectedLevel]        -> SurakshitRules.analyze()
 *   link  : [href, text, pageHost, expected]   -> SurakshitRules.analyzeLink()
 *   reg   : [host, expectedRegistrable]        -> SurakshitRules.registrable()
 *   btext : [surfaceText, expectedBrand]       -> SurakshitRules.brandFromText()
 * ============================================================ */
(function (root) {
  'use strict';

  var PAGE = [
    // --- original detection set ---
    ['https://sbi-kyc-update.xyz/login?ref=sms',                          {},                        'danger'],
    ['https://secure-login.hdfcbank-support.com/verify',                  {},                        'suspicious'],
    ['https://www.onlinesbi.sbi/personal/login',                          {},                        'safe'],
    ['http://192.168.1.7/sbi/login.html',                                 { passwordField: true },   'suspicious'],
    ['https://paytm-offer.icu/cashback',                                  {},                        'danger'],
    ['https://paytmm-offers.icu/cashback',                                {},                        'caution'],
    ['https://hdfc-quickkyc.online/pay',                                  {},                        'danger'],
    ['https://irctc-tourism.com/booking',                                 {},                        'caution'],
    ['https://www.flipkart.com/offers',                                   {},                        'safe'],
    ['https://aadhaar-update-statusportal.gov.in.xyz/pan',                {},                        'danger'],
    ['https://en.wikipedia.org/wiki/Phishing',                            {},                        'safe'],
    // --- India-specific edge (review round 1) ---
    ['https://pmkisan-yojana.top/',                                       {},                        'danger'],
    ['https://indiapost-redelivery.xyz/',                                 {},                        'suspicious'],
    // 26-char host also trips long_host(+10); fee-scam clone verdict is right
    ['https://delhivery-parcel-fee.click/',                               {},                        'danger'],
    ['https://scholarship-apply2026.online/',                             {},                        'suspicious'],
    ['https://pmkisan.gov.in/',                                           {},                        'safe'],
    ['https://docs.google.com/forms/d/e/1/viewform',                      { otpAsk: true },          'caution'],
    // --- false-positive guard: generic words must never become brands ---
    ['https://mybank-secure-login.com/',  { brandText: 'Company policy panel', passwordField: true }, 'safe'],
    // --- v0.3.0 allowlist / keyword fixes ---
    ['https://updates.amazon.com/',                                       {},                        'safe'],
    ['https://pay.google.com/gp/w/home/signup',                           {},                        'safe'],
    ['https://bhim-upi-news.example.com/',                                {},                        'caution'],
    ['https://upi-news.example.com/',                                     {},                        'safe'],
    // --- v0.3.2: RBI moved every bank to *.bank.in (IDRBT-run, banks only) ---
    ['https://sbi.bank.in/',                                              {},                        'safe'],
    ['https://bankofbaroda.bank.in/en',                                   { passwordField: true },   'safe'],
    ['https://sbibank.in/',                                               {},                        'caution'],   // typo of sbi.bank.in, alone = 40 (real phish pages add page hints on top)
    ['https://sbi-online-secure.hdfc-bank.support/',                      {},                        'suspicious'],
    // --- v0.3.2: real-site FPs found by snapshot audit ---
    ['https://www.ncsc.gov.uk/guidance',                                  {},                        'safe'],   // UK gov — gov.<cc> zones are official
    ['https://web.archive.org/web/2006/http://www.pcworld.com/x',         {},                        'safe'],   // public archive hosting old articles
    ['https://corporate.flipkart.net/corporate-home',                     {},                        'safe'],   // Flipkart's own .net corporate site
    ['https://my-gov-portal.xyz/',                                        {},                        'suspicious'],  // gov_fake still catches fake-gov words
    // --- v0.4.0: official zones + fake official suffixes (review round 3) ---
    ['https://pmkisan.nic.in/',                                           {},                        'safe'],       // nic.in is registry-restricted — brand check must skip it
    ['https://gov.in.net/login',                                          {},                        'suspicious'], // official ending mid-host: gov_fake 35 + fake_suffix 35 = 70
    ['https://bank.in.xyz/sbi',                                           {},                        'suspicious'], // bank.in mid-host: bad_tld 25 + fake_suffix 35 = 60
    // --- v0.5.2: courier brands + kit-stamped random tokens + creds ---
    // the user's live screenshot: fake FedEx LOGIN page scored 10/100 before
    ['https://7e3df1-fedex.alerting-services.com/canada/login.html',      {},                        'suspicious'], // brand_fake 40 + random_sub 20 + long_host 10 = 70
    ['https://7e3df1-fedex.alerting-services.com/canada/login.html',      { passwordField: true, brandText: 'FedEx | Login — Select Country' }, 'danger'], // + creds_entry 15 = 85
    // official courier domains must stay clean
    ['https://www.fedex.com/en-in/tracking',                              {},                        'safe'],
    ['https://www.dhl.com/in-en/home.html',                               {},                        'safe'],
    ['https://www.bluedart.com/',                                         {},                        'safe'],
    // random token alone (no brand) = +20 amplifier, stays 'safe' —
    // like brand_mismatch it must not warn on its own (CDN shards
    // such as r1---sn-xxx.googlevideo.com carry similar tokens)
    ['https://a1b2c3.hosting-panel.com/',                                 {},                        'safe'],
    // false-positive guards for the random-token detector:
    ['https://covid19.who.int/',                                          {},                        'safe'],       // one digit<->letter flip — human word
    ['https://backup-checker.example.com/',                               {},                        'safe'],       // 'ups' must NOT brand-match inside 'backup'
    // --- v0.5.3: the SAME kit hit a telecom brand the next day ---
    // cc3339 is pure hex but only 1 letter<->digit flip — the new hex-token detector catches it
    ['https://cc3339-verizon.alerting-services.com/business/signin',      {},                        'suspicious'], // brand_fake 40 + random_sub 20 (hex) + long_host 10 = 70
    ['https://cc3339-verizon.alerting-services.com/business/signin',      { passwordField: true, brandText: 'Verizon Business sign in' }, 'danger'], // + creds_entry 15 = 85
    // official domains of the new global brands stay clean
    ['https://www.verizon.com/',                                          {},                        'safe'],
    ['https://www.paypal.com/signin',                                     {},                        'safe'],
    ['https://spectrum.ieee.org/',                                        {},                        'safe'],       // common word NOT treated as a brand
    // global brand fake + keyword, no token needed
    ['https://paypal-account-verify.xyz/',                                {},                        'danger'],     // brand 40 + bad_tld 25 + keywords 20 = 85
    // hex token with NO brand (abc123 is hex too) = +20 amplifier, stays safe alone
    ['https://abc123.cloudapp.net/',                                      {},                        'safe'],
    // --- v0.5.3 user round: "fails for amazon/linkedin, shows only 10%" ---
    // famous REAL sites are trusted and must stay perfectly safe
    ['https://www.linkedin.com/feed/',                                    {},                        'safe'],
    ['https://www.linkedin.com/login',                                    {},                        'safe'],
    ['https://www.amazon.com/',                                           {},                        'safe'],
    // famous-brand hosts now brand-fake even without a kit token
    ['https://amazon.login-verify.xyz/signin',                            {},                        'danger'],      // brand 40 + bad_tld 25 + kw 'verify' 20 = 85
    ['https://secure-linkedin-verify.top/jobs',                           {},                        'danger'],      // brand 40 + tld 25 + kw 20 + long_host 10 = 95
    ['https://www.amazon.com-security-check.xyz/signin',                  {},                        'danger'],      // brand 40 + tld 25 + long_host 10 = 75
    ['https://www.amazom.com/',                                           {},                        'caution'],     // typo of amazon.com = 40
    // brand ONLY in the page title / logo — the "pics and txt" gap:
    // v0.5.2 scored this exact page 0-10/100 (SAFE) forever
    ['https://account-secure-alerts-online.com/signin',
     { titleBrand: 'Amazon', imgBrands: ['Amazon'], passwordField: true,
       bodyText: 'Your KYC has expired. Update your KYC now to avoid account suspension.' },        'danger'],      // 40 + 10 + 10 + scam_text 15 + creds 15 = 90
    // false-positive guards for the text/image checks:
    // a review site showing an Amazon logo WITHOUT intent stays safe
    ['https://www.gadgetsnow.com/reviews/amazon-echo-review',             { imgBrands: ['Amazon'] }, 'safe'],
    // a news article mentioning a lottery WITHOUT intent stays safe
    ['https://www.thehindu.com/business/weekly-wrap',
     { bodyText: 'Lottery winners lined up at the tax office on Monday.' },                          'safe'],
    // two scam packs on one page = the page IS the scam (no intent needed)
    ['https://lucky-draw-2026.xyz/',
     { bodyText: 'Congratulations! You have won the lucky draw. Pay Rs 2,000 processing fee to claim your prize.' }, 'danger'] // 25 + lucky 20 + scam_text 30 = 75
  ];

  var LINK = [
    /* text says one domain, href goes to another — the classic trick */
    ['https://sbi-kyc.xyz/login',                    'www.sbi.co.in — login here',        'news.example.com', 'danger'],
    /* brand in text, fake destination */
    ['https://pmkisan-xyz.top/receipt.pdf',          'Download PM Kisan receipt',         'example.com',      'danger'],
    ['https://secure-login.hdfcbank-support.com/verify', 'HDFC Bank KYC update',          'example.com',      'danger'],
    /* generic anchors must NEVER flag */
    ['https://google.com',                           'Click here',                        'news.example.com', 'safe'],
    /* official destinations */
    ['https://www.onlinesbi.sbi/login',              'SBI',                               'x.com',            'safe'],
    ['https://netbanking.hdfcbank.com/',             'HDFC Bank netbanking',              'x.com',            'safe'],
    ['https://www.flipkart.com/offers',              'Shop on www.flipkart.com',          'news.com',         'safe'],
    /* shorteners hide the destination */
    ['https://bit.ly/3abc',                          'Offer details',                     'x.com',            'caution'],
    /* v0.5.3: t.co IS X's own shortener — on x.com pages it is same-site */
    ['https://t.co/abc123',                          'news',                              'x.com',            'safe'],
    /* ...but on anybody else's page it still warns */
    ['https://t.co/abc123',                          'news',                              'news.example.com', 'caution'],
    /* UPI payment link to unknown payee */
    ['upi://pay?pa=fraud@ybl&pn=Fake%20Store&cu=INR', 'Pay now',                          'x.com',            'suspicious'],
    /* dangerous schemes */
    ['data:text/html,<script>alert(1)</script>',     'Open',                              'x.com',            'caution'],
    ['javascript:void(0)',                           'Tab 2',                             'x.com',            'safe'],
    ['tel:+911930',                                  'Call 1930',                         'x.com',            'safe'],
    /* APK / app-install scams */
    ['https://evil-cdn.xyz/SBI_Rewards.apk',         'SBI Rewards app',                   'x.com',            'danger'],
    ['intent://pay/#Intent;scheme=upi;end',          'Open app',                          'x.com',            'caution'],
    /* chat hand-offs: warn, never block */
    ['https://wa.me/919876543210',                   'Chat with us',                      'x.com',            'caution'],
    ['https://t.me/somechannel',                     'Join channel',                      'x.com',            'caution'],
    /* shared platforms used for phishing forms */
    ['https://docs.google.com/forms/d/e/1/viewform', 'Feedback form',                     'x.com',            'caution'],
    /* same-host navigation and identical text/href are always safe */
    ['https://news.com/section2',                    'Next page',                         'news.com',         'safe'],
    ['https://example.com/page',                     'https://example.com/page',          'other.org',        'safe'],
    /* --- v0.3.1: brand mention in a NORMAL anchor must stay safe.
     *     News headlines, checkout buttons and social links name
     *     brands all the time — brand_mismatch alone scores 15 (<25),
     *     so: no outline, no tooltip, no click popup.                */
    ['https://www.thehindu.com/business/markets/sbi-rates', 'SBI hikes lending rates by 25 bps', 'news.example.com', 'safe'],
    ['https://www.moneycontrol.com/news/paytm-shares-jump', 'Paytm shares jump after Q2 results', 'news.example.com', 'safe'],
    ['https://pay.mystore.in/checkout',              'Pay with PhonePe',                  'news.example.com', 'safe'],
    ['https://twitter.com/SBIofficial',              'Follow SBI on Twitter',             'news.example.com', 'safe'],
    /* --- v0.3.1: a brand claim counts again once something backs it ---
     * action word in short text (+30) -> 45 caution even on a clean domain */
    ['https://www.example.com/sbi-login',            'Login to SBI',                      'x.com',            'caution'],
    /* the reviewer's flagship: text names a bank, href is a shortener */
    ['https://tinyurl.com/xyz123',                   'www.hdfcbank.com',                  'x.com',            'danger'],
    /* --- v0.3.2: links to the NEW official bank.in zone must be clean,
     *     even with brand + action words in the text --- */
    ['https://sbi.bank.in/',                         'SBI netbanking login',              'x.com',            'safe'],
    ['https://www.onlinesbi.sbi/',                   'SBI KYC update',                    'x.com',            'safe'],
    /* but a look-alike OUTSIDE bank.in still trips: typo of sbi.bank.in (40)
     * + brand claim with action word (45) = 85 */
    ['https://sbibank.in/login',                     'SBI login',                         'x.com',            'danger'],
    /* --- v0.5.3: brand-owned shorteners are NOT hidden destinations ---
     * real linkedin.com is full of lnkd.in anchors — flagging them was a
     * false-positive factory on exactly the famous sites users check */
    ['https://lnkd.in/eX3mpl',                       'Read the post',                     'www.linkedin.com', 'safe'],
    ['https://amzn.to/4kDeals',                      'Today only',                        'www.amazon.in',    'safe'],
    /* ...but the same lnkd.in link from any other site still warns */
    ['https://lnkd.in/eX3mpl',                       'Read the post',                     'news.example.com', 'caution'],
    /* famous official destinations of the new global brands */
    ['https://www.linkedin.com/in/satyanadella',     'Profile',                           'x.com',            'safe'],
    ['https://www.paypal.com/paypalme/xyz',          'Pay with PayPal',                   'x.com',            'safe']
  ];

  var REG = [
    ['secure-login.hdfcbank-support.com', 'hdfcbank-support.com'],
    ['www.onlinesbi.sbi',                 'onlinesbi.sbi'],
    ['a.b.c.gov.in',                      'c.gov.in'],
    ['docs.google.com',                   'google.com'],
    ['sbi.bank.in',                       'bank.in'],
    ['portal.bankofbaroda.bank.in',       'bank.in']
  ];

  var BTEXT = [
    ['privacy policy company panel',           ''],
    ['LIC Policy Login',                       'LIC'],
    ['SBI YONO Login',                         'SBI'],
    ['State Bank of India — Internet Banking', 'SBI'],
    /* v0.3.0: lone "upi" is no longer a brand claim */
    ['UPI payment received',                   '']
  ];

  root.PHISHGUARD_CASES = { page: PAGE, link: LINK, reg: REG, btext: BTEXT };
})(typeof globalThis !== 'undefined' ? globalThis : self);
