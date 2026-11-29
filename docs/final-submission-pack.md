# Project statements — Tech Product Advisor

These drafts describe the current prototype accurately. Its product vision is a tech product advisor; the working MVP supports the first category only: laptop, dock, and monitor setups.

## Problem and solution statement

People choosing technology can struggle to translate product specifications into a decision that fits their needs. Important details such as ports, supported displays, resolution, refresh rate, and charging power are spread across manufacturer pages and written for technical readers. Comparing those facts takes time, and overlooking a limit can lead to buying a setup that does not work as expected.

Tech Product Advisor is an evidence-first prototype that helps a buyer compare a laptop, dock, and monitor setup. It collects the buyer's explicit needs, asks a focused follow-up when a decision-critical detail is missing, and applies deterministic compatibility checks to a small curated catalog. The buyer can inspect pass, fail, and unknown checks, open linked manufacturer evidence, compare tradeoffs, and order eligible results by cost, display capability, or a balanced priority. IBM watsonx.ai may rephrase a neutral follow-up and explain a result using the deterministic decision and retrieved catalog claims. The model cannot fill in missing requirements, change compatibility, or alter ordering.

This is the first supported category, not a general catalog of every technology product. The MVP uses manually curated product facts and synthetic prices. It has no live seller prices, stock, purchasing action, or manufacturer catalog feed. Buyers remain responsible for checking the exact SKU and current seller details before purchasing.

## Value proposition

For people who need to choose a laptop, dock, and monitor setup but find technical specifications difficult to compare, Tech Product Advisor turns their stated needs into an evidence-linked comparison, asks about missing requirements, and shows exactly why each setup passes or fails.

## Technology statement

The prototype uses a Node.js server and a browser interface built with HTML, CSS, and JavaScript. Product specifications and source links are stored in a small local catalog. A deterministic engine checks host connection, operating system, display limits, monitor capability, charging, and budget. Missing decision-critical inputs stop recommendations; the app returns one structured follow-up with no results until all required inputs are explicit. Eligible configurations are ordered by the buyer's explicit preference and a deterministic rationale.

IBM watsonx.ai is called from the server for two narrow tasks: rephrase a neutral clarification question, and explain a computed result using the `get_decision` and `search_source_claims` tools. The latter searches curated manufacturer claims stored in the catalog. This is local deterministic retrieval, not live web search or vector RAG. The model cannot set requirements, product facts, compatibility, or ordering. Unsuitable wording or an unavailable model falls back to the fixed question; compatibility still works without AI.

Text intake preserves explicit values found in the buyer's description when corresponding form controls are left blank; a non-empty control selection takes precedence. Needs outside the catalog's sourced facts, such as ultrawide aspect ratio or audio-output switching, are shown as unverified and force a `cannot_verify` result rather than being treated as satisfied. IBM Bob IDE was used as a core development component for implementation, code review, test updates, and documentation. The product is framed as a general Tech Product Advisor; laptop, dock, and monitor setups are its first supported category. The IBM Cloud API key is loaded from local `.env` by the server, excluded from Git, and never sent to the browser. The catalog is manually curated demo data and is not refreshed from a vendor API.

## Three-minute demo outline

**0:00–0:20 — Introduce the product and MVP**
“Tech Product Advisor is designed to help people make sense of technology choices. This working MVP starts with laptop, dock, and monitor setups, where compatibility details are easy to miss.”

**0:20–0:55 — Show the clarification gate**
Submit an incomplete request. Show that one question appears and the results area remains empty. Explain that watsonx may rephrase the question, while the buyer chooses an answer; if the app shows the fixed-question label, describe that fallback instead.

**0:55–1:35 — Show an eligible setup**
Select a complete preset and run the check. Point out the selected ordering priority, visible compatibility checks, and plain-language rationale. Explain that the deterministic engine determines eligibility and ordering.

**1:35–2:10 — Show evidence and tradeoffs**
Open the source claims and manufacturer links. Identify the synthetic-price label and remind viewers to verify the exact SKU and current seller details before buying.

**2:10–2:35 — Show an incompatible setup**
Run the MacBook Air dual-display scenario and point to the display-capacity failure. The AI explanation cannot override that result.

**2:35–3:00 — Explain the AI boundary and next step**
If watsonx is configured, ask it to explain an eligible result and show retrieved claims. Close by saying the next product categories need their own sourced data and checks; this MVP has no live catalog, pricing, inventory, or purchase action.

## Verification checklist

- [ ] Confirm `.env` is ignored by Git without displaying its contents.
- [ ] Try “I need one ultrawide monitor at 120 Hz, with audio switching between speakers and headphones.” Confirm the app captures the monitor count and refresh rate, asks only for genuinely missing supported details, and clearly marks ultrawide/audio as unverified.
- [ ] Submit an incomplete request and confirm one question appears with no results.
- [ ] Run a complete eligible preset and inspect checks, ordering rationale, and source links.
- [ ] Run the MacBook Air dual-display preset and inspect its display-capacity failure.
- [ ] If IBM watsonx is configured, distinguish model phrasing/explanation from the deterministic fallback.
- [ ] Review Bob reports and screenshots for private information before sharing the repository.
- [ ] Submit the demo video and repository link separately in the program portal; this project work does not submit the form.

## Final portal handoff

- **3-minute demo video URL:** Paste the publicly accessible link to the uploaded video into the portal.
- **Written problem and solution statement:** Use the section above (213 words).
- **Written technology statement (including IBM Bob):** Use the section above (updated for current behavior; under 500 words).
- **Code repository:** Public GitHub repository: <https://github.com/abh1shek6/tech-decision-translator>. The repository is reachable; confirm the latest `main` revision is published before submitting the link.

## Boundaries

- The current MVP supports laptop + dock + monitor setups only. Other product categories are a future expansion after sourcing their facts and building category-specific decision rules.
- Catalog facts are manually curated from linked manufacturer pages and are not refreshed automatically.
- Prices are synthetic. There is no current seller price, inventory, catalog API, procurement integration, or purchase action.
- Compatibility and result ordering are deterministic. AI only performs the phrasing and explanation roles described above.
- No personal, employee, client, or confidential data is stored or used.
