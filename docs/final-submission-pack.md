# Final Submission Pack — Evidence-First Tech Decision Translator

## Written problem and solution statement

People assembling a laptop, dock, and monitor setup can struggle to tell whether the parts will work together. The key details are spread across manufacturer pages, and a mismatch in display capacity, connection type, resolution, refresh rate, or charging power can make an otherwise attractive setup unsuitable. The buyer has to translate their needs into specifications, compare those specifications across products, and decide which claims they can trust.

The **Evidence-First Tech Decision Translator** is a local prototype for people choosing a desk setup from a small supported catalog. A user describes the setup they need, selects or adjusts requirements, and gets a comparison of laptop, dock, and monitor combinations. A deterministic engine checks eight constraints and shows the reason for each pass, failure, or missing fact. Product specifications link to curated manufacturer source claims. Demo prices are synthetic static values, clearly labeled as such.

IBM watsonx.ai can explain a result in plain language. Its server-side tools read the deterministic decision and retrieve relevant source claims from that selected combination; the model cannot change the result or search the wider web. The prototype is deliberately limited to two laptops, three docks, and three monitors. It does not provide live prices or stock, cover arbitrary products, or make purchases. Its goal is to make a narrow compatibility decision easier to inspect and understand while leaving the final choice with the user.

## Written technology statement (IBM Bob)

The application uses a Node.js HTTP server and a vanilla HTML, CSS, and JavaScript interface. Its catalog contains two laptops, three docks, and three monitors, with structured specifications and curated manufacturer source claims. Static synthetic prices are used only to demonstrate a budget constraint.

The requirement parser uses deterministic text patterns to infer a limited set of needs, such as monitor count, minimum resolution, refresh rate, and budget. The user can review and adjust the form fields. A deterministic engine then evaluates eight checks: host protocol, operating system, laptop display capacity, dock display capacity, display quality, display connection, charging power, and budget. Checks report pass, fail, or unknown; the result is marked cannot-verify if any check is unknown, otherwise ineligible if a check fails, and eligible when all checks pass.

IBM watsonx.ai (Granite 4 H Small) is an optional explanation layer. The server requires the model to call `get_decision`, then `search_source_claims`, before producing an explanation. The latter uses a zero-dependency lexical retrieval function over the source claims already attached to the selected product combination. This is a small, bounded RAG-like step; it does not discover products, ingest external pages, or provide live information. The server validates tool names and configuration IDs. IBM credentials stay in the local server-side `.env` file and are not part of the repository.

IBM Bob IDE was used to review and develop the project, including the compatibility-safety review and implementation of the interface, retrieval, and watsonx tool flow. A Bob session report is included at `docs/bob-sessions/2026-11-17-compatibility-safety-review.json`. A Bob screenshot still needs to be added to `docs/bob-screenshots/` before submission.

## Three-minute demo outline

**0:00–0:20 — Frame the problem and boundary**  
“This prototype helps compare a laptop, dock, and monitor setup. It uses a small catalog and visible compatibility checks. It does not use live prices or make a purchase decision.”

**0:20–0:55 — Run a supported scenario**  
Select **Dual 4K workspace** and run **Check compatible setups**. Point to the requirements, the eligible CalDigit TS4 plus two Dell U2723QE option, and its individual checks. Note that the $1,397 figure is a synthetic demo price snapshot.

**0:55–1:25 — Show the source evidence**  
Open the official-source evidence section. Show the Apple and CalDigit links and their dated claims. Explain that the catalog stores reviewed source claims, while the price is synthetic.

**1:25–2:00 — Inspect a failure**  
Select **Unsupported dual display** and run the check. Show why the MacBook Air M3 scenario does not meet the two-display requirement in this MVP, including the SOHO dock’s one-display limit. Explain that an incompatibility is shown as a failed check rather than hidden in a single score.

**2:00–2:35 — Show IBM watsonx and retrieval**  
Click **Explain this result** on a result card. Show the plain-language explanation and expand **Evidence retrieved by IBM watsonx**. Describe the two server-side tools: one reads the deterministic decision; the other retrieves relevant source claims for that configuration. The model explains the outcome but does not set it.

**2:35–3:00 — Close with limits**  
“This is a bounded compatibility prototype, not a product-search engine. Its catalog and price snapshots are limited, and users should verify specifications and current prices with manufacturers and sellers. The next useful expansion would be a maintained, sourced catalog—not an unbounded web-search agent.”

## Submission readiness checklist

- [ ] Record the demo and upload it to a publicly accessible video destination; add the URL to the submission form.
- [ ] Choose the required code-sharing route. The current Git `origin` points to a local Desktop folder, not a public GitHub repository; add a public repository link or submit a shared folder as permitted.
- [ ] Add a screenshot showing substantive IBM Bob use to `docs/bob-screenshots/`; the folder currently contains only its README.
- [x] Include the IBM Bob session report in `docs/bob-sessions/` and review it for secrets or personal information before sharing.
- [ ] Confirm `.env` is excluded and no credentials are committed. Do not put the IBM API key in the repository or video.
- [ ] Before recording, start the app and manually confirm the Dual 4K and Unsupported dual display scenarios, the watsonx explanation, and its evidence drawer.
- [ ] Add the video and repository/shared-folder URLs to the final submission form.

## Demo and data limitations

- Product catalog: two laptops, three docks, three monitors.
- Compatibility and budget results are computed locally by deterministic code.
- Watsonx explanation requires local IBM credentials; if unavailable during recording, show the deterministic result and do not imply the AI call succeeded.
- Prices are synthetic snapshots; there are no seller listings, inventory checks, or checkout actions.
- `docs/bob-sessions/` and `docs/bob-screenshots/` should be reviewed for private data before the repository is made public.
