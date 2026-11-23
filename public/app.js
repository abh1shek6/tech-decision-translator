const form = document.querySelector('#decision-form');
const laptopSelect = document.querySelector('#laptopId');
const resultsSection = document.querySelector('#results');
const resultSummary = document.querySelector('#result-summary');
const resultList = document.querySelector('#result-list');
const interpretation = document.querySelector('#interpretation');
const clarifyingQuestions = document.querySelector('#clarifying-questions');
const formMessage = document.querySelector('#form-message');
const submitButton = form.querySelector('button[type="submit"]');

let catalog;

const scenarios = {
  dual4k: {
    description: 'I need a desk setup for coding with two 4K monitors, reliable charging, and a maximum accessory budget of $1,500.',
    laptopId: 'macbook-pro-m4-14',
    monitorCount: '2',
    minResolution: '4k',
    minRefreshHz: '60',
    maxAccessoryBudgetUsd: '1500',
    needsReliableCharging: true,
  },
  gaming: {
    description: 'I have one external screen and want QHD at 144 Hz for gaming and regular work. Keep the accessories below $700.',
    laptopId: 'macbook-pro-m4-14',
    monitorCount: '1',
    minResolution: 'qhd',
    minRefreshHz: '144',
    maxAccessoryBudgetUsd: '700',
    needsReliableCharging: true,
  },
  unsupported: {
    description: 'I want two external QHD monitors from my MacBook Air for study and coding, with a $700 accessory budget.',
    laptopId: 'macbook-air-m3-13',
    monitorCount: '2',
    minResolution: 'qhd',
    minRefreshHz: '60',
    maxAccessoryBudgetUsd: '700',
    needsReliableCharging: true,
  },
};

initialize().catch((error) => {
  console.error(error);
  formMessage.textContent = 'The demo catalog could not load. Restart the local server and try again.';
});

async function initialize() {
  const response = await fetch('/api/catalog');
  if (!response.ok) throw new Error('Catalog request failed.');
  catalog = await response.json();
  populateLaptopOptions();
  applyScenario('dual4k');
}

function populateLaptopOptions() {
  laptopSelect.innerHTML = '';
  const placeholder = new Option('Choose a supported laptop', '');
  placeholder.disabled = true;
  laptopSelect.add(placeholder);
  for (const laptop of catalog.laptops) {
    laptopSelect.add(new Option(`${laptop.brand} ${laptop.name}`, laptop.id));
  }
}

document.querySelectorAll('[data-scenario]').forEach((button) => {
  button.addEventListener('click', () => applyScenario(button.dataset.scenario));
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  await runRecommendation();
});

document.querySelector('#change-priorities').addEventListener('click', () => {
  form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  document.querySelector('#minResolution').focus();
});

function applyScenario(name) {
  const scenario = scenarios[name];
  if (!scenario) return;
  for (const [field, value] of Object.entries(scenario)) {
    const element = form.elements.namedItem(field);
    if (!element) continue;
    if (element.type === 'checkbox') {
      element.checked = value;
    } else {
      element.value = value;
    }
  }
  formMessage.textContent = `Loaded: ${document.querySelector(`[data-scenario="${name}"]`).textContent}.`;
}

async function runRecommendation() {
  const values = Object.fromEntries(new FormData(form));
  const payload = {
    ...values,
    needsReliableCharging: form.elements.needsReliableCharging.checked,
  };

  if (!payload.laptopId) {
    formMessage.textContent = 'Choose a laptop from the supported demo catalog before checking a setup.';
    laptopSelect.focus();
    return;
  }

  submitButton.disabled = true;
  formMessage.textContent = 'Checking the catalog against your stated requirements…';

  try {
    const response = await fetch('/api/recommend', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'The recommendation request failed.');
    renderResults(data);
    resultsSection.hidden = false;
    resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    formMessage.textContent = 'Compatibility check complete.';
  } catch (error) {
    console.error(error);
    formMessage.textContent = error.message || 'Something went wrong while checking the setup.';
  } finally {
    submitButton.disabled = false;
  }
}

function renderResults(data) {
  renderInterpretation(data);
  renderClarifyingQuestions(data.clarifyingQuestions);

  if (data.error) {
    resultSummary.textContent = data.error;
    resultList.innerHTML = '';
    return;
  }

  const eligible = data.results.filter((result) => result.status === 'eligible');
  const cannotVerify = data.results.filter((result) => result.status === 'cannot_verify');
  const ineligible = data.results.filter((result) => result.status === 'ineligible');

  resultSummary.innerHTML = '';
  const summary = document.createElement('p');
  summary.textContent = eligible.length
    ? `${eligible.length} setup${eligible.length === 1 ? '' : 's'} meets every selected hard constraint in this demo catalog. We also show a rejected option so you can inspect the reasoning.`
    : 'No setup meets every selected hard constraint in this demo catalog. Review the failed checks, then change a priority or choose a different supported laptop.';
  resultSummary.append(summary);

  const displayResults = [
    ...eligible.slice(0, 2),
    ...cannotVerify.slice(0, 1),
    ...ineligible.slice(0, eligible.length ? 1 : 3),
  ];

  resultList.innerHTML = '';
  for (const result of displayResults) {
    // Pass the authoritative requirements from /api/recommend so the explain
    // request can re-run the deterministic evaluator with the same inputs.
    resultList.append(createResultCard(result, data.requirements));
  }
}

function renderInterpretation(data) {
  interpretation.innerHTML = '';
  const laptop = catalog.laptops.find((item) => item.id === data.requirements.laptopId);
  const chips = [
    laptop ? laptop.name : 'Unknown laptop',
    `${data.requirements.monitorCount} external monitor${data.requirements.monitorCount === 1 ? '' : 's'}`,
    formatResolution(data.requirements.minResolution),
    `${data.requirements.minRefreshHz} Hz minimum`,
    `${formatCurrency(data.requirements.maxAccessoryBudgetUsd)} static accessory budget`,
    data.requirements.needsReliableCharging ? 'Preferred dock charging required' : 'Charging is optional',
  ];

  for (const text of chips) {
    const chip = document.createElement('span');
    chip.className = 'requirement-chip';
    chip.textContent = text;
    interpretation.append(chip);
  }

  const inferred = Object.keys(data.inferredFromDescription || {});
  if (inferred.length) {
    const note = document.createElement('span');
    note.className = 'requirement-chip';
    note.textContent = `Inferred from your description: ${inferred.join(', ')}`;
    interpretation.append(note);
  }
}

function renderClarifyingQuestions(questions = []) {
  clarifyingQuestions.innerHTML = '';
  for (const question of questions) {
    const message = document.createElement('p');
    message.textContent = `Before you buy: ${question}`;
    clarifyingQuestions.append(message);
  }
}

async function explainWithWatsonx(result, requirements, panelEl, buttonEl) {
  buttonEl.disabled = true;
  buttonEl.textContent = 'Asking IBM watsonx…';
  panelEl.hidden = false;
  panelEl.className = 'watsonx-panel';
  panelEl.textContent = 'Contacting IBM watsonx.ai…';

  try {
    const response = await fetch('/api/explain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ configurationId: result.id, requirements }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Explain request failed.');

    panelEl.textContent = '';
    panelEl.className = 'watsonx-panel';

    const explanationDiv = document.createElement('div');
    explanationDiv.className = 'watsonx-explanation';
    renderMarkdown(data.explanation, explanationDiv);
    panelEl.append(explanationDiv);

    // Render the evidence drawer only when the agent actually retrieved claims.
    const claims = Array.isArray(data.retrievedClaims) ? data.retrievedClaims : [];
    if (claims.length > 0) {
      panelEl.append(createEvidenceDrawer(claims));
    }
  } catch (error) {
    panelEl.textContent = error.message || 'IBM watsonx could not be reached.';
    panelEl.className = 'watsonx-panel error';
  } finally {
    buttonEl.disabled = false;
    buttonEl.innerHTML = '<span class="watsonx-badge">IBM watsonx</span> Re-explain';
  }
}

/**
 * Returns true only for valid https: URLs with a non-empty hostname.
 * Uses URL parsing rather than a string prefix check so malformed inputs
 * (e.g. "https://" with no host, or other schemes) are always rejected.
 */
function isSafeHttpsUrl(value) {
  if (typeof value !== 'string') return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

/**
 * Builds a collapsible <details> drawer that shows the exact source claims
 * the agent retrieved via search_source_claims during the agentic loop.
 */
function createEvidenceDrawer(claims) {
  const details = document.createElement('details');
  details.className = 'evidence-drawer';

  const summary = document.createElement('summary');
  summary.className = 'evidence-drawer-summary';
  summary.textContent = `Evidence retrieved by IBM watsonx (${claims.length} claim${claims.length === 1 ? '' : 's'})`;
  details.append(summary);

  const list = document.createElement('ul');
  list.className = 'evidence-drawer-list';

  for (const claim of claims) {
    const item = document.createElement('li');
    item.className = 'evidence-drawer-item';

    const fieldSpan = document.createElement('span');
    fieldSpan.className = 'evidence-drawer-field';
    fieldSpan.textContent = claim.field;

    const valueSpan = document.createElement('span');
    valueSpan.className = 'evidence-drawer-value';
    valueSpan.textContent = claim.value;

    const metaSpan = document.createElement('span');
    metaSpan.className = 'evidence-drawer-meta';

    // Only render a live link for valid https: URLs with a hostname.
    if (isSafeHttpsUrl(claim.sourceUrl)) {
      const link = document.createElement('a');
      link.href = claim.sourceUrl;
      link.target = '_blank';
      link.rel = 'noreferrer';
      link.textContent = 'Source';
      metaSpan.append(`Verified ${claim.verifiedAt} · `, link);
    } else {
      metaSpan.append(`Verified ${claim.verifiedAt}`);
    }

    const summaryText = document.createElement('span');
    summaryText.className = 'evidence-drawer-summary-text';
    summaryText.textContent = claim.summary;

    item.append(fieldSpan, valueSpan, metaSpan, summaryText);
    list.append(item);
  }

  details.append(list);
  return details;
}

function createResultCard(result, requirements) {
  const card = document.createElement('article');
  card.className = 'result-card';

  const header = document.createElement('div');
  header.className = 'result-card-header';
  const titleGroup = document.createElement('div');
  const eyebrow = document.createElement('p');
  eyebrow.className = 'eyebrow';
  eyebrow.textContent = `${formatCurrency(result.accessoryCostUsd)} · ${result.dock.priceSnapshotLabel}`;
  const title = document.createElement('h3');
  title.textContent = `${result.dock.name} + ${result.monitorCount} × ${result.monitor.name}`;
  const setupLine = document.createElement('p');
  setupLine.className = 'setup-line';
  setupLine.textContent = `With ${result.laptop.name}`;
  titleGroup.append(eyebrow, title, setupLine);
  header.append(titleGroup, createStatusPill(result.status));

  const body = document.createElement('div');
  body.className = 'result-body';

  const checks = document.createElement('ul');
  checks.className = 'check-list';
  for (const check of result.checks) {
    const item = document.createElement('li');
    const icon = document.createElement('span');
    icon.className = `check-icon check-${check.status}`;
    icon.textContent = check.status === 'pass' ? '✓' : check.status === 'fail' ? '×' : '?';
    const copy = document.createElement('div');
    const label = document.createElement('strong');
    label.textContent = check.label;
    const explanation = document.createElement('span');
    explanation.textContent = check.explanation;
    copy.append(label, explanation);
    item.append(icon, copy);
    checks.append(item);
  }

  const evidence = document.createElement('section');
  evidence.className = 'evidence-panel';
  const evidenceTitle = document.createElement('h4');
  evidenceTitle.textContent = 'Official-source evidence';
  const evidenceList = document.createElement('ul');
  evidenceList.className = 'evidence-list';
  for (const source of result.sourceClaims.slice(0, 6)) {
    const item = document.createElement('li');
    // Only render a live link for valid https: URLs with a hostname.
    if (isSafeHttpsUrl(source.sourceUrl)) {
      const link = document.createElement('a');
      link.href = source.sourceUrl;
      link.target = '_blank';
      link.rel = 'noreferrer';
      link.textContent = source.value;
      item.append(link);
    } else {
      const valueSpan = document.createElement('span');
      valueSpan.textContent = source.value;
      item.append(valueSpan);
    }
    const meta = document.createElement('span');
    meta.textContent = `Verified ${source.verifiedAt} · ${source.summary}`;
    item.append(meta);
    evidenceList.append(item);
  }
  evidence.append(evidenceTitle, evidenceList);

  const tradeoffs = document.createElement('section');
  tradeoffs.className = 'tradeoff-panel';
  const tradeoffTitle = document.createElement('h4');
  tradeoffTitle.textContent = 'Tradeoffs to consider';
  const tradeoffList = document.createElement('ul');
  tradeoffList.className = 'tradeoff-list';
  for (const tradeoff of result.tradeoffs) {
    const item = document.createElement('li');
    item.textContent = tradeoff;
    tradeoffList.append(item);
  }
  tradeoffs.append(tradeoffTitle, tradeoffList);

  const watsonxRow = document.createElement('section');
  watsonxRow.className = 'watsonx-row';

  const explainBtn = document.createElement('button');
  explainBtn.type = 'button';
  explainBtn.className = 'watsonx-explain-btn';
  explainBtn.innerHTML = '<span class="watsonx-badge">IBM watsonx</span> Explain this result';

  const explanationPanel = document.createElement('div');
  explanationPanel.className = 'watsonx-panel';
  explanationPanel.hidden = true;

  const disclaimer = document.createElement('p');
  disclaimer.className = 'watsonx-disclaimer';
  disclaimer.textContent =
    'AI explanation only — the compatibility decision above is determined by the deterministic engine and cannot be changed by this layer. ' +
    'Prices shown are synthetic demo snapshots, not live seller prices. You make the final purchase decision.';

  explainBtn.addEventListener('click', () =>
    explainWithWatsonx(result, requirements, explanationPanel, explainBtn),
  );

  watsonxRow.append(explainBtn, explanationPanel, disclaimer);
  body.append(checks, evidence, tradeoffs, watsonxRow);
  card.append(header, body);
  return card;
}

/**
 * Renders a small Markdown subset (paragraphs, unordered list items, **bold**)
 * into `container` using DOM APIs and text nodes only. Never assigns to innerHTML.
 * Plain text with no Markdown is preserved unchanged.
 *
 * Mixed blocks (prose lines and bullet lines interleaved) are handled by a
 * line-by-line state machine that flushes the current run whenever the line
 * type changes, preserving original order.
 */
function renderMarkdown(text, container) {
  container.textContent = '';

  // All lines across the whole text, blank lines act as run separators.
  const lines = text.split('\n');

  // Current accumulator for the active run.
  let runKind = null;   // 'para' | 'list'
  let runLines = [];

  function flushRun() {
    if (!runLines.length) return;
    if (runKind === 'list') {
      const ul = document.createElement('ul');
      ul.className = 'md-list';
      for (const l of runLines) {
        const li = document.createElement('li');
        appendInline(li, l);
        ul.append(li);
      }
      container.append(ul);
    } else {
      const p = document.createElement('p');
      p.className = 'md-para';
      appendInline(p, runLines.join(' '));
      container.append(p);
    }
    runLines = [];
    runKind = null;
  }

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line) {
      // Blank line — flush the current run and start fresh.
      flushRun();
      continue;
    }

    const isBullet = /^[-*]\s+/.test(line);

    if (isBullet) {
      if (runKind === 'para') flushRun();
      runKind = 'list';
      runLines.push(line.replace(/^[-*]\s+/, ''));
    } else {
      if (runKind === 'list') flushRun();
      runKind = 'para';
      runLines.push(line);
    }
  }

  flushRun();
}

/**
 * Appends inline content to `el`, splitting on **bold** markers.
 * Uses only text nodes and <strong> elements.
 */
function appendInline(el, text) {
  // Split on **…** pairs; odd-indexed segments are bold content.
  const parts = text.split(/\*\*(.+?)\*\*/);
  for (let i = 0; i < parts.length; i++) {
    if (!parts[i]) continue;
    if (i % 2 === 1) {
      const strong = document.createElement('strong');
      strong.appendChild(document.createTextNode(parts[i]));
      el.appendChild(strong);
    } else {
      el.appendChild(document.createTextNode(parts[i]));
    }
  }
}

function createStatusPill(status) {
  const pill = document.createElement('span');
  pill.className = `status-pill status-${status}`;
  pill.textContent = {
    eligible: 'Meets stated constraints',
    ineligible: 'Does not meet stated constraints',
    cannot_verify: 'Cannot verify',
  }[status] || status;
  return pill;
}

function formatCurrency(value) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value);
}

function formatResolution(value) {
  return { fhd: 'Full HD minimum', qhd: 'QHD minimum', '4k': '4K minimum' }[value] || value;
}
