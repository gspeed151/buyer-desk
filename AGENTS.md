# AGENTS.md: Buyer Desk rules for OpenCode

Read BUILD_SHEET.md before any work. It is the only spec. LOTRADAR_HANDOFF_original.md is background only; BUILD_SHEET.md wins on any conflict.

## How to work
- Build one phase at a time. Post a plan and file list first. Wait for Brian's OK before writing code.
- End each phase with every acceptance item marked PASS or FAIL with proof.
- Probe any external endpoint marked PROBE with a script in scripts/probes/ and save the raw output to data/probes/ before coding against it. Never guess a response shape.
- Ask when unsure. Say when you are guessing.

## Never
- Store customer data: no person names, phones, emails, addresses, license, payoff, or bank fields. Drop such upload columns and report them.
- Add dealer logins, CRM, DMS write, or any send, email, text, or booking action.
- Scrape Cars.com, Autotrader, CarGurus, KBB, Facebook Marketplace, Craigslist, or OfferUp.
- Crawl impolitely: always honor robots.txt, 3 seconds per domain minimum, no logins, no CAPTCHA solving, no block evasion.
- Invent Nissan specs, prices, incentives, repair costs, or pay terms. Facts need source_url, retrieved_at, verified.
- Use an em dash in UI copy, templates, or generated text.
- Use vAuto or Cox names or logos in the product UI.
- Put pay or career goals in anything customer-facing.

## Always
- Practice mode with fake data by default. Real vehicle records only when settings.store_ai_approved is true.
- Money in integer cents, percentages as decimals, timestamps UTC, display America/Los_Angeles.
- Every threshold, fee, weight, and URL is an editable setting.
- Pure, unit-tested math in packages/core. Every number stores its inputs and a plain-English reason.
- Keep it running on a Mac mini M1 with 16 GB RAM. Bind to 127.0.0.1.
- Plain language in the UI. Lead with the next step.
