/* ============================================================
 * PhishGuard — background.js · service worker
 * - receives PAGE_SCAN (url + page hints) from content.js
 * - re-runs rules, enriches with domain age (free RDAP lookup)
 * - stores per-tab results for the popup, drives the badge
 * - per-session link allow-list: normal hosts are remembered by
 *   host, shorteners / shared hosts by EXACT URL (v0.3.1 — one
 *   approved bit.ly link must not clear every bit.ly link)
 * ============================================================ */
importScripts('rules.js');

const AGE_TTL = 24 * 60 * 60 * 1000;                 // 24 h
const ageCache = new Map();                          // host -> {age, registered, ts}
const resMemory = new Map();                         // tabId -> res (fallback)
const linkAllowed = new Set();                       // allow keys: 'h:<host>' or 'u:<url>'
const sess = (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.session)
  ? chrome.storage.session
  : null;

/* allow-list key from a LINK_ALLOW / LINK_IS_ALLOWED message.
 * exact=true  -> the URL itself (shorteners, shared hosts)
 * exact=false -> the whole host (convenient for normal sites) */
function allowKeyOf(msg) {
  if (msg.exact) return 'u:' + String(msg.url || '').toLowerCase();
  const h = String(msg.host || '').toLowerCase().replace(/^www\./, '');
  return 'h:' + h;
}

/* restore the per-session link allow-list (survives SW restarts) */
(async () => {
  if (!sess) return;
  try {
    const o = await sess.get('linkok');
    if (Array.isArray(o.linkok)) o.linkok.forEach((h) => linkAllowed.add(h));
  } catch (e) { /* fresh session */ }
})();

chrome.runtime.onInstalled.addListener(() => {
  console.log('[PhishGuard] background works. v' + SurakshitRules.VERSION);
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || typeof msg.type !== 'string') return;

  if (msg.type === 'PAGE_SCAN') {
    const tabId = sender && sender.tab ? sender.tab.id : null;
    (async () => {
      const res = await fullAnalyze(msg.url || (sender.tab && sender.tab.url) || '', msg.hints || {});
      if (tabId != null) { await storeRes(tabId, res); setBadge(tabId, res); }
      sendResponse(res);
    })();
    return true; // async sendResponse
  }

  if (msg.type === 'LINKS_UPDATE') {
    /* content.js finished scanning the page's links — merge the
     * summary into the stored res (additive: res.links) */
    const tabId = sender && sender.tab ? sender.tab.id : null;
    if (tabId != null && msg.links && typeof msg.links === 'object') {
      (async () => {
        const res = await loadRes(tabId);
        if (res) { res.links = msg.links; await storeRes(tabId, res); }
      })();
    }
    return;                                          // fire-and-forget
  }

  if (msg.type === 'LINK_ALLOW') {
    /* user clicked "Continue anyway" — remember for this session */
    const key = allowKeyOf(msg);
    if (key.length > 2) {
      linkAllowed.add(key);
      if (sess) { try { sess.set({ linkok: Array.from(linkAllowed) }); } catch (e) {} }
    }
    sendResponse({ ok: true });
    return true;
  }

  if (msg.type === 'LINK_IS_ALLOWED') {
    sendResponse({ allowed: linkAllowed.has(allowKeyOf(msg)) });
    return true;
  }

  if (msg.type === 'GET_RESULT') {
    (async () => {
      const tabId = msg.tabId;
      let res = await loadRes(tabId);
      if (!res) {
        let url = msg.url || '';
        if (tabId != null) {
          try {
            const tab = await chrome.tabs.get(tabId);
            if (tab && tab.url) url = tab.url;
          } catch (e) { /* tab may be gone */ }
        }
        res = await fullAnalyze(url, {});
        if (tabId != null) { await storeRes(tabId, res); setBadge(tabId, res); }
      }
      sendResponse(res);
    })();
    return true;
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  resMemory.delete(tabId);
  if (sess) { try { sess.remove('res:' + tabId); } catch (e) {} }
});

/* ------------------------------------------------------------ */

async function fullAnalyze(url, hints) {
  let res = SurakshitRules.analyze(url, hints);
  // Domain age costs a network call — only bother when already suspicious.
  // RDAP only knows registrable domains: query "hdfcbank-support.com",
  // never "secure-login.hdfcbank-support.com" (that 404s).
  if (res.host && res.score >= 25 && typeof res.age !== 'number') {
    const target = ageTarget(res.host);
    if (target) {
      const a = await getAge(target);
      if (a && typeof a.age === 'number') {
        res = SurakshitRules.analyze(url, Object.assign({}, hints, {
          age: a.age, registered: a.registered
        }));
      }
    }
  }
  return res;
}

function ageTarget(host) {
  if (!host) return '';
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) || host.charAt(0) === '[') return ''; // IPs: no RDAP domain lookup
  return SurakshitRules.registrable ? SurakshitRules.registrable(host) : host;
}

async function getAge(host) {
  const key = 'age:' + host;
  const fresh = (o) => o && typeof o.age === 'number' && o.ts && (Date.now() - o.ts < AGE_TTL);

  try {
    if (sess) {
      const o = (await sess.get(key))[key];
      if (fresh(o)) return o;
    }
  } catch (e) { /* fall through */ }
  if (fresh(ageCache.get(key))) return ageCache.get(key);

  const out = {};
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 4000);
    const r = await fetch('https://rdap.org/domain/' + encodeURIComponent(host), {
      signal: ctl.signal,
      headers: { 'Accept': 'application/rdap+json' }
    });
    clearTimeout(timer);
    if (r.ok) {
      const j = await r.json();
      const ev = (j.events || []).find((e) => /registration/i.test(e.eventAction || ''));
      if (ev && ev.eventDate) {
        const t = Date.parse(ev.eventDate);
        if (!isNaN(t)) out.age = Math.max(0, Math.round((Date.now() - t) / 86400000));
        out.registered = ev.eventDate.slice(0, 10);
        out.ts = Date.now();
      }
    }
  } catch (e) { /* offline / unsupported TLD / too slow — fine */ }

  if (typeof out.age === 'number') {
    ageCache.set(key, out);
    if (sess) {
      try { const o = {}; o[key] = out; await sess.set(o); } catch (e) {}
    }
  }
  return out;
}

async function storeRes(tabId, res) {
  resMemory.set(tabId, res);
  if (sess) {
    try { const o = {}; o['res:' + tabId] = res; await sess.set(o); } catch (e) {}
  }
}

async function loadRes(tabId) {
  try {
    if (sess) {
      const o = await sess.get('res:' + tabId);
      if (o && o['res:' + tabId]) return o['res:' + tabId];
    }
  } catch (e) { /* fall through */ }
  return resMemory.get(tabId) || null;
}

function setBadge(tabId, res) {
  let text = '', color = '#1a73e8';
  if (res && res.host) {
    if (res.score >= 75)      { text = '!!'; color = '#d93025'; }
    else if (res.score >= 50) { text = '!';  color = '#e8710a'; }
    else if (res.score >= 25) { text = '·';  color = '#f9ab00'; }
  }
  try {
    chrome.action.setBadgeText({ tabId, text });
    chrome.action.setBadgeBackgroundColor({ tabId, color });
  } catch (e) { /* action API not ready yet */ }
}
