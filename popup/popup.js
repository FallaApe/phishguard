/* ============================================================
 * PhishGuard — popup.js · UI + complaint draft
 *
 * ELEMENT ID CONTRACT (do not rename): out, lang, d, cp, pt, ce
 * DATA CONTRACT — render(res) where
 *   res = { url, host, score, level, flags:[{id,w,b}], age, registered }
 * If you (or an AI) redesign the UI: keep these IDs and keep
 * calling render(res) — everything else is free to change.
 * ============================================================ */

const $ = (id) => document.getElementById(id);

let LANG = 'en';
let RES = null;
let DEMO_MODE = false;
let ACTIVE_TAB = null;      /* tab the popup is bound to (for POPUP_RESCAN) */

const COLORS = {
  safe: '#0e8a4d', caution: '#b45309',
  suspicious: '#c2410c', danger: '#dc2626', na: '#64748b'
};   /* deep variants, readable on the light frosted glass (v0.5.1) */

/* ---------- all user-facing strings, both languages -------- */
const T = {
  langBtn: { en: 'हिंदी', hi: 'English' },
  why: { en: 'Why this score?', hi: 'यह स्कोर क्यों?' },
  verdict: {
    safe:       { en: 'Looks safe', hi: 'सुरक्षित लगता है' },
    caution:    { en: 'Be careful', hi: 'सावधान रहें' },
    suspicious: { en: 'Likely fake', hi: 'नकली हो सकता है' },
    danger:     { en: 'Danger — fake site!', hi: 'खतरा — नकली साइट!' },
    na:         { en: 'Nothing to scan here', hi: 'यहाँ जाँचने को कुछ नहीं' },
    /* v0.5.3: allowlisted domains (amazon.com, linkedin.com …) no
     * longer show a number that reads like a glitch ("why only
     * 10%?") — they get their own verdict instead */
    trusted:    { en: 'Trusted — official site', hi: 'भरोसेमंद — असली साइट' }
  },
  trustedLine: {
    en: 'This is the official {b} website — safe to sign in here.',
    hi: 'यह {b} की असली वेबसाइट है — यहाँ लॉगिन करना सुरक्षित है।'
  },
  trustedGeneric: {
    en: 'Well-known website on the built-in trusted list.',
    hi: 'जानी-मानी वेबसाइट, भरोसेमंद सूची में।'
  },
  clean: {
    en: 'No red flags found. Still type carefully.',
    hi: 'कोई समस्या नहीं मिली। फिर भी सावधान रहें।'
  },
  na2: {
    en: 'Open a website to scan it.',
    hi: 'जाँच के लिए कोई वेबसाइट खोलें।'
  },
  age:   { en: 'Domain age: {d} days', hi: 'डोमेन उम्र: {d} दिन' },
  ageUnknown: { en: 'Domain age: unknown', hi: 'डोमेन उम्र: पता नहीं' },
  linksChip: {
    en: '{n} risky link(s) on this page',
    hi: 'इस पेज पर {n} जोखिम भरे लिंक'
  },
  /* v0.5.2: the chip is now ALWAYS visible when a real page is
   * scanned — three states: risky / scanned-and-clean / not scanned */
  linksOk: {
    en: '{n} link(s) scanned — none risky',
    hi: '{n} लिंक जाँचे — कोई जोखिम नहीं'
  },
  linksZero: {
    en: 'No clickable links found on this page',
    hi: 'इस पेज पर कोई क्लिक करने योग्य लिंक नहीं'
  },
  linksNotScanned: {
    en: 'Page not scanned — refresh the tab once',
    hi: 'पेज जाँचा नहीं गया — टैब एक बार रीफ़्रेश करें'
  },
  copied:   { en: 'Copied', hi: 'कॉपी हो गया' },
  copyFail: { en: 'Copy failed', hi: 'कॉपी नहीं हुआ' },
  buttons: {
    cp: { en: 'Copy complaint', hi: 'शिकायत कॉपी करें' },
    pt: { en: 'Cybercrime portal', hi: 'साइबर पोर्टल खोलें' },
    ce: { en: 'Email CERT-In', hi: 'CERT-In को ईमेल' }
  },
  reasons: {
    brand_fake:      { en: 'Pretends to be {b} — not the real website', hi: '{b} की नकली साइट — असली नहीं है' },
    typo_brand:      { en: 'Spelling is close to {b} — common scam trick', hi: 'स्पेलिंग {b} जैसी — ठगी का आम तरीका' },
    url_keywords:    { en: 'Scam words in the link: {b}', hi: 'लिंक में ठगी वाले शब्द: {b}' },
    bad_tld:         { en: 'Cheap domain ending used by scammers: {b}', hi: 'ठगों वाला सस्ता डोमेन एंडिंग: {b}' },
    ip_host:         { en: 'Raw IP address instead of a domain name', hi: 'डोमेन की जगह सीधा IP पता' },
    punycode:        { en: 'Look-alike letters hidden in the address', hi: 'पते में दिखने में मिलते अक्षर छिपे हैं' },
    insecure_login:  { en: 'Asks passwords on unsafe HTTP connection', hi: 'असुरक्षित (HTTP) कनेक्शन पर पासवर्ड मांग रहा है' },
    external_form:   { en: 'Login form sends data to another website', hi: 'लॉगिन फॉर्म डेटा दूसरी साइट पर भेजता है' },
    otp_ask:         { en: 'Asks for OTP — no bank ever asks for OTP', hi: 'OTP मांग रहा है — बैंक कभी OTP नहीं पूछते' },
    upi_ask:         { en: 'Wants UPI payment to a personal handle', hi: 'निजी UPI ID पर पैसे भेजने को कह रहा है' },
    urgency:         { en: 'Pressure tactics — “act now or blocked”', hi: 'डरा-धमका कर जल्दबाजी करवा रहा है' },
    deep_subdomains: { en: 'Too many subdomains to confuse you', hi: 'भ्रमित करने वाले बहुत सारे सब-डोमेन' },
    many_hyphens:    { en: 'Unusual hyphens in the address', hi: 'पते में असामान्य हाइफ़न' },
    long_host:       { en: 'Suspiciously long web address', hi: 'बहुत लंबा वेब पता' },
    new_domain:      { en: 'Site created only {b} days ago', hi: 'साइट {b} दिन पहले ही बनी है' },
    gov_fake:        { en: 'Government-scheme words, but not an official .gov.in / .nic.in site', hi: 'सरकारी योजना जैसे शब्द, पर असली सरकारी (.gov.in) साइट नहीं' },
    fake_suffix:     { en: 'Copies an official domain ending ({b}) in the middle of the address', hi: 'सरकारी डोमेन एंडिंग ({b}) की नकल पते के बीच में' },
    parcel_fee:      { en: 'Asks to pay a parcel / courier / customs fee', hi: 'पार्सल / कूरियर / कस्टम्स शुल्क देने को कह रहा है' },
    upi_receive:     { en: 'Asks for UPI PIN to RECEIVE money — receiving never needs a PIN', hi: 'पैसे पाने के लिए UPI PIN मांग रहा है — पाने के लिए PIN कभी नहीं देते' },
    shared_host:     { en: 'Hosted on a shared platform often abused for scams: {b}', hi: 'साझा प्लेटफ़ॉर्म पर होस्टेड, ठगी में आम: {b}' },
    /* --- v0.5.2 --- */
    random_sub:      { en: 'Random machine-generated code in the address: {b}', hi: 'पते में मशीन से बना रैंडम कोड: {b}' },
    creds_entry:     { en: 'This suspicious site asks for a password — credential-harvest pattern', hi: 'यह संदिग्ध साइट पासवर्ड मांग रही है — पासवर्ड चोरी का पैटर्न' },
    /* --- v0.5.3 text analysis --- */
    scam_text:       { en: 'Scam phrases found in the page text: {b}', hi: 'पेज के टेक्स्ट में ठगी वाले वाक्य: {b}' },
    /* --- v0.3.0 link-scanner flags --- */
    text_mismatch:   { en: 'Link text and real destination do not match: {b}', hi: 'लिंक का टेक्स्ट और असली मंज़िल अलग हैं: {b}' },
    brand_mismatch:  { en: 'Brand in the link text is not the destination: {b}', hi: 'टेक्स्ट का ब्रांड और मंज़िल अलग हैं: {b}' },
    apk_file:        { en: 'Downloads an Android .apk file: {b}', hi: 'Android .apk फ़ाइल डाउनलोड: {b} — ऐप सिर्फ Play Store से लें' },
    intent_link:     { en: 'Tries to open or install an Android app', hi: 'Android ऐप खोलने / इंस्टॉल करने की कोशिश' },
    upi_collect:     { en: 'UPI payment link — money moves on click: {b}', hi: 'UPI पेमेंट लिंक — क्लिक करते ही पैसे जाएँगे: {b}' },
    shortener:       { en: 'Short link that hides the real destination: {b}', hi: 'असली मंज़िल छिपाने वाला शॉर्ट लिंक: {b}' },
    chat_redirect:   { en: 'Hands the chat to WhatsApp/Telegram: {b}', hi: 'बातचीत WhatsApp/Telegram पर ले जाता है: {b}' },
    data_url:        { en: 'Link embeds a hidden page instead of a normal address', hi: 'लिंक के अंदर छिपा हुआ पेज है' },
    js_scheme:       { en: 'Runs code instead of opening a page', hi: 'पेज खोलने की जगह कोड चलाता है' },
    shared_link:     { en: 'Points to a shared platform often abused for scams: {b}', hi: 'ठगी में आम साझा प्लेटफ़ॉर्म पर ले जाता है: {b}' }
  }
};

/* Demo result — shown when popup.html is opened outside the
 * extension (e.g. by a UI designer / another AI in a browser tab). */
const DEMO = {
  url: 'https://sbi-kyc-update.xyz/login?ref=sms',
  host: 'sbi-kyc-update.xyz',
  score: 85,
  level: 'danger',
  flags: [
    { id: 'brand_fake', w: 40, b: 'SBI' },
    { id: 'bad_tld', w: 25, b: '.xyz' },
    { id: 'url_keywords', w: 20, b: 'kyc, update' }
  ],
  age: 3,
  registered: '2026-11-01',
  links: {
    scanned: 64,
    risky: 3,
    worst: { href: 'https://sbi-kyc.xyz/login', host: 'sbi-kyc.xyz', score: 100, level: 'danger' }
  }
};

/* ---------- language --------------------------------------- */
/* v0.5.3: the user asked for English results — a leftover Hindi
 * preference is reset to English EXACTLY ONCE (flagged), and the
 * हिंदी / English toggle keeps working as before. */
function loadLang(cb) {
  try {
    chrome.storage.sync.get({ lang: 'en', langReset053: false }, (v) => {
      let l = (v && v.lang) || 'en';
      if (l === 'hi' && !(v && v.langReset053)) {
        l = 'en';
        try { chrome.storage.sync.set({ lang: 'en', langReset053: true }); } catch (e) { /* ignore */ }
      }
      cb(l);
    });
  } catch (e) {
    let l = localStorage.getItem('surakshit_lang') || 'en';
    if (l === 'hi' && !localStorage.getItem('surakshit_lang_reset_053')) {
      l = 'en';
      try {
        localStorage.setItem('surakshit_lang', 'en');
        localStorage.setItem('surakshit_lang_reset_053', '1');
      } catch (e2) { /* ignore */ }
    }
    cb(l);
  }
}
function saveLang(l) {
  try { chrome.storage.sync.set({ lang: l }); }
  catch (e) { localStorage.setItem('surakshit_lang', l); }
}

function applyStaticText() {
  $('lang').textContent = T.langBtn[LANG];
  $('whyTitle').textContent = T.why[LANG];
  $('cp').innerHTML = T.buttons.cp[LANG];
  $('pt').innerHTML = T.buttons.pt[LANG];
  $('ce').innerHTML = T.buttons.ce[LANG];
}

/* ---------- get result for the active tab ------------------- */
function getResult() {
  return new Promise((resolve) => {
    try {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const tab = tabs && tabs[0];
        if (!tab) return resolve({ res: null, demo: false });
        let done = false;
        const finish = (res) => {
          if (done) return;
          done = true;
          clearTimeout(timer);
          ACTIVE_TAB = tab;
          resolve({ res, demo: false });
        };
        const timer = setTimeout(() => finish(SurakshitRules.analyze(tab.url || '', {})), 1500);
        try {
          chrome.runtime.sendMessage({ type: 'GET_RESULT', tabId: tab.id, url: tab.url }, (r) => {
            if (chrome.runtime.lastError) return finish(SurakshitRules.analyze(tab.url || '', {}));
            finish(r || SurakshitRules.analyze(tab.url || '', {}));
          });
        } catch (e) { finish(SurakshitRules.analyze(tab.url || '', {})); }
      });
    } catch (e) {
      // Outside a real extension (UI preview in a plain browser): demo data.
      resolve({ res: DEMO, demo: true });
    }
  });
}

/* ---------- render ------------------------------------------ */
function render(res, demo) {
  RES = res;
  DEMO_MODE = !!demo;

  const has = !!(res && res.host);
  const lv = has ? res.level : 'na';
  const trusted = !!(has && res.trusted);
  document.documentElement.style.setProperty('--c', COLORS[lv]);

  $('gfill').style.strokeDashoffset = String(100 - (has ? res.score : 0));
  $('score').textContent = has ? String(res.score) : '—';
  const v = $('verdict');
  v.textContent = trusted ? T.verdict.trusted[LANG] : T.verdict[lv][LANG];
  v.className = 'chip ' + (trusted ? 'safe' : lv);

  $('hostline').textContent = has ? res.host : ((res && res.url) || '');
  $('urlline').textContent = has ? (res.url || '') : '';
  $('age').textContent = !has ? '' :
    (typeof res.age === 'number'
      ? T.age[LANG].replace('{d}', String(res.age)) + (res.registered ? ' · ' + res.registered : '')
      : T.ageUnknown[LANG]);

  /* risky-links chip from res.links (additive, v0.3.0+).
   * v0.5.2: ALWAYS visible on a real page — the screenshot bug was
   * a hidden chip, so the user could not tell "scanned, clean"
   * from "content script never ran". Three states:
   *   risky > 0            -> colored by worst link (existing)
   *   scanned, none risky  -> neutral grey "N scanned — none risky"
   *   no link data         -> grey "not scanned — refresh the tab" */
  const chip = $('linksChip');
  const lk = has ? res.links : null;
  if (lk && lk.risky > 0) {
    chip.hidden = false;
    chip.className = 'links-chip ' + (lk.worst ? lk.worst.level : 'caution');
    chip.textContent = T.linksChip[LANG].replace('{n}', String(lk.risky)) +
      (lk.worst && lk.worst.host
        ? ' · ' + lk.worst.host + (typeof lk.worst.score === 'number' ? ' · ' + lk.worst.score + '/100' : '')
        : '');
    chip.title = lk.worst && lk.worst.href ? lk.worst.href : '';
  } else if (lk) {
    /* content script RAN — never hide that fact (v0.5.2) */
    chip.hidden = false;
    chip.className = 'links-chip clean';
    chip.textContent = (lk.scanned || 0) > 0
      ? T.linksOk[LANG].replace('{n}', String(lk.scanned || 0))
      : T.linksZero[LANG];
    chip.title = '';
  } else if (has) {
    chip.hidden = false;
    chip.className = 'links-chip clean';
    chip.textContent = T.linksNotScanned[LANG];
    chip.title = '';
  } else {
    chip.hidden = true;
    chip.textContent = '';
  }

  const ul = $('d');
  ul.innerHTML = '';
  if (trusted) {
    /* v0.5.3: a trusted page explains itself instead of an empty list */
    const li = document.createElement('li');
    li.className = 'ok';
    li.innerHTML = '<span>' + (res.trustedBrand
      ? T.trustedLine[LANG].replace('{b}', '<b>' + escapeHtml(res.trustedBrand) + '</b>')
      : T.trustedGeneric[LANG]) + '</span>';
    ul.appendChild(li);
  } else if (has && Array.isArray(res.flags) && res.flags.length) {
    res.flags.forEach((f) => {
      const li = document.createElement('li');
      li.innerHTML = '<span>' + reason(f) +
                     (f.w ? ' <i>+' + f.w + '</i>' : '') + '</span>';
      ul.appendChild(li);
    });
  } else if (has) {
    const li = document.createElement('li');
    li.className = 'ok';
    li.innerHTML = '<span>' + T.clean[LANG] + '</span>';
    ul.appendChild(li);
  } else {
    const li = document.createElement('li');
    li.innerHTML = '<span>' + T.na2[LANG] + '</span>';
    ul.appendChild(li);
  }

  $('demoChip').style.display = demo ? 'block' : 'none';

  /* footer version pill — read from the manifest so it can never go stale */
  try {
    const v = (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getManifest)
      ? chrome.runtime.getManifest().version
      : (typeof SurakshitRules !== 'undefined' ? SurakshitRules.VERSION : '');
    if (v && $('ver')) $('ver').textContent = 'v' + v;
  } catch (e) { /* preview page */ }
}

function reason(f) {
  const tpl = ((T.reasons[f.id] || {})[LANG]) || (f.id + ' (' + f.w + ')');
  return tpl.replace('{b}', '<b>' + escapeHtml(f.b || '') + '</b>');
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

/* ---------- complaint draft --------------------------------- */
/* English reason sentence for a flag — used in the complaint draft,
 * so cybercrime officers read plain text, not internal flag IDs. */
function reasonEn(f) {
  const tpl = (T.reasons[f.id] || {}).en;
  if (tpl) return tpl.replace('{b}', f.b || '');
  return 'Suspicious signal: ' + f.id + (f.b ? ' [' + f.b + ']' : '');
}

function complaintText() {
  const r = RES || {};
  const now = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
  const L = [];
  L.push('Subject: Report — suspected phishing website: ' + (r.host || ''));
  L.push('');
  L.push('To the National Cyber Crime Reporting Portal / CERT-In,');
  L.push('');
  L.push('I want to report a suspected phishing / fraud website found while browsing.');
  L.push('(This complaint was drafted with the PhishGuard browser extension.)');
  L.push('');
  L.push('Website URL: ' + (r.url || ''));
  L.push('Hostname: ' + (r.host || ''));
  L.push('Date & time detected (IST): ' + now);
  L.push('Risk score: ' + (r.score != null ? r.score : '?') + '/100 (' + (r.level || '-') + ')');
  L.push('Domain age: ' + (typeof r.age === 'number'
    ? r.age + ' days (registered ' + (r.registered || '?') + ')'
    : 'unknown'));
  L.push('Reasons flagged:');
  (r.flags || []).forEach((f) => L.push(' - ' + reasonEn(f)));
  if (r.links && r.links.risky > 0) {
    L.push('Risky links found on the reported page: ' + r.links.risky +
           ' of ' + (r.links.scanned || '?') + ' scanned');
    if (r.links.worst && r.links.worst.host) {
      L.push('Highest-risk link pointed to: ' + r.links.worst.host +
             ' (score ' + (r.links.worst.score != null ? r.links.worst.score : '?') + '/100)');
    }
  }
  L.push('');
  L.push('My details:');
  L.push('Name: [YOUR NAME]');
  L.push('Mobile: [YOUR MOBILE]');
  L.push('Financial loss (if any): [AMOUNT / none]');
  L.push('');
  L.push('Screenshots and payment proof can be attached on cybercrime.gov.in.');
  L.push('');
  L.push('Thank you,');
  L.push('[YOUR NAME]');
  L.push('');
  L.push('--');
  L.push('Drafted with PhishGuard Chrome extension v0.5.3 · National Cyber Helpline: 1930');
  return L.join('\n');
}

/* ---------- buttons ----------------------------------------- */
$('cp').addEventListener('click', async () => {
  const txt = complaintText();
  let ok = true;
  try {
    await navigator.clipboard.writeText(txt);
  } catch (e) {
    try {
      const ta = document.createElement('textarea');
      ta.value = txt;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    } catch (e2) { ok = false; }
  }
  const btn = $('cp');
  const old = T.buttons.cp[LANG];
  btn.innerHTML = ok ? T.copied[LANG] : T.copyFail[LANG];
  setTimeout(() => { btn.innerHTML = old; }, 1500);
});

$('pt').addEventListener('click', () => {
  const url = 'https://cybercrime.gov.in';
  try { chrome.tabs.create({ url }); }
  catch (e) { window.open(url, '_blank'); }
});

$('ce').addEventListener('click', () => {
  const subject = 'Report: suspected phishing website — ' + ((RES && RES.host) || '');
  const uri = 'mailto:incident@cert-in.org.in?subject=' + encodeURIComponent(subject) +
              '&body=' + encodeURIComponent(complaintText());
  try { window.location.href = uri; }
  catch (e) { window.open(uri, '_blank'); }
});

$('lang').addEventListener('click', () => {
  LANG = (LANG === 'en') ? 'hi' : 'en';
  saveLang(LANG);
  applyStaticText();
  render(RES || DEMO, DEMO_MODE || !RES);
  /* v0.5.3: tell the open tab so the banner/tooltip/confirm flip
   * to the same language immediately (English default) */
  try {
    if (ACTIVE_TAB) {
      chrome.tabs.sendMessage(ACTIVE_TAB.id, { type: 'LANG_CHANGED', lang: LANG },
        () => void chrome.runtime.lastError);
    }
  } catch (e) { /* tab gone — next page load picks it up */ }
});

/* ---------- init --------------------------------------------- */
/* v0.5.2: after rendering, ask the tab for a FRESH link summary
 * (POPUP_RESCAN) so late-loaded links are counted too. If the
 * content script answers, the chip updates in place. */
function rescanLinks() {
  if (!ACTIVE_TAB || !RES || DEMO_MODE) return;
  try {
    chrome.tabs.sendMessage(ACTIVE_TAB.id, { type: 'POPUP_RESCAN' }, (r) => {
      if (chrome.runtime.lastError || !r || !r.ok || !r.links) return;
      RES.links = r.links;
      render(RES, false);
    });
  } catch (e) { /* tab gone / not an extension context */ }
}

loadLang((l) => {
  LANG = l;
  applyStaticText();
  getResult().then(({ res, demo }) => {
    render(res || DEMO, demo || !res);
    rescanLinks();
  });
});
