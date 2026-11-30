/* ============================================================
 * PhishGuard — rules.js  ·  the detection brain (pure, no deps)
 * Loaded by: background.js (importScripts), content.js (content
 * script), popup/popup.html (<script>), test/test.html (self-test).
 *
 * One global: SurakshitRules.analyze(url, hints) -> res
 *
 * res = {
 *   url, host,
 *   score: 0..100,
 *   level: 'safe' | 'caution' | 'suspicious' | 'danger',
 *   flags: [{ id, w, b }],    // w = weight, b = brand/detail string
 *   age, registered           // filled by background.js (RDAP lookup)
 * }
 * ============================================================ */
(function (root) {
  'use strict';

  /* ---- v0.5.3: global brands scammers impersonate ------------
   * Distinctive keys only — common words (spectrum, target, bell)
   * are deliberately excluded: a word like "spectrum" would flag
   * spectrum.ieee.org as fake-Brand. Each entry's official domain
   * is what the registrable-domain check compares against.       */
  var BRANDS_GLOBAL = [
    { name: 'Verizon',         domain: 'verizon.com',     keys: ['verizon'] },
    { name: 'Comcast',         domain: 'comcast.com',     keys: ['comcast'] },
    { name: 'Xfinity',         domain: 'xfinity.com',     keys: ['xfinity'] },
    { name: 'T-Mobile',        domain: 't-mobile.com',    keys: ['tmobile', 't-mobile'] },
    { name: 'Vodafone',        domain: 'vodafone.com',    keys: ['vodafone'] },
    { name: 'BSNL',            domain: 'bsnl.co.in',      keys: ['bsnl'] },
    { name: 'PayPal',          domain: 'paypal.com',      keys: ['paypal'] },
    { name: 'Microsoft',       domain: 'microsoft.com',   keys: ['microsoft'] },
    { name: 'Facebook',        domain: 'facebook.com',    keys: ['facebook'] },
    { name: 'Instagram',       domain: 'instagram.com',   keys: ['instagram'] },
    { name: 'LinkedIn',        domain: 'linkedin.com',    keys: ['linkedin'] },
    { name: 'eBay',            domain: 'ebay.com',        keys: ['ebay'] },
    { name: 'Walmart',         domain: 'walmart.com',     keys: ['walmart'] },
    { name: 'Chase',           domain: 'chase.com',       keys: ['chase'] },
    { name: 'Wells Fargo',     domain: 'wellsfargo.com',  keys: ['wellsfargo', 'wells-fargo'] },
    { name: 'Bank of America', domain: 'bankofamerica.com', keys: ['bankofamerica', 'bofa'] },
    { name: 'Citibank',        domain: 'citibank.com',    keys: ['citibank', 'citi'] },
    { name: 'HSBC',            domain: 'hsbc.com',        keys: ['hsbc'] },
    { name: 'Barclays',        domain: 'barclays.co.uk',  keys: ['barclays'] },
    { name: 'Royal Mail',      domain: 'royalmail.com',   keys: ['royalmail', 'royal-mail'] },
    { name: 'Canada Post',     domain: 'canadapost.ca',   keys: ['canadapost', 'canada-post'] },
    { name: 'Evri',            domain: 'evri.com',        keys: ['evri'] },
    { name: 'Discord',         domain: 'discord.com',     keys: ['discord'] },
    { name: 'Telegram',        domain: 'telegram.org',    keys: ['telegram'] },
    { name: 'Steam',           domain: 'steampowered.com', keys: ['steampowered', 'steamcommunity'] }
  ];

  /* ---- Brands scammers impersonate in India ---------------- */
  var BRANDS = [
    { name: 'SBI',             domain: 'onlinesbi.sbi',   keys: ['sbi', 'state bank', 'yono'] },
    { name: 'HDFC Bank',       domain: 'hdfcbank.com',    keys: ['hdfc', 'hdfcbank', 'hdfc-bank'] },
    { name: 'ICICI Bank',      domain: 'icicibank.com',   keys: ['icici', 'icicibank', 'icici-bank'] },
    { name: 'Axis Bank',       domain: 'axisbank.com',    keys: ['axisbank', 'axis-bank'] },
    { name: 'Kotak Mahindra',  domain: 'kotak.com',       keys: ['kotak'] },
    { name: 'Punjab National', domain: 'pnbindia.in',     keys: ['pnbindia', 'pnb'] },
    { name: 'Paytm',           domain: 'paytm.com',       keys: ['paytm', 'paytmbank', 'paytm-bank'] },
    { name: 'PhonePe',         domain: 'phonepe.com',     keys: ['phonepe', 'phone-pe'] },
    { name: 'Google Pay',      domain: 'pay.google.com',  keys: ['googlepay', 'google-pay', 'gpay'] },
    { name: 'BHIM/UPI (NPCI)', domain: 'npci.org.in',     keys: ['bhim', 'npci'] },  /* lone 'upi' removed v0.3.0: any host with the word "upi" is not necessarily NPCI */
    { name: 'IRCTC',           domain: 'irctc.co.in',     keys: ['irctc'] },
    { name: 'Aadhaar / UIDAI', domain: 'uidai.gov.in',    keys: ['aadhaar', 'aadhar', 'uidai'] },
    { name: 'PAN / NSDL',      domain: 'onlineservices.nsdl.com', keys: ['pan-card', 'pancard', 'pan', 'nsdl'] },
    { name: 'Income Tax Dept', domain: 'incometax.gov.in', keys: ['incometax', 'income-tax'] },
    { name: 'Amazon',          domain: 'amazon.in',       keys: ['amazon'] },
    { name: 'Flipkart',        domain: 'flipkart.com',    keys: ['flipkart'] },
    { name: 'Jio',             domain: 'jio.com',         keys: ['jio'] },
    { name: 'Airtel',          domain: 'airtel.in',       keys: ['airtel'] },
    { name: 'LIC',             domain: 'licindia.in',     keys: ['lic'] },
    { name: 'WhatsApp',        domain: 'whatsapp.com',    keys: ['whatsapp'] },
    { name: 'Netflix',         domain: 'netflix.com',     keys: ['netflix'] },
    { name: 'India Post',      domain: 'indiapost.gov.in', keys: ['indiapost', 'india-post', 'speedpost', 'post-office'] },
    { name: 'Delhivery',       domain: 'delhivery.com',   keys: ['delhivery'] },
    /* v0.5.2: global couriers — the "customs / redelivery fee" scam
     * family impersonates them exactly like Indian banks (screenshot
     * bug: 7e3df1-fedex.alerting-services.com scored only 10/100
     * because FedEx was unknown, so brand_fake never fired).        */
    { name: 'FedEx',           domain: 'fedex.com',       keys: ['fedex', 'fed-ex'] },
    { name: 'DHL',             domain: 'dhl.com',         keys: ['dhl'] },
    { name: 'UPS',             domain: 'ups.com',         keys: ['ups'] },
    { name: 'USPS',            domain: 'usps.com',        keys: ['usps'] },
    { name: 'Blue Dart',       domain: 'bluedart.com',    keys: ['bluedart', 'blue-dart'] },
    { name: 'DTDC',            domain: 'dtdc.com',        keys: ['dtdc'] },
    { name: 'Ecom Express',    domain: 'ecomexpress.in',  keys: ['ecomexpress', 'ecom-express'] },
    { name: 'XpressBees',      domain: 'xpressbees.com',  keys: ['xpressbees', 'xpress-bees'] },
    { name: 'PM Kisan',        domain: 'pmkisan.gov.in',  keys: ['pmkisan', 'pm-kisan', 'kisan'] },
    { name: 'Ayushman / PM-JAY', domain: 'pmjay.gov.in',  keys: ['ayushman', 'pmjay'] }
  ];
  /* v0.5.3: global brands are concatenated onto the India list */
  BRANDS = BRANDS.concat(BRANDS_GLOBAL);

  /* ---- Official domains we never warn about ----------------
   * 'bank.in' covers every regulated Indian bank: RBI directed all
   * banks to move to *.bank.in by Oct 31 2025 (IDRBT is the sole
   * registrar, only regulated banks get a name there), so the whole
   * zone is trusted. registrable('sbi.bank.in') -> 'bank.in', so one
   * ALLOW entry covers SBI, PNB, BoB, Canara … and future banks. */
  var ALLOW = {
    'onlinesbi.sbi': 1, 'sbi.co.in': 1, 'sbicard.com': 1, 'bank.in': 1,
    'hdfcbank.com': 1, 'icicibank.com': 1, 'axisbank.com': 1,
    'kotak.com': 1, 'pnbindia.in': 1, 'bankofbaroda.in': 1,
    'paytm.com': 1, 'paytmbank.com': 1, 'phonepe.com': 1,
    'npci.org.in': 1, 'bhimupi.org.in': 1,
    'irctc.co.in': 1, 'uidai.gov.in': 1, 'incometax.gov.in': 1,
    'onlineservices.nsdl.com': 1, 'nsdl.co.in': 1,
    'amazon.in': 1, 'amazon.com': 1, 'flipkart.com': 1, 'flipkart.net': 1, 'jio.com': 1, 'airtel.in': 1,
    'licindia.in': 1, 'whatsapp.com': 1, 'netflix.com': 1,
    'google.com': 1, 'youtube.com': 1, 'facebook.com': 1, 'instagram.com': 1,
    'microsoft.com': 1, 'apple.com': 1, 'archive.org': 1,
    'rbi.org.in': 1, 'sebi.gov.in': 1, 'gst.gov.in': 1,
    'epfindia.gov.in': 1, 'indianrail.gov.in': 1,
    'mygov.in': 1, 'india.gov.in': 1,
    'indiapost.gov.in': 1, 'pmkisan.gov.in': 1, 'pmjay.gov.in': 1,
    'scholarships.gov.in': 1, 'delhivery.com': 1, 'sarkariresult.com': 1,
    /* v0.5.2: official courier domains (parcel-fee scam targets) */
    'fedex.com': 1, 'dhl.com': 1, 'ups.com': 1, 'usps.com': 1,
    'bluedart.com': 1, 'dtdc.com': 1, 'ecomexpress.in': 1, 'xpressbees.com': 1,
    /* v0.5.3: official domains of the global brand list */
    'verizon.com': 1, 'comcast.com': 1, 'xfinity.com': 1, 't-mobile.com': 1,
    'vodafone.com': 1, 'bsnl.co.in': 1, 'paypal.com': 1, 'microsoft.com': 1,
    'facebook.com': 1, 'instagram.com': 1, 'linkedin.com': 1, 'ebay.com': 1,
    'walmart.com': 1, 'chase.com': 1, 'wellsfargo.com': 1, 'bankofamerica.com': 1,
    'citibank.com': 1, 'citi.com': 1, 'hsbc.com': 1, 'barclays.co.uk': 1,
    'royalmail.com': 1, 'canadapost.ca': 1, 'evri.com': 1, 'discord.com': 1,
    'telegram.org': 1, 'steampowered.com': 1, 'steamcommunity.com': 1
  };

  /* ---- Shared hosting / shorteners: never trust them, even when
   *      the parent company (e.g. google.com) is allowlisted ----- */
  var SHARED_HOSTS = [
    'docs.google.com', 'sites.google.com', 'forms.gle',
    'github.io', 'blogspot.com', 'wordpress.com', 'wixsite.com',
    'bit.ly', 'tinyurl.com', 'linktr.ee', 'cutt.ly', 'rb.gy', 't.ly',
    'rebrand.ly', 'is.gd', 'shorturl.at', 'tiny.cc'
  ];

  /* ---- Fake government schemes: gov-flavoured words on a
   *      domain that is NOT an official gov domain ---------------
   *      Official = *.gov.in / *.nic.in, bare .gov (usa.gov), or
   *      any country-run *.gov.<cc> (gov.uk, gov.au …). Those
   *      zones are registry-restricted to real governments. */
  var GOV_WORDS = ['yojana', 'yojna', 'sarkari', 'govt', 'government',
                   'scholarship', 'ayushman', 'kisan', 'pension', 'nrega', 'ration'];
  var GOV_TLD = /(^|\.)((gov|nic)\.in|gov(\.[a-z]{2})?)$/;

  /* ---- Typo-squat targets (levenshtein distance <= 2) ------ */
  var FAMOUS = [
    'onlinesbi.sbi', 'sbi.co.in', 'sbi.bank.in', 'hdfcbank.com', 'icicibank.com',
    'axisbank.com', 'paytm.com', 'phonepe.com', 'irctc.co.in',
    'uidai.gov.in', 'amazon.in', 'amazon.com', 'flipkart.com', 'google.com',
    'whatsapp.com', 'facebook.com', 'instagram.com', 'incometax.gov.in',
    'fedex.com', 'dhl.com', 'ups.com', 'usps.com', 'bluedart.com',
    'linkedin.com', 'paypal.com', 'netflix.com'
  ];

  /* ---- v0.5.3: brand-OWNED shorteners -----------------------
   * lnkd.in IS LinkedIn, t.co IS X/Twitter, amzn.to IS Amazon.
   * Real linkedin.com pages are full of lnkd.in anchors — flagging
   * them as "hidden destination" was a false positive factory on
   * exactly the famous sites people check first. */
  var OWN_SHORT = {
    'linkedin.com': ['lnkd.in'],
    'twitter.com': ['t.co'], 'x.com': ['t.co'],
    'amazon.in': ['amzn.to'], 'amazon.com': ['amzn.to'],
    'google.com': ['goo.gl', 'g.co']
  };

  /* ---- v0.5.3: scam PHRASE packs for the page text ---------
   * Multi-word phrases on purpose: single words ("lottery",
   * "winner") appear in news headlines every day. Two packs on
   * one page = the page IS the scam, not a news report about one. */
  var SCAM_PACKS = [
    ['lottery', /(you\s*have\s*(been\s*)?(won|selected)|lucky\s*draw|lottery|jackpot|prize\s*(amount|of|money)|claim\s*your\s*(prize|reward|gift)|congratulations[!,.]+\s*(you|dear|winner))/i],
    ['kyc', /((kyc|re-?\s?kyc)\s*(has\s*)?(is\s*)?(expired|pending|suspended|blocked|incomplete|due|required)|update\s*(your\s*)?kyc|verify\s*your\s*kyc|kyc\s*verification\s*(required|needed|pending))/i],
    ['fee', /(processing\s*fee|registration\s*fee|customs\s*(fee|charge|duty)|delivery\s*fee|redelivery\s*(fee|charge)|shipping\s*fee|courier\s*fee|nominal\s*(fee|charge)|pay\s*(₹|rs\.?\s|inr)\s?[0-9])/i],
    ['job', /(earn\s*(₹|rs\.?\s|inr)?\s?[0-9][^.]{0,30}(per\s*(day|week)|daily|weekly)|work\s*from\s*home[^.]{0,30}earn|part[\s-]*time\s*job|prepaid\s*(task|job))/i],
    ['otp', /(share\s*(your\s*)?otp|confirm\s*(your\s*)?otp|enter\s*(your\s*)?otp\s*(to|for|in)|otp\s*(is\s*)?(required|needed)\s*to)/i],
    ['govt', /(pm\s?kisan\s*(beneficiary|status|payment|list)|ayushman\s*card|free\s*(yojana|tablet|laptop|smartphone)|sarkari\s*yojana\s*(apply|online|form))/i]
  ];
  /* returns at most 2 pack names — 2 categories is enough evidence */
  function scamPacks(text) {
    var t = String(text || '');
    if (t.length < 12) return [];
    var out = [];
    for (var i = 0; i < SCAM_PACKS.length; i++) {
      if (SCAM_PACKS[i][1].test(t)) out.push(SCAM_PACKS[i][0]);
      if (out.length >= 2) break;
    }
    return out;
  }

  /* friendly names for trusted hosts that are not a BRANDS entry */
  var TRUST_NAMES = {
    'google.com': 'Google', 'youtube.com': 'YouTube', 'apple.com': 'Apple',
    'amazon.com': 'Amazon', 'microsoft.com': 'Microsoft',
    'twitter.com': 'X / Twitter', 'archive.org': 'Internet Archive'
  };
  function trustedName(reg) {
    for (var i = 0; i < BRANDS.length; i++) {
      if (registrable(BRANDS[i].domain) === reg) return BRANDS[i].name;
    }
    return TRUST_NAMES[reg] || '';
  }

  /* ---- Multi-part TLDs, for registrable-domain math -------- */
  var SLD = {
    'co.in': 1, 'gov.in': 1, 'nic.in': 1, 'org.in': 1, 'net.in': 1,
    'ac.in': 1, 'edu.in': 1, 'res.in': 1, 'firm.in': 1, 'gen.in': 1,
    'in.net': 1, 'com.au': 1, 'co.uk': 1, 'co.jp': 1, 'com.br': 1, 'com.sg': 1
  };

  /* ---- Cheap TLDs abused by scammers ----------------------- */
  var TLD_HIGH = { xyz: 25, top: 25, icu: 25, cfd: 25, click: 25, loan: 25,
                   work: 25, live: 25, rest: 25, buzz: 25, monster: 25,
                   cam: 25, quest: 25, sbs: 25, zip: 25, mov: 25,
                   tk: 25, ml: 25, ga: 25, cf: 25, gq: 25 };
  var TLD_MED  = { info: 15, site: 15, online: 15, store: 15, shop: 15,
                   fit: 15, bar: 15, gdn: 15, mom: 15, lol: 15, cyou: 15, surf: 15 };

  /* ---- Scam keywords ---------------------------------------
   * KW_HOST: only make sense in the host itself.
   * KW_ANY : strong scam words — scan host AND path.          */
  var KW_HOST = ['kyc', 'rekyc', 're-kyc', 'update', 'verify', 'yono'];
  var KW_ANY  = ['suspend', 'blocked', 'unblock', 'expire', 'refund',
                 'lottery', 'lucky', 'winner', 'prize', 'cashback', 'kbc'];
  var KW_PATH = ['kyc', 'verify', 'suspend', 'blocked', 'lottery', 'lucky',
                 'winner', 'refund', 'otp', 'pan-card', 'aadhaar', 'upi-'];

  /* ---- Link-scanner constants (v0.3.0) ---------------------
   * The link scanner judges every clickable thing on a page.
   * Its findings use their own weights (LINK_W) so a page full of
   * slightly odd links can never push the PAGE score to danger —
   * news sites and Wikipedia link to scam domains every day.      */
  var LINK_SHORTENERS = { 'bit.ly': 1, 'tinyurl.com': 1, 'cutt.ly': 1, 'rb.gy': 1,
    't.ly': 1, 'is.gd': 1, 'shorturl.at': 1, 'tiny.cc': 1, 'rebrand.ly': 1,
    't.co': 1, 'goo.gl': 1, 'ow.ly': 1, 'bit.do': 1, 'lnkd.in': 1 };
  var CHAT_HOSTS = { 'wa.me': 1, 'api.whatsapp.com': 1, 'chat.whatsapp.com': 1,
    't.me': 1, 'telegram.me': 1, 'm.me': 1, 'ig.me': 1 };
  /* redirect wrappers that hide the real destination in a ?u=/?q=/?url= param */
  var WRAPPERS = { 'l.facebook.com': 1, 'lm.facebook.com': 1, 'l.instagram.com': 1, 'href.li': 1 };
  /* domains written inside link text, e.g. "www.sbi.co.in — login here" */
  var DOMAIN_RE = /\b(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+(?:com|in|co|net|org|gov|info|xyz|top|icu|online|site|store|app|me|sbi|click|io)\b/g;
  /* anchors whose text says nothing about the destination — never flag these */
  var GENERIC_TEXT = /^(click\s*here|click|here|read\s*more|more|learn\s*more|download|open|view|submit|go|link|apply|get|next|previous|यहाँ\s*क्लिक\s*करें|यहाँ\s*क्लिक|क्लिक\s*करें|डाउनलोड|अभी\s*खोलें|देखें|पढ़ें)$/i;

  /* ---- Link weights (separate from page weights W) ---------
   * brand_mismatch must stay BELOW 25 on its own (v0.3.1): news
   * sites and shops mention brands in normal anchors all the time
   * ("SBI hikes rates" -> thehindu.com, "Pay with PhonePe" -> a
   * checkout). It only reaches caution level when a SECOND signal
   * backs it up — see the boost step in analyzeLink().            */
  var LINK_W = {
    text_mismatch: 35,   /* link text names one site, href goes elsewhere   */
    brand_mismatch: 15,  /* short CTA text claims a brand, href is not it   */
    brand_backed: 30,    /* +30 when another signal backs the brand claim   */
    apk_file: 50,        /* .apk download outside the Play Store            */
    intent_link: 30,     /* intent:// app-open / install link               */
    upi_collect: 50,     /* upi://pay link — money moves on click           */
    shortener: 25,       /* real destination hidden                         */
    chat_redirect: 25,   /* wa.me / t.me hand-off — warn, never block       */
    data_url: 45,        /* data:text/html — a page inside a link           */
    js_scheme: 15,       /* javascript: with real code (void(0) is ignored)  */
    shared_link: 15      /* shared platform hosting the link target          */
  };
  /* action words that make a brand claim feel like a lure — only
   * counted in SHORT link text (<= 8 words, same gate as the claim) */
  var ACTION_RE = /\b(login|log\s?in|sign\s?in|kyc|update|verify|claim|download|refund)\b/i;

  /* ---- Weights --------------------------------------------- */
  var W = {
    brand_fake: 40, typo_brand: 40, ip_host: 35, punycode: 30,
    url_keywords: 20, insecure_login: 35, external_form: 25,
    otp_ask: 20, upi_ask: 15, urgency: 15, deep_subdomains: 15,
    many_hyphens: 10, long_host: 10, new_domain: 30,
    gov_fake: 35, fake_suffix: 35, upi_receive: 25, parcel_fee: 20, shared_host: 10,
    /* v0.5.2: machine-generated subdomain token + credentials on a
     * host that is ALREADY suspicious (password-harvest escalation) */
    random_sub: 20, creds_entry: 15,
    /* v0.5.3: scam phrases found in the page TEXT (lottery / KYC /
     * fee / job / OTP / fake-govt packs) — 15 per pack, max 2 packs */
    scam_text: 15
  };

  /* ---- v0.5.2/0.5.3: machine-generated subdomain tokens -----
   * Phishing kits stamp a random token into a subdomain:
   *   7e3df1-fedex.alerting-services.com
   *   cc3339-verizon.alerting-services.com
   * Two independent detectors, either one fires (+20):
   *   1. HEX TOKEN  - a hyphen-split token that is pure hex
   *      (chars 0-9a-f only), >= 6 chars, mixing letters AND
   *      digits. Kit tokens cc3339 / 7e3df1 / a1b2c3 are all
   *      hex; human words (covid19, test123) contain letters
   *      outside [0-9a-f] or no digits, so they stay clean.
   *   2. CLASS FLIPS - any label where digit<->letter class
   *      alternates >= 3 times (catches non-hex tokens like
   *      x9k2m4). "covid19" flips once, "test123" once.       */
  function randomTokenLabel(host) {
    var labels = host.split('.');
    for (var i = 0; i < labels.length; i++) {
      var l = labels[i];
      if (l === 'www' || l.length < 6) continue;
      var parts = l.split('-');
      for (var p = 0; p < parts.length; p++) {
        var t = parts[p];
        if (t.length >= 6 && /^[0-9a-f]+$/.test(t) &&
            /[a-f]/.test(t) && /[0-9]/.test(t)) return l;
      }
      if (!/[a-z]/.test(l) || !/[0-9]/.test(l)) continue;
      var flips = 0;
      for (var j = 1; j < l.length; j++) {
        var dPrev = /[0-9]/.test(l.charAt(j - 1));
        var dNow = /[0-9]/.test(l.charAt(j));
        if (dPrev !== dNow) flips++;
      }
      if (flips >= 3) return l;
    }
    return '';
  }

  function registrable(host) {
    var p = host.split('.');
    if (p.length <= 2) return host;
    var last2 = p.slice(-2).join('.');
    var last3 = p.slice(-3).join('.');
    return SLD[last2] ? last3 : last2;
  }

  function lev(a, b) {
    var m = a.length, n = b.length, i, j;
    if (!m) return n;
    if (!n) return m;
    var prev = [];
    for (j = 0; j <= n; j++) prev[j] = j;
    for (i = 1; i <= m; i++) {
      var cur = [i];
      for (j = 1; j <= n; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1,
                          prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      prev = cur;
    }
    return prev[n];
  }

  function sharedHost(host) {
    for (var i = 0; i < SHARED_HOSTS.length; i++) {
      var h = SHARED_HOSTS[i];
      if (host === h || host.slice(-(h.length + 1)) === '.' + h) return true;
    }
    return false;
  }

  /* ---- Official registry-restricted zones (v0.4.0) ---------
   * Ordinary people and companies CANNOT register inside
   * *.gov.in / *.nic.in (NIC runs both) or *.bank.in (RBI/IDRBT —
   * regulated banks only). So the brand check must never fire
   * there: pmkisan.nic.in IS the government's real PM Kisan
   * portal, and a "brand" inside those zones is always genuine.
   * Label-based on purpose: 'pmkisan-gov.in' does NOT end with
   * the labels gov + in, so look-alikes stay flagged. */
  function officialZone(host) {
    var l = host.split('.');
    if (l.length < 3) return false;
    var last2 = l[l.length - 2] + '.' + l[l.length - 1];
    return last2 === 'gov.in' || last2 === 'nic.in' || last2 === 'bank.in';
  }

  /* The mirror-image trick: an official ending buried MID-host
   * with MORE labels after it — gov.in.net, bank.in.xyz,
   * sbi.co.in.evil.com. Nothing outside those registries can own
   * such a name, so it is always deliberate imitation (+35).
   * co.in is publicly registrable, so it only counts when it is
   * NOT at the end (sbi.co.in stays trusted). */
  function fakeOfficialSuffix(host) {
    var l = host.split('.');
    for (var i = 0; i + 2 < l.length; i++) {
      var pair = l[i] + '.' + l[i + 1];
      if (pair === 'gov.in' || pair === 'nic.in' ||
          pair === 'bank.in' || pair === 'co.in') return pair;
    }
    return '';
  }

  function sumScore(res) {
    var s = 0;
    for (var i = 0; i < res.flags.length; i++) s += res.flags[i].w;
    res.score = Math.min(100, s);
    return level(res);
  }

  function keyHit(hay, key) {
    return new RegExp('(^|[^a-z0-9])' + key.replace(/[-]/g, '\\-') + '([^a-z0-9]|$)').test(hay);
  }

  /* Brand claimed in page TEXT — word-boundary matching only.
   * Call it on a small surface (title + h1/h2/h3 + logo alt),
   * never on the whole body: that kills false positives like
   * "poLICy" → LIC or "comPANy" → PAN. */
  function brandFromText(surface) {
    var s = String(surface || '').toLowerCase();
    if (!s) return '';
    for (var i = 0; i < BRANDS.length; i++) {
      var br = BRANDS[i];
      for (var k = 0; k < br.keys.length; k++) {
        if (keyHit(s, br.keys[k])) return br.name;
      }
    }
    return '';
  }

  function level(res) {
    var s = res.score;
    res.level = s >= 75 ? 'danger' : s >= 50 ? 'suspicious' : s >= 25 ? 'caution' : 'safe';
    return res;
  }

  /* Should "Continue anyway" remember the EXACT URL instead of the
   * whole site? Shorteners and shared hosts host endless different
   * pages, so trusting the host once would whitelist everything on
   * it for the session (a bit.ly click must not clear bit.ly). */
  function exactAllow(host) {
    var h = String(host || '').toLowerCase().replace(/^www\./, '');
    if (!h) return false;
    if (sharedHost(h)) return true;
    return !!LINK_SHORTENERS[h];
  }

  /* ================= the one public function ================ */
  function analyze(url, hints) {
    hints = hints || {};
    var res = {
      url: String(url || ''), host: '', score: 0, level: 'safe',
      flags: [], age: hints.age, registered: hints.registered
    };
    var u;
    try { u = new URL(res.url); } catch (e) { return level(res); }
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return level(res);
    var host = (u.hostname || '').toLowerCase();
    res.host = host;
    if (!host) return level(res);

    var reg = registrable(host);
    var shared = sharedHost(host);
    var allow = !!ALLOW[reg] && !shared;
    var official = officialZone(host);
    var isIp = /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) || host.charAt(0) === '[';
    var flags = res.flags;
    function add(id, w, b) { if (w > 0) flags.push({ id: id, w: w, b: b }); }

    /* 1) raw IP instead of a domain */
    if (isIp) add('ip_host', W.ip_host);

    /* 2) punycode look-alikes */
    if (host.indexOf('xn--') !== -1) add('punycode', W.punycode);

    /* 2b) content hosted on shared platforms / shorteners —
     *     scammers abuse these, so never inherit the parent's trust */
    if (shared) add('shared_host', W.shared_host, host);

    if (!allow) {
      /* 3) cheap TLDs commonly abused */
      var tld = host.slice(host.lastIndexOf('.') + 1);
      if (TLD_HIGH[tld]) add('bad_tld', TLD_HIGH[tld], '.' + tld);
      else if (TLD_MED[tld]) add('bad_tld', TLD_MED[tld], '.' + tld);

      /* 4) brand name inside the host, but not the official domain */
      var i, br, k, hit;
      for (i = 0; i < BRANDS.length; i++) {
        br = BRANDS[i];
        hit = false;
        for (k = 0; k < br.keys.length; k++) {
          if (keyHit(host, br.keys[k])) { hit = true; break; }
        }
        if (hit && reg !== br.domain && !official) { add('brand_fake', W.brand_fake, br.name); break; }
      }

      /* 4b) brand claimed on the page itself — matched with word
       *     boundaries on a small surface (title/headings/logo alt),
       *     and only counts when the page wants credentials */
      var hasBrand = flags.some(function (f) { return f.id === 'brand_fake'; });
      if (!hasBrand && !official && hints.brandText && (hints.passwordField || hints.otpAsk)) {
        var bn = brandFromText(hints.brandText);
        if (bn && reg !== BRANDS.filter(function (b) { return b.name === bn; })[0].domain) {
          add('brand_fake', W.brand_fake, bn);
          hasBrand = true;
        }
      }

      /* 4e) v0.5.3 "pics and txt" check: the page shows a big brand
       *     NAME (title) or a brand LOGO (image hosted on the brand's
       *     own domains / alt-named for the brand) while the address
       *     belongs to nobody — the classic look-alike kit. Fires
       *     only with INTENT (password / OTP / UPI / urgency / parcel
       *     fee), so a news article about Amazon never trips it. */
      var intent = hints.passwordField || hints.otpAsk || hints.upiAsk ||
                   hints.upiReceive || hints.urgency || hints.parcelFee;
      if (!hasBrand && !official && intent) {
        var tBr = hints.titleBrand ||
                  (hints.imgBrands && hints.imgBrands.length ? hints.imgBrands[0] : '') || '';
        if (tBr) {
          var tB = null;
          for (var tb = 0; tb < BRANDS.length; tb++) {
            if (BRANDS[tb].name === tBr) { tB = BRANDS[tb]; break; }
          }
          if (tB && reg !== tB.domain) {
            var hostAlready = false;
            for (var tk = 0; tk < tB.keys.length; tk++) {
              if (keyHit(host, tB.keys[tk])) { hostAlready = true; break; }
            }
            if (!hostAlready) {
              add('brand_fake', W.brand_fake, tB.name + ' name/logo on page');
              hasBrand = true;
            }
          }
        }
      }

      /* 4f) v0.5.3 scam phrases in the page TEXT. One pack fires only
       *     with intent; two packs anywhere = the page IS the scam.
       *     One flag, weight 15/30 — text alone can never reach
       *     danger without URL evidence. */
      if (!official && hints.bodyText) {
        var packs = scamPacks(hints.bodyText);
        if (packs.length === 2 ||
            (packs.length === 1 && (intent || hints.externalFormAction))) {
          add('scam_text', W.scam_text * packs.length, packs.join(', '));
        }
      }

      /* 4c) fake government schemes: gov words without a gov domain */
      if (!GOV_TLD.test(host)) {
        var gw = [];
        for (i = 0; i < GOV_WORDS.length; i++) {
          if (host.indexOf(GOV_WORDS[i]) !== -1) gw.push(GOV_WORDS[i]);
        }
        if (keyHit(host, 'gov')) gw.push('gov');
        if (gw.length) add('gov_fake', W.gov_fake, gw.slice(0, 3).join(', '));
      }

      /* 4d) official suffix IMITATION (v0.4.0): gov.in.net,
       *     bank.in.xyz, sbi.co.in.evil.com … an official ending
       *     mid-host can only be a deliberate fake (+35). */
      var imitated = fakeOfficialSuffix(host);
      if (imitated) add('fake_suffix', W.fake_suffix, imitated + ' mid-host');

      /* 5) typo-squatting: 1–2 letters away from a famous domain */
      for (i = 0; i < FAMOUS.length; i++) {
        var d = lev(reg, FAMOUS[i]);
        if (d > 0 && d <= 2 && reg.length >= 7) {
          add('typo_brand', W.typo_brand, FAMOUS[i]);
          break;
        }
      }

      /* 6) scam keywords in host and/or path */
      var found = [];
      var path = u.pathname.toLowerCase();
      var hay = host + ' ' + path;
      var i2, k, seen = {};
      for (i2 = 0; i2 < KW_HOST.length; i2++) {
        if (host.indexOf(KW_HOST[i2]) !== -1 && !seen[KW_HOST[i2]]) {
          seen[KW_HOST[i2]] = 1; found.push(KW_HOST[i2]);
        }
      }
      for (i2 = 0; i2 < KW_ANY.length; i2++) {
        if (hay.indexOf(KW_ANY[i2]) !== -1 && !seen[KW_ANY[i2]]) {
          seen[KW_ANY[i2]] = 1; found.push(KW_ANY[i2]);
        }
      }
      for (i2 = 0; i2 < KW_PATH.length; i2++) {
        k = KW_PATH[i2];
        if (keyHit(path, k) && !seen[k]) { seen[k] = 1; found.push(k); }
      }
      if (found.length) add('url_keywords', W.url_keywords, found.slice(0, 3).join(', '));
    }

    /* 7) page-level hints (from content.js scan) */
    if (hints.passwordField && u.protocol === 'http:') add('insecure_login', W.insecure_login);
    if (hints.externalFormAction && (hints.passwordField || hints.otpAsk)) {
      add('external_form', W.external_form);
    }
    if (hints.otpAsk) add('otp_ask', W.otp_ask);
    if (hints.upiAsk) add('upi_ask', W.upi_ask);
    if (hints.urgency) add('urgency', W.urgency);
    if (hints.parcelFee) add('parcel_fee', W.parcel_fee);
    if (hints.upiReceive) add('upi_receive', W.upi_receive);

    /* 8) structural tricks (meaningless for raw IPs) */
    if (!isIp) {
      var labels = host.split('.');
      var core = labels.filter(function (l) { return l !== 'www'; });
      if (core.length >= 4) add('deep_subdomains', W.deep_subdomains);
      if ((host.match(/-/g) || []).length >= 3) add('many_hyphens', W.many_hyphens);
      if (host.length >= 26) add('long_host', W.long_host);
      /* v0.5.2: random kit-stamped token in a subdomain
       * (7e3df1-fedex.alerting-services.com) — catches short hosts
       * that every other structural check lets through */
      var tok = randomTokenLabel(host);
      if (tok) add('random_sub', W.random_sub, tok);
    }

    /* 9) domain age (hints.age filled by background.js) */
    if (typeof res.age === 'number') {
      if (res.age < 30) add('new_domain', W.new_domain, String(res.age));
      else if (res.age < 90) add('new_domain', W.new_domain / 2, String(res.age));
    }

    /* 10) v0.5.2 credentials escalation: a password form on a host
     * that is ALREADY suspicious (>= 50 from URL signals) is the
     * signature of a credential-harvest page — the screenshot bug:
     * a fake FedEx LOGIN page with a password box scored "safe".
     * Skipped for http (insecure_login already covers it), raw IPs
     * and allowlisted/official hosts. */
    if (!allow && !isIp && u.protocol === 'https:' && hints.passwordField) {
      var sPre = 0;
      for (f2 = 0; f2 < flags.length; f2++) sPre += flags[f2].w;
      if (sPre >= 50) add('creds_entry', W.creds_entry);
    }

    var s = 0, f2;
    if (allow) {
      /* v0.5.3: trusted domain — zero noise, zero score, and a
       * dedicated "Trusted — official site" state in the popup. The
       * old capped "10/100" read like a glitch on amazon.com and
       * linkedin.com ("why does it only show 10%?"). */
      res.flags = [];
      res.score = 0;
      res.trusted = true;
      res.trustedBrand = trustedName(reg);
    } else {
      for (f2 = 0; f2 < flags.length; f2++) s += flags[f2].w;
      res.score = Math.min(100, s);
    }
    return level(res);
  }

  /* ================= link scanner (v0.3.0) ==================
   * Judges ONE clickable thing: <a>, <button formaction>, form.
   * Pure + dependency-free, so test/cases.js can test it in a
   * browser tab AND under Node with zero mocking.
   *
   * res = { href, host, score, level, flags:[{id,w,b}], link:true }
   *
   * Order of checks:
   *   0  tel:/mailto:/sms:, no-op javascript:  -> always safe
   *   1  unwrap redirect wrappers (?u=/q=/url=), depth 1
   *   2  same registrable domain as the page   -> always safe
   *   3  scheme specials: data:, upi:/bhim:/tez:, intent:, js
   *   4  .apk / shortener / chat hand-off / shared platform
   *   5  text vs destination mismatch (domain in text, or a
   *      brand claimed in a short CTA-style text)
   *   6  inherit every page-level domain rule for the target
   */
  function analyzeLink(href, text, pageHost) {
    var res = { href: String(href || ''), host: '', score: 0, level: 'safe', flags: [], link: true };
    function add(id, w, b) { if (w > 0) res.flags.push({ id: id, w: w, b: b }); }

    var u = null;
    try { u = new URL(res.href); } catch (e) { u = null; }
    if (!u) return level(res);

    if (u.protocol === 'mailto:' || u.protocol === 'tel:' || u.protocol === 'sms:') return level(res);

    /* 1) unwrap one level of redirect wrapper */
    if (u.protocol === 'https:' || u.protocol === 'http:') {
      var wh = u.hostname.toLowerCase();
      var isWrapper = !!WRAPPERS[wh] ||
        /(^|\.)safelinks\.protection\.outlook\.com$/.test(wh) ||
        (wh === 'google.com' || wh === 'www.google.com') && u.pathname.indexOf('/url') === 0;
      if (isWrapper) {
        var inner = u.searchParams.get('u') || u.searchParams.get('q') || u.searchParams.get('url');
        if (inner) {
          try {
            var iu = new URL(inner);
            if (iu.protocol === 'https:' || iu.protocol === 'http:') u = iu;
          } catch (e) { /* keep the outer URL */ }
        }
      }
    }

    var scheme = u.protocol;
    var host = (u.hostname || '').toLowerCase();
    res.host = host;

    /* 2) navigation inside the same site: never warn. Brand-owned
     *    shorteners count as same-site too (lnkd.in on linkedin.com,
     *    t.co on x.com, amzn.to on amazon.* — v0.5.3). */
    if ((scheme === 'https:' || scheme === 'http:') && pageHost) {
      var pReg = registrable(String(pageHost).toLowerCase());
      if (pReg === registrable(host)) return level(res);
      var own = OWN_SHORT[pReg];
      if (own && own.indexOf(host.replace(/^www\./, '')) !== -1) return level(res);
    }

    /* 3) scheme specials */
    if (scheme === 'javascript:') {
      /* void(0)/";"/"#" no-op links are everywhere on real sites */
      if (/^javascript:\s*(void\s*\(\s*0?\s*\)|;|#)?$/i.test(res.href)) return level(res);
      add('js_scheme', LINK_W.js_scheme);
      return sumScore(res);
    }
    if (scheme === 'data:') {
      if (/^data:image\//i.test(res.href)) return level(res);   // common, harmless
      add('data_url', LINK_W.data_url, String(u.pathname).slice(0, 24));
      return sumScore(res);
    }
    if (scheme === 'upi:' || scheme === 'bhim:' || scheme === 'tez:') {
      var payee = u.searchParams.get('pn') || u.searchParams.get('pa') || '';
      add('upi_collect', LINK_W.upi_collect, String(payee).slice(0, 40));
      return sumScore(res);
    }
    if (scheme === 'intent:') {
      add('intent_link', LINK_W.intent_link, host);
      return sumScore(res);
    }
    if (scheme !== 'https:' && scheme !== 'http:') return level(res);

    var reg = registrable(host);
    var allow = !!ALLOW[reg] && !sharedHost(host);
    var official = officialZone(host);   // same brand-check skip as pages

    /* 4) content-type style checks */
    if (/\.apk$/.test(u.pathname.toLowerCase())) {
      add('apk_file', LINK_W.apk_file, u.pathname.split('/').pop().slice(0, 40));
    }
    var bare = host.replace(/^www\./, '');
    var isShort = !!LINK_SHORTENERS[bare];
    if (isShort) add('shortener', LINK_W.shortener, bare);
    if (CHAT_HOSTS[host] || CHAT_HOSTS[bare]) add('chat_redirect', LINK_W.chat_redirect, bare);
    /* shorteners already mean "hidden destination" — don't double-count
     * them as shared hosting (bit.ly is in both lists) */
    if (!isShort && sharedHost(host)) add('shared_link', LINK_W.shared_link, host);

    /* 5) link text vs real destination (never on trusted targets) */
    var txt = String(text || '').replace(/\s+/g, ' ').trim();
    var generic = !txt || txt.length < 3 || GENERIC_TEXT.test(txt.replace(/[.…]+$/, ''));
    if (!generic && !allow) {
      var dm = txt.toLowerCase().match(DOMAIN_RE);
      if (dm && dm[0]) {
        var textReg = registrable(dm[0].replace(/^www\./, ''));
        if (textReg && textReg !== reg) add('text_mismatch', LINK_W.text_mismatch, dm[0] + ' -> ' + host);
      }
      /* brand claim only in short CTA-style text (<= 8 words):
       * long news anchors mention brands all the time — never flag those.
       * Base weight is 15 (safe alone); the boost below decides if it matters. */
      var wc = txt.split(/\s+/).length;
      if (wc <= 8) {
        var bn = brandFromText(txt);
        if (bn && !ALLOW[reg]) {
          var br = null;
          for (var b = 0; b < BRANDS.length; b++) if (BRANDS[b].name === bn) { br = BRANDS[b]; break; }
          /* compare registrable domains: SBI's official site moved to
           * sbi.bank.in (registrable 'bank.in') — a link to it must not
           * read as a brand mismatch just because BRANDS still lists the
           * old onlinesbi.sbi domain */
          if (br && reg !== registrable(br.domain) && !official) add('brand_mismatch', LINK_W.brand_mismatch, bn + ' -> ' + host);
        }
      }
    }

    /* 6) destination domain risk — reuses every page rule */
    if (!allow) {
      var sub = analyze(u.href, {});
      for (var f = 0; f < sub.flags.length; f++) add(sub.flags[f].id, sub.flags[f].w, sub.flags[f].b);
    }

    /* 6b) a lone brand claim stays < 25 (no outline, no popup).
     * It only counts when something else backs it up: bad TLD,
     * shortener, brand impersonation in the destination host, an
     * .apk, or action words in short text (login / KYC / update /
     * verify / claim / download / refund). Boosting the SAME flag
     * keeps tooltip order stable (text reasons still come first). */
    var bm = null;
    for (var fb = 0; fb < res.flags.length; fb++) {
      if (res.flags[fb].id === 'brand_mismatch') { bm = res.flags[fb]; break; }
    }
    if (bm && txt) {
      var backed = res.flags.some(function (f) {
        return f.id === 'bad_tld' || f.id === 'shortener' ||
               f.id === 'brand_fake' || f.id === 'apk_file';
      }) || (wc <= 8 && ACTION_RE.test(txt));
      if (backed) bm.w += LINK_W.brand_backed;
    }

    return sumScore(res);
  }

  root.SurakshitRules = {
    analyze: analyze,
    analyzeLink: analyzeLink,
    brandFromText: brandFromText,
    registrable: registrable,
    exactAllow: exactAllow,
    BRANDS: BRANDS,
    VERSION: '0.5.3'
  };
})(typeof globalThis !== 'undefined' ? globalThis : self);
