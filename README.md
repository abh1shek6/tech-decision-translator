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

## IBM watsonx.ai explanation layer (optional)

After a compatibility check, each result card shows an **Explain with IBM watsonx** button. When clicked, the server calls the IBM watsonx.ai chat API (model `ibm/granite-4-h-small`) using function/tool calling. The model retrieves the already-computed deterministic decision and official-source claims via server-side tools, then returns a plain-language explanation.

**The deterministic engine is the sole authority for eligible / ineligible / cannot_verify status and costs.** The watsonx layer only explains; it cannot change those outcomes.

### Setup

1. Copy `.env.example` to `.env`:

   ```bash
   cp .env.example .env
   ```

2. Open `.env` and paste your IBM Cloud API key after `WATSONX_API_KEY=`. Generate one at <https://cloud.ibm.com/iam/apikeys>.

3. The `WATSONX_PROJECT_ID` and `WATSONX_URL` values in `.env.example` are already set for this project.

4. Restart the server (`npm start`). Without a key the button returns a configuration-needed message; the compatibility result is unaffected.

**Security note:** `WATSONX_API_KEY` is loaded from `.env` on the server only. It is never sent to the browser, logged, or committed. `.env` is gitignored. Never commit `.env` or paste the key anywhere other than your local `.env` file.

### Boundaries of the AI layer

- Uses only the two server-side tools (`get_decision`, `get_source_claims`) to ground its answer in catalog facts.
- Maximum three tool-call rounds per request.
- Tool names are validated server-side; unknown tool names return an error, not a hallucinated result.
- If the IBM IAM token exchange or watsonx API call fails, the endpoint returns a clear error message — it never fabricates an AI answer.
- Missing API key returns a configuration-needed message immediately.
- The model is instructed not to invent product specifications, prices, or compatibility facts beyond what the tools return.

## Demo boundary

Supported in this prototype:

- a selected laptop from the demo catalog;
- one or two identical external monitors;
- a dock/hub from the demo catalog;
- display count, resolution, refresh-rate, charging, and static-budget checks;
- source links and verification dates for decision-critical facts;
- optional plain-language AI explanation via IBM watsonx.ai (requires local API key).

Not supported:

- live seller listings, stock, or checkout;
- arbitrary hardware not present in the catalog;
- personal accounts or stored personal data;
- hidden recommendation logic;
- AI-generated product facts, prices, or compatibility claims not present in the demo catalog.

## Project structure

```text
public/                 Browser interface
src/catalog.mjs         Curated demo catalog and source claims
src/requirements.mjs    Requirement normalization and clarification logic
src/compatibility.mjs   Deterministic compatibility engine
src/watsonx.mjs         IBM watsonx.ai agentic explanation layer (server-side only)
.env.example            Non-secret config template — copy to .env and add your key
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
6. Implement the IBM watsonx.ai agentic explanation layer.

Never include keys, account information, or personal data in a Bob report or screenshot.
