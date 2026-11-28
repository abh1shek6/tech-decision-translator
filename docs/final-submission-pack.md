# Project statements — IT Helpdesk Peripheral Advisor

These drafts describe the current prototype. Do not submit claims about live vendor pricing, APIs, or company approval; those are not implemented.

## Problem and solution statement

IT helpdesk analysts may receive requests for a laptop, dock, and one or more monitors without all the details needed to check a proposed setup. Relevant facts such as host ports, display capacity, monitor resolution, and charging support are spread across product specifications. Guessing a missing requirement or relying on an unverified product claim can lead to a setup that does not work as expected.

The IT Helpdesk Peripheral Advisor is a prototype for checking requests against a small, fictional company-approved catalog. It collects the laptop and the employee's explicit needs, asks one focused follow-up question when a decision-critical detail is missing, then applies deterministic compatibility checks to each configuration. Analysts can see pass, fail, and unknown checks, open the linked manufacturer evidence, compare tradeoffs, and choose whether eligible results should be ordered by cost, display capability, or a balanced sort. IBM watsonx.ai may phrase a neutral follow-up question and explain a result from the deterministic decision and retrieved catalog claims. The model cannot fill in missing requirements, change compatibility, or alter ordering.

This MVP uses synthetic prices and a manually curated demo catalog. It does not show live seller prices or inventory, integrate a procurement account, or place orders. An analyst remains responsible for checking the exact device SKU and procurement policy before making a purchase decision.

## Technology statement

The prototype uses a Node.js HTTP server and a browser interface built with HTML, CSS, and JavaScript. Product specifications and source links are held in a small local catalog. A deterministic engine evaluates host connection, operating system, display limits, monitor capability, charging, and budget. Missing decision-critical inputs stop the recommendation route; the server returns one structured clarification with no results until all required inputs are explicit. Eligible configurations are ordered by the user's explicit sort preference and a deterministic sort rationale.

IBM watsonx.ai is called from the server. Its chat model can rephrase a neutral clarification question; fixed answer labels and machine values remain controlled by the application. It can also explain an individual deterministic result using `get_decision` and `search_source_claims`, which searches curated manufacturer claims stored in the catalog. This is small local evidence retrieval, not live web search or a vector RAG system. Model output never sets requirements, product facts, compatibility status, or ordering. If the model is not configured or returns unsuitable text, the app uses its deterministic follow-up question.

IBM Bob IDE was used as a core development component for the redesign, implementation, code review, tests, and documentation. The IBM Cloud API key is loaded from local `.env` by the server, excluded from Git, and never sent to the browser. The demo catalog is synthetic; manufacturer links support the product facts, while static prices and the fictional company approval list are not real procurement data.

## Three-minute demo outline

**0:00–0:20 — Introduce the helpdesk task**
“This prototype checks a requested laptop, dock, and monitor setup against a small approved catalog. It asks for missing requirements instead of quietly filling them in.”

**0:20–0:55 — Show the clarification gate**
Submit an incomplete request. Show that one question appears and that the results area remains empty. If the question is labeled as phrased by IBM watsonx.ai, say that the model rewrote the wording only; the buttons still provide the allowed answers. If the label says fixed question, use the fallback and do not claim the AI path was demonstrated.

**0:55–1:35 — Show an eligible setup**
Select a complete preset and run the check. Point out the user's selected ordering priority, the visible compatibility checks, and the sort explanation. Explain that the engine determines eligibility and ordering.

**1:35–2:10 — Show evidence and tradeoffs**
Open the source claims and manufacturer links. Identify the synthetic price label and the analyst's responsibility to verify an exact device SKU.

**2:10–2:35 — Show an incompatibility**
Run the MacBook Air dual-display scenario and point to the display-capacity failure. State that the app does not override the failure with a language-model answer.

**2:35–3:00 — Show the AI boundary and close**
If watsonx is configured, ask it to explain an eligible result and show the retrieved claims. Close by stating that this prototype has no live pricing, inventory, procurement connection, or purchase action.

## Verification checklist

- [ ] Confirm `.env` is ignored by Git without displaying its contents.
- [ ] In the browser, submit an incomplete request and confirm one question appears with no results.
- [ ] Run a complete eligible preset and inspect checks, ordering rationale, and source links.
- [ ] Run the MacBook Air dual-display preset and inspect its display-capacity failure.
- [ ] If IBM watsonx is configured, check the clarification label and explain action; distinguish model output from the deterministic fallback.
- [ ] Review all Bob reports and screenshots for private information before sharing the repository.
- [ ] Confirm the video and public repository links separately in the program submission form; this project work does not submit that form.

## Boundaries

- The company catalog is fictional and the prices are synthetic.
- Product facts link to manufacturer pages but the catalog is manually curated and not refreshed from vendor APIs.
- Dell Premier Catalog API access requires organization-specific onboarding and procurement integration; no live catalog API is used here.
- Compatibility and result ordering are deterministic. AI has only the narrow phrasing and explanation roles described above.
- No personal, employee, client, or confidential data is stored or used.
