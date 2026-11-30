/* ============================================================
 * PhishGuard — content.js
 *  1. page scan (hints for rules.js) + warning banner
 *     + red outline on password boxes when the page scores >= 50
 *       (v0.5.2: the fake-FedEx bug — a credential-harvest page
 *       must SHOW its warning on the page itself)
 *  2. link scanner — judges every <a href> on the page:
 *     - colored outline on risky links (score >= 25)
 *     - glass tooltip on hover (score >= 25)
 *     - glass confirm popup on click (score >= 50 ONLY — caution
 *       links just get the tooltip, v0.3.1)
 *     - MutationObserver so late-loaded links (Gmail, WhatsApp
 *       Web) get scanned too
 *
 * The banner, tooltip and popup all live inside a Shadow DOM,
 * so the website's own CSS can never break or re-style them.
 *
 * Frame rules:
 *   - banner: TOP FRAME ONLY (never inside ad iframes)
 *   - link scan: also inside frames >= 250x150 (Gmail bodies),
 *     tiny frames (ads) are skipped
 * ============================================================ */
(() => {
  if (!/^https?:$/.test(location.protocol)) return;
  if (document.documentElement.hasAttribute('data-surakshit')) return;
  document.documentElement.setAttribute('data-surakshit', '1');

  const TOP = window.top === window;          // banner only in top frame
  const FRAME_OK = TOP || (innerWidth >= 250 && innerHeight >= 150);
  if (!FRAME_OK) return;                      // tiny frame = ad → do nothing

  /* ---------- small escape helper (defense in depth) --------
   * Everything that flows into shadowRoot.innerHTML goes through
   * esc(). Hostnames can't legally contain < > & today, but flag
   * details (f.b) come from URLs and link text — never trust them. */
  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));
  }

  /* ---------- page scan (hints for rules.js) ---------------- */
  const OTP_RE = /\b(otp|one\s*time\s*(password|pin)|ओ\.?टी\.?पी)\b/i;
  const UPI_RE = /\b(upi|vpa|upi\s*id)\b/i;
  const UPI_ID = /[a-z0-9.\-_]{2,}@(ybl|paytm|oksbi|okaxis|okhdfcbank|okicici|apl|ibl|axl|upi|jio|bharatpe)\b/i;
  const URG_RE = /(24|48)\s*(hours?|घंटे|घण्टे)|account\s+(will\s+be\s+)?(blocked|suspended|closed)|खाता\s*(बंद|ब्लॉक)|final\s+warning|अनिवार्य|तुरंत/i;
  /* "Pay ₹5.50 for redelivery / customs fee" scams (India Post, Delhivery…) */
  const PARCEL_RE = /(redelivery|customs|parcel|courier|shipment|deliver\w*)[^.\n]{0,40}(fee|charge|duty|pay|payment|₹|rs\.?\s|inr)/i;
  /* "Enter your UPI PIN to RECEIVE money" — receiving never needs a PIN */
  const UPI_RECV_RE = /(receive|get|प्राप्त|पाने)[^.\n]{0,40}(money|payment|cashback|₹|rs\.?\s|पैसे)[^.\n]{0,40}(upi\s*pin|pin)|(enter|put|दर्ज|डाल)[^.\n]{0,20}(upi\s*pin|पिन)[^.\n]{0,40}(receive|get|प्राप्त|पाने)|पैसे[^.\n]{0,10}(पाने|प्राप्त)[^.\n]{0,30}(पिन|pin)/i;

  function scanPage() {
    const hints = {};
    try {
      hints.passwordField = !!document.querySelector('input[type="password"]');

      let ext = false;
      document.querySelectorAll('form').forEach((f) => {
        try {
          const a = new URL(f.getAttribute('action') || '', location.href);
          if ((a.protocol === 'http:' || a.protocol === 'https:') &&
              a.hostname !== location.hostname) {
            ext = true;
          }
        } catch (e) { /* skip this form */ }
      });
      hints.externalFormAction = ext;

      const text = ((document.body && document.body.innerText) || '').slice(0, 20000);
      hints.otpAsk = OTP_RE.test(text);
      hints.upiAsk = UPI_RE.test(text) && UPI_ID.test(text);
      hints.urgency = URG_RE.test(text);
      hints.parcelFee = PARCEL_RE.test(text);
      hints.upiReceive = UPI_RECV_RE.test(text);
      hints.brandText = SurakshitRules.brandFromText(brandSurface());
      /* v0.5.3 "pics and txt": the rules brain now also gets
       *   titleBrand  – brand claimed in the <title> (strong claim)
       *   imgBrands   – brand logos / alt text (image check)
       *   bodyText    – first 4 KB of visible text (scam phrases)   */
      hints.titleBrand = titleBrand();
      hints.imgBrands = imgBrands();
      hints.bodyText = text.slice(0, 4000);
    } catch (e) { /* weird page — scan what we could */ }
    return hints;
  }

  /* Brand name claimed on the page — look ONLY at the title,
   * headings and logo alt text. Scanning the whole body text
   * caused false positives ("poLICy" → LIC, "comPANy" → PAN). */
  function brandSurface() {
    let s = document.title || '';
    try {
      const nodes = document.querySelectorAll('h1, h2, h3, img[alt]');
      for (let n = 0; n < nodes.length && n < 30; n++) {
        const el = nodes[n];
        s += ' ' + (el.tagName === 'IMG' ? el.getAttribute('alt') : el.textContent) || '';
      }
    } catch (e) { /* keep what we have */ }
    return s.slice(0, 500);
  }

  /* v0.5.3: brand claimed in the TITLE alone — a strong signal that
   * the page wants to be judged AS that brand. */
  function titleBrand() {
    try { return SurakshitRules.brandFromText(document.title || ''); }
    catch (e) { return ''; }
  }

  /* v0.5.3: the PICS check — brand logos on a page that is not the
   * brand's own site. Two sources per <img>:
   *   1. src hostname on / containing a brand domain
   *      (ssl-images-amazon.com, media-amazon.com …)
   *   2. alt text naming the brand
   * The page's OWN brand (from hostname/title) is excluded, so real
   * amazon.in never flags itself. */
  function imgBrands() {
    const found = {};
    try {
      const own = SurakshitRules.brandFromText(location.hostname) ||
                  SurakshitRules.brandFromText(document.title || '');
      const imgs = document.images || [];
      for (let i = 0; i < imgs.length && i < 60; i++) {
        const im = imgs[i];
        let src = '';
        try { src = new URL(im.src, location.href).hostname || ''; } catch (e) { /* skip */ }
        let b = src ? SurakshitRules.brandFromText(src) : '';
        if (!b) {
          const alt = (im.getAttribute('alt') || '').trim();
          if (alt.length >= 3) b = SurakshitRules.brandFromText(alt.slice(0, 80));
        }
        if (b && b !== own) found[b] = 1;
      }
    } catch (e) { /* weird page */ }
    return Object.keys(found).slice(0, 5);
  }

  /* ---------- warning banner (Shadow DOM, top frame only) --- */
  let bannerEl = null;

  /* v0.5.3: on-page surfaces follow the popup's language toggle
   * (chrome.storage.sync 'lang', English default) — one language
   * per surface instead of Hindi-first mixed text. The popup
   * announces switches via a LANG_CHANGED message so an open
   * banner flips immediately. */
  let UILANG = 'en';

  function bannerHTML(res) {
    const danger = res.level === 'danger';
    const brand = (res.flags || []).find((f) => f.id === 'brand_fake');
    const upiR = (res.flags || []).find((f) => f.id === 'upi_receive');
    const hi = UILANG === 'hi';
    const b = esc(brand ? brand.b : '');
    const title = danger
      ? (hi ? 'यह साइट लगभग निश्चित नकली है' : 'This site is almost certainly FAKE')
      : (hi ? 'यह साइट संदिग्ध लगती है' : 'This site looks suspicious');
    const sub = brand
      ? (hi ? 'यह ' + b + ' की असली साइट नहीं है — OTP/पासवर्ड न डालें'
            : 'Not the real ' + b + ' — do not enter OTP or passwords')
      : upiR
        ? (hi ? 'पैसे पाने के लिए UPI PIN कभी नहीं देते' : 'Receiving money never needs a UPI PIN')
        : (hi ? 'OTP, पासवर्ड या UPI-PIN न डालें' : 'Do not enter OTP, passwords or UPI-PIN');
    return `
      <style>
        .bar{position:fixed;top:0;left:0;right:0;z-index:2147483647;display:flex;gap:10px;align-items:center;
             padding:12px 16px 11px;font-family:system-ui,'Segoe UI',Roboto,'Noto Sans','Noto Sans Devanagari','Nirmala UI',sans-serif;
             font-size:14px;color:#1b2440;
             background:rgba(255,255,255,.80);
             backdrop-filter:blur(20px) saturate(170%);-webkit-backdrop-filter:blur(20px) saturate(170%);
             border-bottom:1px solid rgba(255,255,255,.92);
             box-shadow:0 8px 30px rgba(38,48,90,.18), inset 0 -3px 0 ${danger ? '#dc2626' : '#d97706'};overflow:hidden}
        .txt{flex:1;min-width:0}
        .txt b{display:block;font-size:14px;color:${danger ? '#b91c1c' : '#92400e'}}
        .txt span{display:block;font-size:12px;color:#41506b;margin-top:2px}
        button{border:0;border-radius:10px;padding:8px 12px;font:inherit;font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap}
        .rep{background:rgba(27,36,64,.92);color:#fff}
        .rep:hover{background:rgba(27,36,64,1)}
        .ok{background:rgba(255,255,255,.62);color:#1b2440;border:1px solid rgba(27,36,64,.22)}
        .ok:hover{background:rgba(255,255,255,.85)}
        @media (max-width:640px){.bar{flex-wrap:wrap}.txt{flex:1 1 100%}}
      </style>
      <div class="bar" role="alert">
        <div class="txt">
          <b>${title}</b>
          <span>${sub}</span>
        </div>
        <button class="rep">${hi ? 'शिकायत' : 'Report'}</button>
        <button class="ok">${hi ? 'ठीक है' : 'OK'}</button>
      </div>`;
  }

  function showBanner(res) {
    if (!TOP) return;                          // never inside iframes
    if (!res || res.score < 50) return;
    if (!bannerEl) {
      const host = document.createElement('div');
      host.setAttribute('data-surakshit-banner', '');
      const sh = host.attachShadow({ mode: 'open' });  // ← page CSS can't get in
      sh.innerHTML = bannerHTML(res);
      document.documentElement.appendChild(host);
      bannerEl = host;
      /* delegated clicks — survive banner content updates below */
      sh.addEventListener('click', (e) => {
        if (e.target.classList.contains('ok')) {
          host.remove();
          bannerEl = null;
        } else if (e.target.classList.contains('rep')) {
          window.open('https://cybercrime.gov.in', '_blank');
        }
      });
    } else {
      /* final score (with domain age) arrived — refresh color + text */
      bannerEl.shadowRoot.innerHTML = bannerHTML(res);
    }
  }

  /* ============================================================
   * LINK SCANNER (v0.3.1)
   * ============================================================ */
  const MAX_LINKS = 300;
  const verdicts = new Map();   // href -> res (cache for this page)
  const risky = new Map();      // href -> res (score >= 25, currently on the page)
  const confirmRisk = new Map();// href -> res (score >= 50, click-confirm needed)
  let scanned = 0;
  const allowedLocal = new Set();   // "continue anyway" keys (host or exact URL)

  /* Allow-list key: normal sites get the whole host remembered
   * (convenient), shorteners / shared hosts get the EXACT URL —
   * one approved bit.ly link must not clear every bit.ly link. */
  function allowKey(href, res) {
    const bare = (res.host || '').replace(/^www\./, '');
    const exact = !!(SurakshitRules.exactAllow && SurakshitRules.exactAllow(res.host));
    return exact ? 'u:' + href : 'h:' + bare;
  }

  /* bilingual tooltip lines, one per flag (top flag wins) */
  const LINK_TIP = {
    text_mismatch:  ['Goes to a different site than the text says', 'लिंक कहीं और ले जाता है, टेक्स्ट से मेल नहीं'],
    brand_mismatch: ['Text promises a brand, link opens another site', 'ब्रांड का दावा, पर लिंक दूसरी साइट पर जाता है'],
    apk_file:       ['Android .apk file — install apps only from Play Store', '.apk फ़ाइल — ऐप सिर्फ Play Store से इंस्टॉल करें'],
    upi_collect:    ['UPI payment link — money moves when you tap', 'UPI पेमेंट लिंक — टैप करते ही पैसे जाएँगे'],
    shortener:      ['Short link — the real destination is hidden', 'शॉर्ट लिंक — असली मंज़िल छिपी है'],
    chat_redirect:  ['Opens a WhatsApp / Telegram chat', 'WhatsApp / Telegram चैट खोलता है'],
    data_url:       ['Link hides a whole page inside itself', 'लिंक के अंदर छिपा पेज है'],
    js_scheme:      ['Runs code instead of opening a page', 'पेज खोलने की जगह कोड चलाता है'],
    intent_link:    ['Tries to open or install an Android app', 'Android ऐप खोलने / इंस्टॉल करने की कोशिश'],
    shared_link:    ['Shared platform often used for scams', 'ठगी में आम साझा प्लेटफ़ॉर्म'],
    brand_fake:     ['Destination pretends to be {b}', 'मंज़िल {b} की नकल है'],
    bad_tld:        ['Scam-favourite domain ending ({b})', 'ठगों वाला डोमेन एंडिंग ({b})'],
    fake_suffix:    ['Copies an official domain ending ({b}) mid-address', 'सरकारी डोमेन एंडिंग ({b}) की नकल पते के बीच में'],
    gov_fake:       ['Fake government-scheme site', 'नकली सरकारी योजना साइट'],
    url_keywords:   ['Scam words in the address: {b}', 'पते में ठगी वाले शब्द: {b}']
  };

  function topTip(res) {
    const f = (res.flags || []).find((x) => LINK_TIP[x.id]);
    if (!f) return { en: 'Risky link', hi: 'जोखिम भरा लिंक' };
    const t = LINK_TIP[f.id];
    const detail = esc(f.b || '');           // f.b comes from URLs/text — escape once, here
    return { en: t[0].replace('{b}', detail), hi: t[1].replace('{b}', detail) };
  }

  /* outline styling lives in ONE injected <style> (page CSS can't
   * remove it — we use !important on purpose) */
  function injectLinkCSS() {
    if (document.getElementById('surakshit-link-css')) return;
    const st = document.createElement('style');
    st.id = 'surakshit-link-css';
    st.textContent = [
      'a[data-surakshit-level]{cursor:help !important}',
      'a[data-surakshit-level="danger"]{outline:2px solid #d93025 !important;outline-offset:1px !important;}',
      'a[data-surakshit-level="suspicious"]{outline:2px solid #e8710a !important;outline-offset:1px !important;}',
      'a[data-surakshit-level="caution"]{outline:2px dashed #f9ab00 !important;outline-offset:1px !important;}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(st);
  }

  function markAnchor(a, res) {
    if (res && res.score >= 25) {
      a.dataset.surakshitLevel = res.level;
      a.dataset.surakshitHref = res.href;
    } else {
      delete a.dataset.surakshitLevel;
      delete a.dataset.surakshitHref;
    }
  }

  function scanLinks() {
    if (!FRAME_OK) return;
    injectLinkCSS();
    let n = 0;
    const seen = new Set();                 // hrefs present in THIS pass
    const anchors = document.querySelectorAll('a[href]');
    for (let i = 0; i < anchors.length && n < MAX_LINKS; i++) {
      const a = anchors[i];
      const href = a.href;                    // browser-resolved absolute URL
      if (!href) continue;
      n++;
      seen.add(href);
      let res = verdicts.get(href);
      if (!res) {
        try {
          res = SurakshitRules.analyzeLink(href, a.textContent || '', location.hostname);
        } catch (e) { res = null; }
        if (res) verdicts.set(href, res);
      }
      markAnchor(a, res);
    }
    scanned = Math.min(n, MAX_LINKS);
    /* rebuild both maps from hrefs still on the page — links removed
     * by the site must not stay counted (v0.3.1 fix) */
    risky.clear();
    confirmRisk.clear();
    verdicts.forEach((r, href) => {
      if (!seen.has(href)) { verdicts.delete(href); return; }
      if (r.score >= 25) risky.set(href, r);
      if (r.score >= 50) confirmRisk.set(href, r);
    });
  }

  function linksSummary() {
    let count = 0, worst = null;
    risky.forEach((r) => {
      count++;
      if (!worst || r.score > worst.score) {
        worst = { href: r.href, host: r.host, score: r.score, level: r.level };
      }
    });
    return { scanned, risky: count, worst };
  }

  /* late-loaded links (Gmail, WhatsApp Web, infinite scroll) */
  let scanTimer = null;
  function scheduleScan() {
    if (scanTimer) return;
    scanTimer = setTimeout(() => {
      scanTimer = null;
      try { fullRescan(); } catch (e) { /* keep going */ }
    }, 600);
  }

  /* v0.5.3: FULL re-scan. The v0.5.2 flow collected page hints ONCE
   * at document_idle — a login form / brand title / logo rendered a
   * second later (SPA, slow kit page) was never judged, so fake
   * Amazon/LinkedIn pages stayed at 0–10/100 forever. Now every DOM
   * change also re-collects hints and re-runs analyze(); the banner,
   * password outlines, background store and badge all follow. */
  let sentScore = -1;
  function fullRescan() {
    if (document.hidden) return;    // visibilitychange re-triggers when back
    hints = scanPage();
    const res = SurakshitRules.analyze(location.href, hints);
    lastRes = res;
    showBanner(res);
    markCreds(res);
    scanLinks();
    sendLinksUpdate();
    /* re-send PAGE_SCAN only when the verdict actually moved — the
     * background store + badge must never lag behind the banner */
    if (res.score !== sentScore) {
      sentScore = res.score;
      try {
        chrome.runtime.sendMessage(
          { type: 'PAGE_SCAN', url: location.href, hints: hints, links: linksSummary() },
          () => void chrome.runtime.lastError);
      } catch (e) { /* plain browser tab */ }
    }
  }

  function sendLinksUpdate() {
    if (!TOP) return;                          // only the top frame owns tab state
    try {
      chrome.runtime.sendMessage({ type: 'LINKS_UPDATE', links: linksSummary() }, () => {
        void chrome.runtime.lastError;         // fine when not in extension context
      });
    } catch (e) { /* plain browser tab */ }
  }

  /* ---------- tooltip (Shadow DOM) --------------------------- */
  let tipEl = null, tipTimer = null;

  function tipHTML(href, res) {
    const t = topTip(res);
    const host = esc(res.host || '');
    /* level accent — the tooltip's left edge picks the verdict colour */
    const accent = res.level === 'danger' ? '#dc2626'
                 : res.level === 'suspicious' ? '#c2410c' : '#b45309';
    return `<style>
      .tip{position:fixed;z-index:2147483646;max-width:280px;padding:9px 12px;border-radius:12px;
           background:rgba(255,255,255,.86);backdrop-filter:blur(16px) saturate(160%);-webkit-backdrop-filter:blur(16px) saturate(160%);
           border:1px solid rgba(255,255,255,.92);border-left:3px solid ${accent};box-shadow:0 10px 30px rgba(38,48,90,.20);
           color:#1b2440;font-family:system-ui,'Segoe UI',Roboto,'Noto Sans','Noto Sans Devanagari','Nirmala UI',sans-serif;font-size:12px;line-height:1.45}
      .tip b{display:block;font-size:12px;color:#1b2440;word-break:break-all;margin-bottom:3px}
    </style>
    <div class="tip">
      <b>${host}</b>
      <div>${UILANG === 'hi' ? t.hi : t.en}</div>
    </div>`;
  }

  function showTip(a) {
    if (!tipEl) {
      tipEl = document.createElement('div');
      tipEl.setAttribute('data-surakshit-tip', '');
      tipEl.attachShadow({ mode: 'open' });   // ← was missing: shadowRoot stayed null
      document.documentElement.appendChild(tipEl);
    }
    const href = a.dataset.surakshitHref;
    const res = href && risky.get(href);
    if (!res) return;
    tipEl.style.display = 'block';
    tipEl.shadowRoot.innerHTML = tipHTML(href, res);
    const r = a.getBoundingClientRect();
    const tip = tipEl.shadowRoot.querySelector('.tip');
    const tw = Math.min(280, tip.offsetWidth || 260);
    const th = tip.offsetHeight || 70;
    let x = Math.min(r.left, window.innerWidth - tw - 8);
    let y = r.bottom + 6;
    if (y + th > window.innerHeight - 8) y = Math.max(8, r.top - th - 6);
    tip.style.left = Math.max(8, x) + 'px';
    tip.style.top = y + 'px';
  }

  function hideTip() { if (tipEl) { tipEl.style.display = 'none'; tipEl.shadowRoot.innerHTML = ''; } }

  /* ---------- click confirm (glass popup, Shadow DOM) -------- */
  let confirmEl = null;

  function confirmHTML(href, res) {
    const t = topTip(res);
    const host = esc(res.host || '');
    const lvl = res.level;
    const hi = UILANG === 'hi';
    /* level accent — the card's top edge picks the verdict colour */
    const accent = lvl === 'danger' ? '#dc2626' : lvl === 'suspicious' ? '#c2410c' : '#b45309';
    const head = lvl === 'danger'
      ? (hi ? 'यह लिंक नकली लगता है' : 'This link looks FAKE')
      : lvl === 'suspicious'
        ? (hi ? 'सावधान — जोखिम भरा लिंक' : 'Careful — risky link')
        : (hi ? 'लिंक खोलने से पहले' : 'Before you open this link');
    return `<style>
      .ov{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;
          background:rgba(20,28,52,.36);backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);
          font-family:system-ui,'Segoe UI',Roboto,'Noto Sans','Noto Sans Devanagari','Nirmala UI',sans-serif}
      .card{width:min(340px,calc(100vw - 48px));padding:20px;border-radius:18px;color:#1b2440;
            background:rgba(255,255,255,.86);backdrop-filter:blur(24px) saturate(170%);-webkit-backdrop-filter:blur(24px) saturate(170%);
            border:1px solid rgba(255,255,255,.92);border-top:3px solid ${accent};box-shadow:0 24px 60px rgba(23,32,58,.35)}
      .card h3{margin:0 0 8px;font-size:15px;line-height:1.4;color:${lvl === 'danger' ? '#b91c1c' : '#92400e'}}
      .host{font-size:13px;font-weight:800;color:#1b2440;word-break:break-all;margin-bottom:6px}
      .why{font-size:13px;color:#33405c}
      .why .hi{color:#5d6a85;margin-top:2px}
      .row{display:flex;gap:10px;margin-top:16px}
      button{flex:1;border:0;border-radius:10px;padding:11px 10px;font:inherit;font-size:13px;font-weight:700;cursor:pointer}
      .back{background:rgba(27,36,64,.92);color:#fff}
      .back:hover{background:rgba(27,36,64,1)}
      .go{background:rgba(255,255,255,.62);color:#1b2440;border:1px solid rgba(27,36,64,.22)}
      .go:hover{background:rgba(255,255,255,.85)}
      .note{margin-top:10px;font-size:11px;color:#5d6a85;text-align:center}
    </style>
    <div class="ov" role="alertdialog" aria-modal="true">
      <div class="card">
        <h3>${head}</h3>
        <div class="host">${host}</div>
        <div class="why"><div>${UILANG === 'hi' ? t.hi : t.en}</div></div>
        <div class="row">
          <button class="back">${hi ? 'वापस' : 'Go back'}</button>
          <button class="go">${hi ? 'फिर भी खोलें' : 'Continue anyway'}</button>
        </div>
        <div class="note">National Cyber Helpline 1930</div>
      </div>
    </div>`;
  }

  function navTo(a, href, forceNewTab) {
    if (forceNewTab || a.target === '_blank') window.open(href, '_blank');
    else location.href = href;
  }

  function showConfirm(a, href, res, forceNewTab) {
    closeConfirm();
    const host = document.createElement('div');
    host.setAttribute('data-surakshit-confirm', '');
    const sh = host.attachShadow({ mode: 'open' });
    sh.innerHTML = confirmHTML(href, res);
    document.documentElement.appendChild(host);
    confirmEl = host;

    const key = allowKey(href, res);
    const close = () => { host.remove(); if (confirmEl === host) confirmEl = null; };
    const go = () => {
      allowedLocal.add(key);
      const bare = (res.host || '').replace(/^www\./, '');
      const exact = !!(SurakshitRules.exactAllow && SurakshitRules.exactAllow(res.host));
      try {
        chrome.runtime.sendMessage({ type: 'LINK_ALLOW', host: bare, url: href, exact: exact },
          () => void chrome.runtime.lastError);
      } catch (e) { /* plain tab — page-local only */ }
      close();
      navTo(a, href, forceNewTab);
    };

    sh.addEventListener('click', (e) => {
      if (e.target.classList.contains('back') || e.target.classList.contains('ov')) close();
      else if (e.target.classList.contains('go')) go();
    });
    const onKey = (e) => { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', onKey, true); } };
    document.addEventListener('keydown', onKey, true);
    const backBtn = sh.querySelector('.back');
    if (backBtn) backBtn.focus();
  }

  function closeConfirm() { if (confirmEl) { confirmEl.remove(); confirmEl = null; } }

  /* Shared gate for every navigation attempt on a risky link
   * (plain click, ctrl/cmd/shift+click, middle click). Returns
   * true when the navigation may proceed without a popup. */
  function gateNav(a, href, res, forceNewTab) {
    const key = allowKey(href, res);
    if (allowedLocal.has(key)) { navTo(a, href, forceNewTab); return true; }
    const bare = (res.host || '').replace(/^www\./, '');
    const exact = !!(SurakshitRules.exactAllow && SurakshitRules.exactAllow(res.host));
    try {
      chrome.runtime.sendMessage({ type: 'LINK_IS_ALLOWED', host: bare, url: href, exact: exact }, (r) => {
        if (chrome.runtime.lastError) { showConfirm(a, href, res, forceNewTab); return; }
        if (r && r.allowed) { allowedLocal.add(key); navTo(a, href, forceNewTab); }
        else showConfirm(a, href, res, forceNewTab);
      });
    } catch (err) { showConfirm(a, href, res, forceNewTab); }   // plain tab, not an extension
    return false;   // showConfirm decides the real navigation
  }

  /* capture-phase click: decide BEFORE the page even sees it.
   * Only score >= 50 opens the confirm popup — caution links
   * (25–49) were already warned via outline + tooltip (v0.3.1). */
  function onClickCapture(e) {
    if (e.button !== 0 || e.defaultPrevented) return;
    const modified = e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;
    const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a || !a.dataset.surakshitHref) return;
    const href = a.dataset.surakshitHref;
    const res = confirmRisk.get(href);
    if (!res) return;                       // caution or safe: normal navigation
    e.preventDefault();
    e.stopPropagation();
    gateNav(a, href, res, modified);        // modified click = open in new tab after confirm
  }

  /* middle-click opens a new tab too — same gate (v0.3.1) */
  function onAuxClick(e) {
    if (e.button !== 1) return;
    const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a || !a.dataset.surakshitHref) return;
    const href = a.dataset.surakshitHref;
    const res = confirmRisk.get(href);
    if (!res) return;
    e.preventDefault();
    e.stopPropagation();
    gateNav(a, href, res, true);
  }

  /* ---------- hover delegation for tooltips ------------------ */
  function onOver(e) {
    const a = e.target && e.target.closest ? e.target.closest('a[data-surakshit-level]') : null;
    if (a) { clearTimeout(tipTimer); showTip(a); }
    else { clearTimeout(tipTimer); tipTimer = setTimeout(hideTip, 120); }
  }

  /* ---------- v0.5.2: mark password boxes on suspicious pages --
   * A login form on a host that already scored >= 50 is the whole
   * point of a phishing kit — outline every password field so the
   * danger is visible even if the user ignores the banner. */
  let lastRes = null;                            // freshest analyze() result

  function markCreds(res) {
    if (!res || res.score < 50 || !hints.passwordField) return;
    const accent = res.level === 'danger' ? '#dc2626' : '#d97706';
    try {
      let st = document.getElementById('surakshit-creds-css');
      if (!st) {
        st = document.createElement('style');
        st.id = 'surakshit-creds-css';
        (document.head || document.documentElement).appendChild(st);
      }
      st.textContent =
        'input[type="password"],input[data-surakshit-creds]{' +
        'outline:2px solid ' + accent + ' !important;' +
        'outline-offset:2px !important;' +
        'box-shadow:0 0 0 4px ' + accent + '22 !important}';
      document.querySelectorAll('input[type="password"]').forEach((el) => {
        el.setAttribute('data-surakshit-creds', '1');
      });
    } catch (e) { /* weird page — banner still warns */ }
  }

  /* ---------- run -------------------------------------------- */
  let hints = scanPage();

  /* v0.5.3: pick up the saved popup language (English default) and
   * re-render an already-visible banner if the stored pref is Hindi */
  try {
    chrome.storage.sync.get({ lang: 'en' }, (v) => {
      if (v && v.lang === 'hi') UILANG = 'hi';
      if (bannerEl && lastRes) bannerEl.shadowRoot.innerHTML = bannerHTML(lastRes);
    });
  } catch (e) { /* plain browser tab */ }

  const local = SurakshitRules.analyze(location.href, hints);
  console.log('[PhishGuard] content script works. Score:', local.score, local.level, local);
  showBanner(local);
  lastRes = local;
  markCreds(local);

  scanLinks();
  sendLinksUpdate();

  document.addEventListener('click', onClickCapture, true);   // capture: run first
  document.addEventListener('auxclick', onAuxClick, true);    // middle-click new tab
  document.addEventListener('mouseover', onOver, true);
  const mo = new MutationObserver(scheduleScan);
  mo.observe(document.documentElement, { childList: true, subtree: true });

  try {
    chrome.runtime.sendMessage({ type: 'PAGE_SCAN', url: location.href, hints: hints, links: linksSummary() }, (res) => {
      if (chrome.runtime.lastError) return;   // e.g. opened outside the extension
      if (res) { lastRes = res; showBanner(res); markCreds(res); sentScore = res.score; }   // final score incl. domain age
    });
  } catch (e) { /* not running as an extension (plain browser tab) */ }

  /* v0.5.3: SPA navigations (pushState/replaceState/hash) swap whole
   * sections without a page load — hook them so the fresh view is
   * judged like a fresh page. */
  try {
    const ps = history.pushState.bind(history);
    const rs = history.replaceState.bind(history);
    history.pushState = function () {
      const r = ps.apply(null, arguments);
      scheduleScan();
      return r;
    };
    history.replaceState = function () {
      const r = rs.apply(null, arguments);
      scheduleScan();
      return r;
    };
    window.addEventListener('popstate', scheduleScan);
    window.addEventListener('hashchange', scheduleScan);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) scheduleScan();
    });
  } catch (e) { /* very old engine */ }

  /* ---------- v0.5.2: popup opens -> refresh link counts -------
   * The popup asks this tab for a fresh scan summary, so the chip
   * is never stale (late-loaded links, MutationObserver lag). */
  try {
    chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
      if (msg && msg.type === 'POPUP_RESCAN') {
        try { scanLinks(); sendLinksUpdate(); } catch (e) { /* keep old counts */ }
        sendResponse({ ok: true, links: linksSummary() });
      }
      /* v0.5.3: language toggle in the popup — flip open surfaces live */
      if (msg && msg.type === 'LANG_CHANGED' &&
          (msg.lang === 'en' || msg.lang === 'hi')) {
        UILANG = msg.lang;
        if (bannerEl && lastRes) bannerEl.shadowRoot.innerHTML = bannerHTML(lastRes);
        if (tipEl) { tipEl.style.display = 'none'; tipEl.shadowRoot.innerHTML = ''; }
        sendResponse({ ok: true });
      }
      return false;                            // synchronous response only
    });
  } catch (e) { /* plain browser tab */ }
})();
