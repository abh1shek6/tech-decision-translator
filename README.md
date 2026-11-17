# Evidence-First Tech Decision Translator

A small, transparent decision-support prototype for people choosing a compatible laptop, dock, and monitor setup.

The prototype does not claim live prices, stock, or universal compatibility. It works only with a deliberately small, reviewed demo catalog. It separates two responsibilities:

- **Assistant layer:** turns a user's plain-language goal into visible, editable requirements and explains the result.
- **Compatibility engine:** applies deterministic checks to known, source-backed specifications.

The user always sees the evidence, can change priorities, and makes the final purchase decision.

## Run locally

```bash
npm start
```

Open `http://localhost:4173`.

Run the checks with:

```bash
npm test
npm run check
```

## Demo boundary

Supported in this prototype:

- a selected laptop from the demo catalog;
- one or two identical external monitors;
- a dock/hub from the demo catalog;
- display count, resolution, refresh-rate, charging, and static-budget checks;
- source links and verification dates for decision-critical facts.

Not supported:

- live seller listings, stock, or checkout;
- arbitrary hardware not present in the catalog;
- personal accounts or stored personal data;
- hidden recommendation logic.

## Project structure

```text
public/                 Browser interface
src/catalog.mjs         Curated demo catalog and source claims
src/requirements.mjs    Requirement normalization and clarification logic
src/compatibility.mjs   Deterministic compatibility engine
tests/                  Rule and requirement tests
docs/bob-sessions/      Exported IBM Bob task-session reports
docs/bob-screenshots/   Screenshots showing meaningful Bob use
```

## IBM Bob evidence plan

Use IBM Bob for real development tasks, then export the corresponding task-session reports into `docs/bob-sessions/` and add screenshots to `docs/bob-screenshots/`.

Suggested Bob tasks:

1. Review and refine the product-data schema.
2. Implement or improve compatibility checks and unit tests.
3. Review edge cases and "cannot verify" handling.
4. Improve the interface and accessibility.
5. Review the README and final technical documentation.

Never include keys, account information, or personal data in a Bob report or screenshot.
