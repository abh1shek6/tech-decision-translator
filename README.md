# Tech Product Advisor

An evidence-first prototype for people comparing technology products when specs, tradeoffs, and compatibility are hard to interpret. The product vision is a trusted advisor across tech categories. **The current MVP supports one first category: laptop, dock, and monitor setups.** It does not yet compare mice, phones, or other categories.

The advisor turns the buyer's stated needs into explicit criteria, asks before filling a decision-critical gap, checks a small curated catalog against source-linked product facts, and explains the tradeoffs. It does not silently choose a requirement or make the purchase decision.

## Current MVP workflow

1. Choose a laptop from the demo catalog and enter the setup requirements you know.
2. If a decision-critical detail is missing, the advisor asks one focused question. IBM watsonx.ai may phrase that neutral question in plainer language. Answer choices and requirement values stay controlled by the app; if the model is unavailable or its wording fails validation, the app uses the fixed question.
3. Once requirements are explicit, the deterministic compatibility engine checks every laptop, dock, and monitor combination. It reports `eligible`, `ineligible`, or `cannot_verify`, with each check visible.
4. Eligible choices are ordered by the buyer's stated priority: cost, display, or balanced. The explanation comes from catalog facts. AI cannot change compatibility or ordering.
5. The buyer can ask watsonx.ai to explain a result using the deterministic decision and retrieved official-source claims.

## Boundaries

- The catalog is a small manually curated demo dataset; it is not an employer's approved list or an exhaustive shopping catalog.
- All prices are synthetic. There is no live pricing, stock, seller comparison, or purchasing action.
- Product facts link to official manufacturer pages but are not crawled or refreshed at runtime.
- Evidence lookup is deterministic search over the catalog's source claims, not live web search or vector RAG.
- The current supported category is laptop + dock + monitor setups. Other tech categories require their own sourced product data and deterministic evaluation rules before they can be recommended.
- Dell's Premier Catalog API is organization-specific and requires account, procurement integration, vendor setup/subscription, and OAuth. It is not a general public product catalog API, and this MVP does not use it.
- The buyer remains responsible for verifying exact model/SKU, firmware, display path, charging needs, and current seller details before purchase.
- The demo uses no personal, employee, client, or confidential data.

## Run locally

Requires Node.js 20 or newer; there are no external runtime dependencies.

```bash
npm start
```

Open <http://localhost:4173>.

Run the checks:

```bash
npm test
npm run check
```

## IBM watsonx.ai setup

1. Copy `.env.example` to `.env`.
2. Add your IBM Cloud API key, project ID, and region URL to `.env`.
3. Restart the server.

The key is read by the server only and must never be pasted into browser code or committed. Without a configured key, clarification uses the fixed question and explanations report that watsonx is unavailable. Compatibility checks and ordering continue to work locally.

The model has two narrow runtime roles: rephrase a neutral clarification question, or explain a deterministic result using the server's `get_decision` and `search_source_claims` tools. It cannot provide a missing requirement, edit catalog facts, change eligibility, or choose the result order.

## IBM Bob

IBM Bob IDE was used as a core development component for the redesign, implementation, code review, catalog and safety corrections, test updates, and documentation. Bob is the required development tool for the lab; IBM watsonx.ai is the optional model service used by the running prototype.

The Bob report `2026-11-28-it-helpdesk-advisor.json` records an earlier, narrower framing. The current concept is Tech Product Advisor, with computer setups as its first supported category.

Recent Bob evidence is in `docs/bob-sessions/2026-11-29-guided-laptop-clarification.json` (catalog-backed laptop follow-up choices) and `docs/bob-sessions/2026-11-29-intake-merge-and-unverified-needs.json` (text intake, unverified needs, and the 120 Hz option). The current workspace also includes `docs/bob-screenshots/01-bob-watsonx-flow.png` as visual evidence of Bob in the project workspace.

## Project structure

```text
public/                 Browser interface
src/catalog.mjs         Curated demo catalog and official-source claims
src/requirements.mjs    Explicit intake and clarification metadata
src/compatibility.mjs   Deterministic compatibility checks and ordering
src/retrieval.mjs       Local search over curated source claims
src/watsonx.mjs         Server-side IBM watsonx.ai calls and safeguards
server.mjs              HTTP server and API routes
tests/                  Requirement, compatibility, and AI-output validation tests
docs/bob-sessions/      IBM Bob task-session reports
docs/bob-screenshots/   Screenshots showing substantive Bob use
.env.example            Non-secret configuration template
```

## Vendor API research

Dell Premier Catalog API documentation: <https://developer.dell.com/apis/42342cfa-92ad-48f2-818c-b9922ac24e8e/versions/2.0.0>. The documented integration targets an organization's Dell Premier catalog and requires vendor onboarding and authentication; it is not a general product lookup service for consumers. This MVP therefore uses manually curated, source-linked demo facts.
