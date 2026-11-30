# PhishGuard — Fake Site Alert for India

A Chrome extension (Manifest V3) that warns **in Hindi + English** when a website looks like a
fake bank / KYC / UPI / lottery scam. It shows a **0–100 risk score**, explains *why* in simple
language, and drafts a ready-to-file complaint for **cybercrime.gov.in / CERT-In**.

## Features

- Page risk score (0–100) with plain-language reasons, in Hindi and English
- Link scanner: text-vs-destination mismatch, fake `.apk` downloads, shorteners, UPI links, WhatsApp hand-offs
- Brand-impersonation detection from URL, page title, logo images and page text
- "Trusted — official site" verdict for allowlisted domains (amazon.com, linkedin.com, `*.bank.in`, `*.gov.in` …)
- Domain-age check via free RDAP lookup (only on already-suspicious pages)
- One-click complaint draft for cybercrime.gov.in / CERT-In
- 105-case regression suite that runs in the browser or in Node

## Quick start (Chrome, 2 minutes)

1. Open `chrome://extensions`
2. Turn on **Developer mode** (top right)
3. Click **Load unpacked** → select this `phishguard/` folder
4. Open any website → DevTools console should print:
   `[PhishGuard] content script works. Score: …`

## Test it

NOTE: **Serve over localhost — pages opened straight from disk (`file://`) get NO content
scripts**, so the fake-SBI demo will look like nothing works. From the project root:

```
python -m http.server 8000
```

| URL | What should happen |
|---|---|
| `http://localhost:8000/test/phish.html` | Fake SBI "KYC" page → red warning banner, popup score ≥ 75 |
| `http://localhost:8000/test/fake-amazon.html` | **Fake Amazon login** (brand only in title/logo, no brand in the URL) → banner + red password outline, score ≥ 50. The page that scored 0–10 before v0.5.3 |
| `http://localhost:8000/test/fake-linkedin.html` | **Fake LinkedIn login** ("account blocked" pressure text + brand title) → banner + red password outline |
| `http://localhost:8000/test/test.html` | Self-test: page cases + **link-scanner cases** + registrable + brand-text — every row **PASS** |
| `http://localhost:8000/test/links-demo.html` | Link scanner demo: risky links get outlines, hover = reason, click (score ≥ 50) = glass confirm popup |
| `http://localhost:8000/test/ui-preview.html` | **Glass UI preview**: warning banner + link outlines + tooltip + confirm popup on ONE page — works in any browser, no extension loading |
| `http://localhost:8000/test/selftest.html` | **Self test / doctor page**: four lights — connection, extension loaded, rules.js, popup check — tells you exactly what is wrong |
| REAL `amazon.com` / `linkedin.com` / `flipkart.com` | **Trusted — official site** (green), links chip counts scanned links, zero outlines — that is CORRECT behaviour |
| follow `DEMO.md` | **Live demo script**: 6-minute presentation flow with pre-flight, talking points, troubleshooting and honest limits |
| `node test/rules.node.js` | The SAME 105 checks under Node, exit code 0 when green |

Both runners load one shared case list (`test/cases.js`), so browser and Node can never drift apart.

## Who touches what (avoid merge conflicts)

| Person | Files | Don't touch |
|---|---|---|
| Logic | `rules.js`, `background.js`, `content.js` | popup UI |
| UI | `popup/*` | `rules.js` |

```
phishguard/
├── manifest.json          # MV3 manifest (content scripts run in all frames)
├── DEMO.md                # live demo script (pre-flight, 6-minute flow, troubleshooting)
├── background.js          # logic — service worker: scoring, domain age (RDAP), badge,
│                          #         per-session link allow-list ("continue anyway")
├── content.js             # logic — page scan + banner + link scanner
│                          #         (outline / tooltip / click confirm, all Shadow DOM)
├── rules.js               # logic — detection brain: analyze() + analyzeLink() (pure)
├── popup/
│   ├── popup.html         # UI
│   ├── popup.css          # UI
│   └── popup.js           # UI + complaint draft
├── icons/                 # 16 / 48 / 128 px
├── test/
│   ├── cases.js           # shared regression cases (single source of truth)
│   ├── rules.node.js      # Node runner (no browser needed)
│   ├── test.html          # browser runner (same cases)
│   ├── links-demo.html    # manual demo page for the link scanner
│   ├── ui-preview.html    # glass UI preview: banner + tooltip + confirm in any browser
│   ├── selftest.html      # doctor page: why is the extension not reacting?
│   ├── phish.html         # fake SBI page (demo + testing)
│   ├── fake-amazon.html   # fake Amazon login — brand only in title/logo (v0.5.3 demo)
│   ├── fake-linkedin.html # fake LinkedIn login — pressure text + brand title (v0.5.3 demo)
│   └── repro_brands.js    # Node repro for the amazon/linkedin/text round
├── README.md
├── CHANGELOG.md           # release history (bump.sh prepends new entries)
├── bump.sh                # version bump + tag helper
└── .gitignore
```

## Data contract (give this to any UI AI)

`popup.js` renders whatever the background gives it. The shape is always:

```js
res = {
  url: "https://...",
  host: "sbi-kyc-update.xyz",
  score: 85,                    // 0–100
  level: "danger",              // safe | caution | suspicious | danger
  flags: [{ id: "brand_fake", w: 40, b: "SBI" }],
  age: 3,                       // days, may be undefined
  registered: "2026-11-01",     // may be undefined
  links: {                      // NEW in v0.3.0 — optional, may be missing
    scanned: 27,                // links analyzed on the page (cap 300)
    risky: 2,                   // links with score >= 25
    worst: { href: "https://...", host: "...", score: 75, level: "danger" }
  }
}
```

`w` = weight of the flag, `b` = brand/detail used inside the explanation sentence.
Existing fields never change; new ones are additive only.

## Popup element-ID contract (never rename these)

| ID | Element |
|---|---|
| `out` | main results container (`<main>`) |
| `lang` | Hindi/English toggle button |
| `d` | reasons list (`<ul>`) |
| `cp` | Copy complaint button |
| `pt` | Open cybercrime.gov.in button |
| `ce` | Email CERT-In button |
| `linksChip` | "N risky links on this page" (new in v0.3.1, optional — hide when `res.links` is empty) |

Prompt template for UI AIs (works with any model):

> "Redesign popup.html and popup.css for a Chrome extension. Keep popup.js working. Data is
> `res` (shape above). Show score as a big colored gauge, reasons as a list, Hindi/English
> toggle, and buttons: Copy complaint, Open cybercrime portal, Email CERT-In. Width 380px.
> Don't change element IDs: `out`, `lang`, `d`, `cp`, `pt`, `ce`."

Tip: opening `popup/popup.html` in a normal browser shows the popup with **demo data** (chip at
the top) — handy for UI previews without loading the extension.

## How detection works

`rules.js` adds weighted flags and caps the sum at 100:

| Flag | Weight | Trigger |
|---|---|---|
| `brand_fake` | 40 | Bank/UPI/tech brand name in the address (not the official domain) — or the brand claimed in the page TITLE / LOGO IMAGE while the address belongs to nobody (fires only with intent: password / OTP / UPI / urgency / parcel text) |
| `typo_brand` | 40 | Address 1–2 letters away from a famous domain |
| `ip_host` | 35 | Raw IP address instead of a domain |
| `insecure_login` | 35 | Password field on plain HTTP |
| `punycode` | 30 | Look-alike unicode letters (`xn--`) |
| `new_domain` | 30 / 15 | Registered < 30 / < 90 days ago |
| `bad_tld` | 25 / 15 | Abused cheap TLDs (`.xyz` `.icu` `.top` …) |
| `external_form` | 25 | Login form posts to a different site |
| `url_keywords` | 20 | kyc / verify / refund / lottery … in the address |
| `scam_text` | 15 × packs (max 30) | Scam PHRASE packs found in the page text (new in v0.5.3): lottery-prize, KYC-expired, processing/customs fee, fake job, OTP-share, fake govt scheme. One pack fires only with intent (password/OTP/UPI/urgency/parcel); two packs = the page IS the scam |
| `otp_ask` | 20 | Page asks for an OTP |
| `upi_receive` | 25 | "Enter UPI PIN to RECEIVE money" — receiving never needs a PIN |
| `gov_fake` | 35 | Gov-scheme words (yojana / sarkari / scholarship / kisan …) without a `.gov.in` / `.nic.in` domain |
| `fake_suffix` | 35 | Official ending buried MID-host: `gov.in.net`, `bank.in.xyz`, `sbi.co.in.evil.com` (gov.in / nic.in / bank.in / co.in + more labels) |
| `parcel_fee` | 20 | Page demands a parcel / courier / customs fee |
| `deep_subdomains` | 15 | 4+ labels in the host |
| `upi_ask` | 15 | Personal UPI handle on the page |
| `urgency` | 15 | "Blocked in 24 hours" pressure text |
| `many_hyphens` | 10 | 3+ hyphens in the host |
| `long_host` | 10 | Host ≥ 26 chars |

Levels: **0–24 safe · 25–49 caution · 50–74 suspicious · 75–100 danger.**

**Trusted verdict (new v0.5.3):** allowlisted official domains (`amazon.com`, `linkedin.com`,
`*.bank.in`, `*.gov.in` …) score 0 with `res.trusted = true` + `res.trustedBrand` — the popup
shows "Trusted — official site" with the brand name instead of a number. Real famous sites are
SAFE BY DESIGN: no banner, no outlines, the links chip just counts what was scanned.

### Link scanner (`analyzeLink(href, text, pageHost)` → same res shape with `link: true`)

Every `<a href>` on the page (cap 300, MutationObserver for late-loaded links). Own weight
table (LINK_W) so link noise can never push the PAGE verdict to danger — risky links get
outline + tooltip + click confirm instead.

| Flag | Weight | Trigger |
|---|---|---|
| `apk_file` | 50 | `.apk` download outside the Play Store |
| `upi_collect` | 50 | `upi://pay` (also `bhim:`, `tez:`) — money moves on click |
| `data_url` | 45 | `data:text/html` hidden page |
| `text_mismatch` | 35 | Link text names a domain, href goes elsewhere |
| `brand_mismatch` | 15 (+30 when backed) | Short CTA text (≤ 8 words) claims a brand, href is not it. **Alone it stays safe (15 < 25)** — it only counts when a second signal backs it: bad TLD, shortener, `brand_fake`, `.apk`, or action words in the text (login / KYC / update / verify / claim / download / refund) |
| `intent_link` | 30 | `intent://` app-open / install link |
| `shortener` | 25 | bit.ly / t.co / cutt.ly … — real destination hidden |
| `chat_redirect` | 25 | wa.me / t.me / m.me — warn only, **never block** |
| `shared_link` | 15 | Shared platform as destination |
| `js_scheme` | 15 | `javascript:` with real code (void(0) no-ops are ignored) |

Link-scanner safeguards: generic anchors ("click here", "download", "यहाँ क्लिक करें") never
flag; same-site navigation never flags; **brand-owned shorteners are same-site too** (`lnkd.in`
on linkedin.com, `amzn.to` on amazon, `t.co` on x.com — v0.5.3); trusted (allowlisted)
destinations never flag; redirect wrappers (`google.com/url?q=`, `l.facebook.com`, Outlook
safelinks) are unwrapped one level before judging. Behavior by level: **caution links (25–49)**
get outline + tooltip and open normally; **suspicious/danger links (≥ 50)** also get a glass
confirm popup on click (Go back / Continue anyway — "Continue anyway" remembers normal sites by
host, but shorteners and shared hosts by the exact URL, for the session). Ctrl/Cmd/Shift-click
and middle-click go through the same gate and open in a new tab after confirmation.

- Official domains (allowlist in `rules.js`) are never flagged as brand fakes — **except**
  shared platforms and shorteners (`docs.google.com`, `forms.gle`, `sites.google.com`,
  `github.io`, `bit.ly` …): scammers host on them, so they score like any other site.
- **Registry-restricted official zones** (`*.gov.in`, `*.nic.in`, `*.bank.in`) skip the brand
  check entirely — the public cannot register there (NIC / RBI-IDRBT run those zones), so
  `pmkisan.nic.in` is always genuine. The mirror trick is flagged instead: an official ending
  MID-host (`gov.in.net`) is a deliberate fake (+35), because nobody outside those registries
  could have registered it.
- Brand mentions are matched with **word boundaries on a small page surface** (title,
  headings, logo alt) — never the whole body text, so "policy"/"company" can't fake a brand.
- **Page text & images are analyzed (v0.5.3):** `titleBrand` (brand in `<title>`), `imgBrands`
  (brand logo hosted on the brand's own image domains or alt-named), and `bodyText` (first 4 KB,
  scam-phrase packs only). Text/image brand claims need INTENT (password / OTP / UPI / urgency /
  parcel) so reviews and news articles never flag. The FULL page scan re-runs on DOM changes,
  SPA navigation (`pushState` / `hashchange`), and tab focus — a login form rendered 5 seconds
  after load is judged exactly like one in the initial HTML.
- Domain age comes from a free **RDAP lookup** (rdap.org, no API key) on the **registrable**
  domain — only fetched for already-suspicious sites and cached 24 h. Privacy note: for those
  sites the domain is sent to rdap.org.
- The red/orange warning banner is rendered inside a **Shadow DOM** on the page, so site CSS
  cannot break it. Banner is **top-frame only**; link scanning also runs in frames ≥ 250×150
  (for Gmail-style bodies); tiny frames (ads) are skipped.
- Badge: `!!` red (danger), `!` orange (suspicious), `·` amber (caution), empty (safe).

### Honest limits (say these if asked)

- Link scanning judges **addresses, not page content** — a clean-looking brand-new domain
  can slip through until the page itself asks for credentials.
- A brand that appears **only in the path** (`fakebank.in/sbi/login`) scores 0 from the URL
  alone — it gets caught by the page signals (title + OTP field + urgency) instead, so a
  surface-clean clone of that shape stays unflagged until it asks for credentials.
- Blocking (roadmap) would be an overlay, not network-level.
- "Works on WhatsApp Web and Gmail": **unverified claim** — Gmail may render message bodies
  in iframes that behave differently per view. Test on a real account before pitching it.
- Cross-origin ad iframes are invisible to any content script; we skip tiny frames instead.

## Git & versioning

Versions follow [semver](https://semver.org): `MAJOR.MINOR.PATCH`. The single source of truth is
`manifest.json`; `bump.sh` keeps `rules.js` (`VERSION`) in sync, and the popup footer reads the
version from the manifest at runtime.

Bug-fix routine:

```
git checkout -b fix/short-name
# ...edit...
node test/rules.node.js                      # must be green
git add -A && git commit -m "fix: what you fixed"
git checkout main && git merge fix/short-name
./bump.sh patch "what you fixed"             # bumps version, updates CHANGELOG.md, commits, tags
git push origin main --tags
```

| Change | Command | Example |
|---|---|---|
| Bug fix | `./bump.sh patch "msg"` | 0.5.3 → 0.5.4 |
| New feature | `./bump.sh minor "msg"` | 0.5.3 → 0.6.0 |
| Breaking change | `./bump.sh major "msg"` | 0.5.3 → 1.0.0 |

Commit prefixes: `fix:` bug, `feat:` feature, `docs:` docs, `test:` tests, `chore:` release/misc.
Teammates: `git clone <url>`, `git pull` before you start. Split logic/UI per the table above.

## Roadmap

- [ ] More languages: Tamil, Telugu, Bengali, Marathi (strings live in `popup.js` → `T`)
- [ ] Screenshot attach in complaint draft
- [ ] Community report feed ("n others flagged this today")
- [ ] Firefox port (WebExtensions)
- [ ] Model-based URL scoring (train on PhishTank / OpenPhish feeds)

## Notes

- Not affiliated with SBI, NPCI, CERT-In or cybercrime.gov.in — we only link to official
  reporting channels.
- Official channels: **cybercrime.gov.in** · helpline **1930** · CERT-In: incident@cert-in.org.in
