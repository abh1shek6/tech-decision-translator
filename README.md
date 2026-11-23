# Evidence-First Tech Decision Translator

A small, transparent decision-support prototype for people choosing a compatible laptop, dock, and monitor setup.

The prototype does not claim live prices, stock, or universal compatibility. It works only with a deliberately small, reviewed demo catalog. It separates two responsibilities:

- **Requirement parser:** uses deterministic text patterns to infer a limited set of visible, editable requirements from the user's plain-language goal.
- **IBM watsonx.ai layer:** can explain an already-computed result and retrieve relevant source claims from the selected setup.
- **Compatibility engine:** applies deterministic checks to known, source-backed specifications.

The interface shows curated source claims alongside product facts. The AI explanation has a separate drawer showing claims it retrieved. Users can change priorities and make the final purchase decision.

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

3. Set `WATSONX_PROJECT_ID` to your watsonx.ai project ID and confirm `WATSONX_URL` matches your project region.

4. Restart the server (`npm start`). Without a key the button returns a configuration-needed message; the compatibility result is unaffected.

**Security note:** `WATSONX_API_KEY` is loaded from `.env` on the server only. It is never sent to the browser, logged, or committed. `.env` is gitignored. Never commit `.env` or paste the key anywhere other than your local `.env` file.

### Boundaries of the AI layer


- Uses only the two server-side tools (`get_decision`, `search_source_claims`) to ground its answer in catalog facts.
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
src/retrieval.mjs       Deterministic claim retrieval (limited RAG over sourceClaims)
src/watsonx.mjs         IBM watsonx.ai agentic explanation layer (server-side only)
.env.example            Non-secret config template — copy to .env and add your key
tests/                  Rule and requirement tests
docs/bob-sessions/      Exported IBM Bob task-session reports
docs/bob-screenshots/   Screenshots showing meaningful Bob use
```

## IBM Bob use and evidence

IBM Bob IDE was used to review and develop the prototype, including the compatibility-safety review, interface changes, source-claim retrieval, and watsonx tool flow. Bob is the development environment; watsonx.ai is the optional runtime explanation service.

The exported compatibility-safety task report is in `docs/bob-sessions/`. Add a screenshot showing substantive Bob development work to `docs/bob-screenshots/` before submission. Review all reports and screenshots for credentials, account identifiers, and unrelated personal information before sharing the repository.
