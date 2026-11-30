# Changelog

All notable changes to PhishGuard. Newest first. `bump.sh` prepends new releases below this line.

<!-- bump-marker -->

## History (before git)

**v0.5.3** (kit is brand-agnostic — the engine now is too)
1. **Why Verizon failed**: `cc3339` is pure hex but flips letter↔digit only once — under the
   v0.5.2 flip threshold (>= 3) — and Verizon was not a known brand. Only `long_host` fired.
2. **Hex-token detector**: any hyphen-split subdomain token that is pure hex, >= 6 chars and
   mixes letters with digits (`cc3339`, `7e3df1`, `a1b2c3`, `abc123`) fires `random_sub` (+20).
   This is brand-independent — the kit's naming scheme itself is the signal.
3. **25 global brands** added with official-domain allowlist entries (list in README header).
   Common words (spectrum, target, bell) deliberately excluded to protect real sites.
4. **English-first results**: the on-page banner, hover tooltip and click-confirm now render in
   the popup's selected language (English default; the हिंदी toggle in the popup flips an open
   banner instantly). No more Hindi-first mixed warnings. A leftover Hindi preference is reset
   to English exactly once (flagged in storage) — the toggle keeps working.
5. **The user round — "fails for amazon/linkedin, shows only 10%, doesn't check pics and txt":**
   - `titleBrand` + `imgBrands` hints: a brand claimed ONLY in the page title or logo image now
     fires `brand_fake` (+40) when the host belongs to nobody and the page shows intent —
     `account-secure-alerts-online.com` with an Amazon logo went 0 → 90 (danger).
   - `scam_text` (+15 per pack, max 2): scam phrase packs in the page text — lottery-prize,
     KYC-expired, processing/customs fee, fake job, OTP-share, fake govt scheme. Two packs fire
     on their own; one pack needs intent. The WhatsApp-lottery page went 45 → 75 (danger).
   - **Full re-scan**: the page is re-collected and re-analyzed on every DOM change (600 ms
     debounce), SPA navigations (pushState/replaceState/hashchange/popstate) and tab focus —
     late-rendered login forms used to be invisible forever (the deep "only 10%" cause).
   - **Trusted verdict**: allowlisted domains score 0 with `trusted: true` + `trustedBrand` —
     the popup says "Trusted — official site" instead of a capped 10/100 that read like a bug.
   - **Brand-owned shorteners** (`lnkd.in` on linkedin.com, `amzn.to` on amazon, `t.co` on
     x.com) are same-site now — real famous sites no longer light up with dashed outlines.
   - Typosquat targets extended: `amazon.com`, `linkedin.com`, `paypal.com`, `netflix.com`,
     `instagram.com` (`amazom.com` now trips `typo_brand`).
6. Suite: 105/105 (Amazon/LinkedIn fake pages ×4, trusted real-site guards ×3, scam-text and
   no-intent FP guards, brand-owned shortener cases ×5 added).

**v0.5.2** (the fake-FedEx fix — detection gap + invisible feedback)
1. **Why it scored 10/100**: FedEx was not a known brand, the random kit token `7e3df1-`
   matched no heuristic (only 3 labels, 2 hyphens — under both structural thresholds), so
   only `long_host` (+10) fired.
2. **Courier brands added**: FedEx, DHL, UPS, USPS, Blue Dart, DTDC, Ecom Express,
   XpressBees (official domains allowlisted, typo targets extended). `brand_fake` (+40) now
   fires from the host AND from the page title / logo text when a password form is present.
3. **`random_sub` (+20)**: a subdomain label that mixes letters and digits with >= 3
   digit↔letter flips (`7e3df1`, `a1b2c3`) is machine-generated — human words (`covid19`,
   `test123`) flip once or twice. Amplifier only: stays below the warn threshold alone, so
   CDN shard hosts never flag.
4. **`creds_entry` (+15)**: a password form on an https host that ALREADY scores >= 50 is a
   credential-harvest page. The screenshot page now lands at 70 (suspicious) from the URL
   alone, 85 (danger) once the password box is seen.
5. **On-page visibility**: password boxes get a red outline + glow when score >= 50; the
   popup's links chip is always visible — "N risky" (colored), "N scanned — none risky",
   "no clickable links", or "not scanned — refresh the tab" — and a popup-open
   `POPUP_RESCAN` message refreshes the counts live. Suite: 81/81.

**v0.5.1** (final branding pass — rename + grey glass)
1. **Renamed to PhishGuard**: extension name, popup header, console tag
   (`[PhishGuard] content script works`), docs, folder and zip name. The internal JS API keeps
   the name `SurakshitRules` — code-level only, invisible to users; renaming it would churn
   every test contract for zero user value.
2. **Grey monochrome glass**: saffron/emerald/indigo backdrop orbs replaced with neutral
   silver-grey; logo checkmark and helpline number are ink. The only colour on screen is the
   functional verdict colour (score, chip, gauge aura, banner/tooltip edges).
3. **Hindi removed from branding surfaces only**: tagline is "Safe browsing for India", demo
   chip and complaint signature are plain English. The Hindi/English content toggle stays —
   it is a feature, not branding.
4. No logic changes — suite stays 73/73.

**v0.5.0** (UI rebuild — frosted daylight glass, review feedback: “not glass, looks the same”)
1. **Real glass, not a dark skin**: backdrop switched from near-black to a light gradient with
   three colour orbs (saffron / emerald / indigo) behind frosted white panels (white 42–68% +
   blur 22px + saturate 170% + 1px white border + inner top highlight). The blur finally has
   colour to chew, so cards read as translucent glass instead of a black theme.
2. **Layout actually changed**: the hero card is now a split composition — arc gauge on the
   left (with a verdict-tinted aura behind it), verdict chip + hostname + URL + age stacked on
   the right — instead of the old centered gauge stack. “Copy complaint” is a full-width
   ink-glass primary button; the portal / CERT-In buttons sit side-by-side beneath it.
3. **In-page surfaces match**: banner moved from a dark tinted bar to white frosted glass with
   a level-coloured bottom edge; tooltip is white glass with a level-coloured left edge; the
   confirm popup is a white frosted card over a blurred dim overlay. Safety hierarchy
   inverted: “Go back” is the strong ink button, “Continue anyway” the quiet glass one.
4. **Level colours retuned for light glass** (deep, readable variants: safe #0e8a4d,
   caution #b45309, suspicious #c2410c, danger #dc2626) — still driven by the same `COLORS`
   map / `--c` contract in popup.js.
5. **Emoji sweep completed everywhere**: UI strings were already clean in v0.4.1; the test
   pages and this README are plain text now too.
6. No detection-logic changes — `rules.js` only gets the version string; contracts untouched;
   suite stays 73/73.

**v0.4.1** (UI refinement — neutral glass, no emoji)
1. **Tricolour removed**: the 3px flag strip on the popup, the banner's tricolour hairline and
   the saffron/green background glows are gone. Backdrop is now a neutral cool-grey glass
   gradient; the only colour on screen is the verdict's level colour (score number, gauge,
   verdict chip, banner heading tint, confirm-card edge).
2. **Emoji-free UI**: popup demo chip, footer pills, button labels, risky-links chip, the
   reasons list (warning/check icons → CSS dot markers) and the banner heading are all plain
   text now. Nothing user-facing carries an emoji.
3. **Less-cluttered layout**: reason rows are quiet dot-marked lines with the weight badge
   (`+40`) floated right; all three action buttons are uniform glass (primary is just a
   brighter glass, no orange gradient); logo is a monochrome glass shield; cards got a subtle
   inner highlight for a more physical glass read.
4. No logic changes — rules.js, cases.js and the data/ID contracts are untouched; suite stays
   73/73.

**v0.4.0** (review round 3 fixes + glass UI first pass)
1. **Official zones skip the brand check**: no `brand_fake` / page-brand check on hosts inside
   `*.gov.in`, `*.nic.in` or `*.bank.in` — the public cannot register inside those zones, so
   `pmkisan.nic.in` (was 40, "pretends to be PM Kisan") now scores **0**. Look-alikes outside
   them (`pmkisan-gov.in`, `sbi-bank.in`) still flag — the check is label-based, not substring.
2. **New `fake_suffix` flag (+35)**: an official ending buried MID-host with more labels after
   it is always deliberate imitation — `gov.in.net/login` 35→**70**, `bank.in.xyz/sbi`
   25→**60**, `co.in.evil.com` → 50, `sbi.co.in.evil.com` → 90. Works on pages AND links
   (the link scanner re-uses the page rules for the destination).
3. 3 new regression cases (`pmkisan.nic.in` safe, `gov.in.net` suspicious, `bank.in.xyz`
   suspicious) — suite now **73 checks** in both runners.
4. **Glass UI first pass**: popup redesigned in dark glassmorphism (translucent blurred cards,
   tricolour hairline, level-tinted gauge/chips, saffron gradient primary button, bright
   on-dark verdict colours); warning banner is now glass with a tricolour hairline; the link
   confirm popup got a level-colored top edge. All element IDs and the `render(res)` contract
   unchanged — popup.js still drives everything.
5. `test/ui-preview.html` — one page that shows banner + outlines + tooltip + confirm popup in
   any browser (loads `rules.js` + `content.js` directly, like `links-demo.html`).
6. `fake_suffix` explained in the popup, tooltips and complaint draft (bilingual).

**v0.3.2** (real-site FP fixes — found running the review's step-5 checklist)
1. **`bank.in` zone trusted**: RBI directive (Apr 2025) moved every regulated bank to
   `*.bank.in` by Oct 31 2025; `sbi.co.in` now redirects to `sbi.bank.in`. Without this fix
   the REAL SBI site scored 40 ("pretends to be SBI") and links to it scored 85. One ALLOW
   entry covers all banks (IDRBT is the sole registrar — third-party names can't exist there).
2. Link brand-claims now compare **registrable domains** (`sbi.bank.in` vs the old
   `onlinesbi.sbi` in BRANDS) so normal anchors to the new bank domains stay clean.
3. `sbi.bank.in` added to typo-squat targets — `sbibank.in`-style look-alikes get caught.
4. Government check accepts any country-run `*.gov.<cc>` / bare `.gov` (UK NCSC and CPS
   articles were flagged `gov_fake`); fake-gov detection still fires on `.xyz` clones.
5. `web.archive.org` (public archive) and `flipkart.net` (Flipkart corporate) allowlisted.
6. 13 new regression cases (70 total). Verified on saved snapshots of a real Wikipedia
   article (1,192 links) and the Flipkart homepage (459 links): **0 flagged links**.

**v0.3.1** (review fixes — false positives + hardening)
1. `brand_mismatch` alone now scores **15 (< 25)**: news headlines ("SBI hikes lending rates"
   → thehindu.com), checkout buttons ("Pay with PhonePe") and social links ("Follow SBI on
   Twitter") no longer get outlined or pop up. It only counts when backed by a second signal:
   bad TLD, shortener, `brand_fake`, `.apk`, or action words in short text (login / KYC /
   update / verify / claim / download / refund) → +30.
2. Click-confirm popup now opens only at **score ≥ 50**; caution links (25–49) keep the
   outline + tooltip but navigate normally.
3. The 4 news/checkout links above are regression cases in `test/cases.js` (suite now 57
   checks), plus a backed-claim caution case and the `"www.hdfcbank.com" → tinyurl.com`
   flagship danger case.
4. "Continue anyway" remembers **shorteners and shared hosts by exact URL** (`SurakshitRules
   .exactAllow()`), normal sites still by host — one approved bit.ly link no longer clears
   every bit.ly link for the session.
5. `esc()` helper in content.js — every value injected into `innerHTML` (banner, tooltip,
   confirm popup) is HTML-escaped (defense in depth; popup.js already had `escapeHtml`).
6. Popup shows **"N risky links on this page"** (new `linksChip` element, colored by the
   worst link) and the complaint draft lists risky-link counts + the worst destination.
7. Middle-click and Ctrl/Cmd/Shift-click go through the same confirm gate (open in new tab).
8. The risky-link count no longer includes links the page has removed (verdict cache is
   pruned to links present in the latest pass).

**v0.3.0** (link scanner)
1. `analyzeLink()` — pure link-verdict function in `rules.js`: text-vs-destination mismatch
   (domain in text, or brand claim in short CTA text), APK downloads, `upi://` payment links,
   shorteners, `wa.me`/`t.me` hand-offs (warn, never block), `data:`/`intent:`/`javascript:`
   schemes, redirect-wrapper unwrapping, plus all page-level domain rules for the target.
2. `content.js` link scanner — 300-link cap, debounced MutationObserver, colored outline per
   level, Shadow-DOM glass tooltip on hover, Shadow-DOM glass confirm popup on click with
   per-site "Continue anyway" (session-scoped, stored in background).
3. `res.links` summary (scanned / risky / worst) merged into the stored result — additive.
4. False-positive fixes: `amazon.com` added to the allowlist (`updates.amazon.com` was
   keyword-flagged); lone "upi" no longer counts as a BHIM/NPCI brand claim (was +40 on any
   host containing the word; `bhim`/`npci` remain).
5. Shared regression suite: `test/cases.js` (51 checks) used by BOTH the browser page and the
   new `test/rules.node.js` Node runner — runners can no longer drift; the wrapper
   `scripts/rules_test.js` no longer hardcodes an absolute path.
6. `test/links-demo.html` — manual demo page for the link scanner; manifest runs content
   scripts in all frames (banner stays top-frame-only).

**v0.2.0** (post-review fixes)
1. `brandFromText()` — word-boundary matching on title/headings/logo-alt only (was: substring
   match on full body text → "policy"→LIC, "company"→PAN false positives).
2. India-specific rules restored/added: `gov_fake`, brands India Post / Delhivery / PM Kisan /
   Ayushman, page-text regexes for parcel-customs fees and "UPI PIN to receive money".
3. Shared hosting & shorteners no longer inherit the parent domain's allowlist trust.
4. RDAP age lookup now queries the registrable domain (`registrable()` exported from rules.js).
5. Complaint draft prints plain-English reasons instead of internal flag IDs.
6. Banner refreshes its color/wording when the final score (with domain age) arrives.

**v0.1.0** — first working version.
