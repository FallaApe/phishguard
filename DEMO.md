# PhishGuard — live demo script (works today, ~6 minutes)

Goal: show the working model end-to-end without touching a single line of code.

## 0. Pre-flight (do this BEFORE the audience arrives)

1. **Unzip the latest `phishguard` zip (or `git pull`) into a FRESH folder.** Delete every older copy
   (v0.4.1 and below have the old black theme — if the popup is dark, that's why).
2. Open `chrome://extensions` → turn on **Developer mode** (top right) →
   **Load unpacked** → select the fresh folder.
   - Already loaded an older copy? Click the circular **reload arrow** on the
     PhishGuard card, then close and reopen the popup.
   - **Proof you're on the new build:** the popup footer shows a version pill matching `manifest.json`
     and the popup is LIGHT frosted glass, not black.
3. In the project folder run a local server (keep the terminal open):
   - Windows: `py -m http.server 8000`   (or `python -m http.server 8000`)
   - Mac/Linux: `python3 -m http.server 8000`
4. Pin the extension: puzzle-piece icon → pin **PhishGuard**.
5. Open these tabs and keep them ready:
   - `http://localhost:8000/test/ui-preview.html`
   - `http://localhost:8000/test/phish.html`
   - `http://localhost:8000/test/fake-amazon.html`
   - `http://localhost:8000/test/fake-linkedin.html`

> Why localhost? Chrome never injects content scripts into `file://` pages.
> If the banner doesn't appear, you opened the file straight from disk.

## 1. The 10-second wow — `test/ui-preview.html`

Works even WITHOUT the extension loaded (great as a fallback).

1. Point at the **white glass banner** at the top with the red bottom edge
   (red = danger verdict). It's Hindi + English in one line.
2. Hover the **"Government login portal"** link → glass tooltip appears:
   `gov.in.net — Fake government-scheme site` + the Hindi line.
3. Click **"SBI KYC update — login here"** → glass confirm dialog with the page
   blurred behind it. Click **"Go back"** (the strong dark button).
4. Point out the graduation: **"Offer details"** (bit.ly, caution) only gets an
   orange outline — caution links warn, danger links confirm. Nothing is
   blocked at this stage by design.

## 2. The fake SBI page — `test/phish.html`

1. Refresh the page → banner appears, toolbar badge turns red `!!`.
2. Click the extension icon → popup shows **score 85+, "Danger — fake site!"**,
   and the reason list: pretends to be SBI (+40), cheap domain ending .xyz (+25),
   scam words kyc/update (+20).
3. Click **हिंदी** in the popup → the entire UI flips to Hindi (toggle back after).
4. Click **"Copy complaint"** → paste into Notepad: a complete
   cybercrime.gov.in complaint draft with URL, score, IST timestamp, plain-English
   reasons and name/loss placeholders. This is the money shot — say
   "victims freeze here; we hand them a ready-to-file report."

## 2b. The famous-brand round — `test/fake-amazon.html` and `test/fake-linkedin.html`

This is the "it fails for Amazon and LinkedIn" killer demo — these pages have NO brand
and NO scam words in the URL (localhost), the brand lives only in the title, the logo
image and the text:

1. Open `test/fake-amazon.html` → refresh once → warning banner + the password box
   gets a red outline. Popup: **score ≥ 50, "Likely fake"** with
   "Pretends to be Amazon — not the real website (name/logo on page)".
2. Open `test/fake-linkedin.html` → same story from the "account will be blocked"
   pressure text and the brand title.
3. Say: "the URL gives nothing away — we read the PAGE like a victim does: the title,
   the logo picture, and the scam sentences."
4. Optional trust contrast: open real `https://www.amazon.in` and real
   `https://www.linkedin.com` → popup says **"Trusted — official site"** (green, 0/100),
   the links chip counts hundreds of scanned links with zero flagged. Real sites are
   SUPPOSED to look clean — that's the point.

## 3. No false positives (credibility round) — needs internet

1. Open `https://pmkisan.nic.in` → popup: **score 0, "Looks safe"** — the real
   government scheme is never flagged (official-zone rule).
2. Open any long Wikipedia article → popup: **0 risky links** out of hundreds
   scanned. The scanner judges addresses, and normal links stay quiet.
3. (Optional) Open `https://sbi.bank.in` → 0 / safe.

## 4. Troubleshooting in the room

| Symptom | Cause and fix |
|---|---|
| Extension ignores the test pages | You opened them from disk. Run the server and use `http://localhost:8000/test/...` — or open `test/selftest.html` through the server; its four lights point at the exact problem |
| Popup is BLACK | Old build loaded — reload the extension from `chrome://extensions`, reopen popup. Footer version must match `manifest.json` |
| No banner on phish.html | Page opened via `file://` — serve over localhost |
| Popup shows "Demo data" chip | You opened popup.html as a file, not via the extension icon — normal, it's the designer preview |
| Tooltip/confirm missing | Content scripts need the localhost server, and links need score ≥ 25 / ≥ 50 |
| RDAP "domain age" missing | Offline or lookup slow — everything else still works |

## 5. If someone asks — honest limits (say these proactively, it builds trust)

- A brand name that appears **only in the URL path** (`fakebank.in/sbi/login`)
  isn't caught by URL rules — the page signals (OTP field, urgency text) catch it
  instead.
- Link scanning judges **addresses, not page content** — a clean-looking
  brand-new domain slips through until it asks for credentials.
- Blocking (full-page interstitial at score ≥ 70) is the **next milestone**, not
  in this build.
- "Works in Gmail/WhatsApp Web" is **unverified** — say it's on the test plan,
  don't claim it.

## 6. 30-second version (if you only get one tab)

`http://localhost:8000/test/ui-preview.html` → hover a risky link → click the
SBI one → "Go back" → open the popup on phish.html → Copy complaint → paste.
That single loop shows detection, explanation, interception and reporting.
