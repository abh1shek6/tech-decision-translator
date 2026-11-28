# IT Helpdesk Peripheral Advisor

A prototype for helpdesk analysts who need to check whether an employee's laptop, dock, and monitor request fits a small company-approved catalog. It combines manufacturer-linked evidence, explicit follow-up questions, and deterministic compatibility checks.

## The workflow

1. Enter the laptop and the setup requirements you know.
2. If a decision-critical detail is missing, the advisor asks one focused question. IBM watsonx.ai may phrase that neutral question in plainer language. The answer choices and requirement values remain controlled by the app; if the model is unavailable or its wording fails validation, the app uses the fixed question.
3. Once all requirements are explicit, the local compatibility engine checks every catalog configuration. It reports `eligible`, `ineligible`, or `cannot_verify`, with each check visible.
4. Eligible choices are ordered by the analyst's stated priority: cost, display, or a balanced sort. The sort explanation comes from catalog facts. AI cannot change compatibility or ordering.
5. The analyst can ask watsonx.ai to explain a result using the deterministic decision and retrieved official-source claims.

## What this prototype does not do

- It does not use real employee or company data. The approved catalog is fictional demo data.
- All prices are synthetic; there is no live pricing, stock, seller comparison, or purchasing action.
- Manufacturer facts are curated in the local catalog and link to official product pages. The app does not crawl the web or refresh product facts at runtime.
- Source retrieval is a small deterministic search over the catalog's source claims, not a vector database or a live vendor feed.
- Dell's Premier Catalog API is organization-specific. Dell's official documentation lists account, procurement-integration, Dell setup/subscription, and OAuth prerequisites. This prototype does not integrate that API.
- Results are a decision aid for an analyst. IT must verify exact laptop SKU, firmware, display path, charging needs, and procurement rules before ordering.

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

IBM Bob IDE was used for the project redesign, implementation, code review, catalog and safety corrections, test updates, and documentation. Bob is the required development tool for the lab; IBM watsonx.ai is the optional model service used by the running prototype.

## Project structure

```text
public/                 Browser interface
src/catalog.mjs         Synthetic company catalog and official-source claims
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

## Vendor API reference

Dell Premier Catalog API documentation: <https://developer.dell.com/apis/42342cfa-92ad-48f2-818c-b9922ac24e8e/versions/2.0.0>. The documented integration is intended for an organization's Dell Premier catalog and requires vendor-side onboarding and authentication; it is not a general public catalog lookup service.
