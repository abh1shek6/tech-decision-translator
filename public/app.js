/**
 * Tech Product Advisor — browser application.
 *
 * Design rules mirrored from the server:
 *  - No requirement is assumed: every field must be explicitly set.
 *  - If the server returns needsClarification:true, the clarification panel
 *    is shown and NO results are rendered.
 *  - Preset scenarios provide COMPLETE explicit inputs — they never rely on defaults.
 *  - Eligible results are ordered by the user's explicit sortPriority.
 *    sortRationale (not a numeric score) is shown for each eligible result.
 *  - AI cannot change compatibility status or sort order.
 */

// ---------------------------------------------------------------------------
// DOM references
// ---------------------------------------------------------------------------

const form              = document.querySelector('#intake-form');
const laptopSelect      = document.querySelector('#laptopId');
const resultsSection    = document.querySelector('#results');
const resultSummary     = document.querySelector('#result-summary');
const resultList        = document.querySelector('#result-list');
const interpretation    = document.querySelector('#interpretation');
const formMessage       = document.querySelector('#form-message');
const submitButton      = document.querySelector('#submit-btn');
const intakeStatus      = document.querySelector('#intake-status');
const clarSection       = document.querySelector('#clarification-section');
const clarQuestion      = document.querySelector('#clarification-question');
const clarOptions       = document.querySelector('#clarification-options');

// ---------------------------------------------------------------------------
// Demo scenarios — COMPLETE explicit inputs; no defaults relied upon.
// Each scenario fully sets every decision-critical field so the advisor
// proceeds directly to results without asking clarifying questions.
// ---------------------------------------------------------------------------

const scenarios = {
  dual4k: {
    description: 'I need two 4K monitors at 60 Hz for video editing and data analysis. My accessory budget is $1,500, and the dock should charge the laptop.',
    laptopId: 'macbook-pro-m4-14',
    monitorCount: '2',
    minResolution: '4k',
    minRefreshHz: '60',
    maxAccessoryBudgetUsd: '1500',
    needsReliableCharging: true,
    sortPriority: 'balanced',
    scenarioLabel: 'Dual 4K workstation (MacBook Pro M4)',
  },
  'windows-office': {
    description: 'I use a Windows ThinkPad and need one QHD monitor for everyday work. My budget is $800. Standard 60 Hz is fine, and the dock should charge the laptop.',
    laptopId: 'lenovo-thinkpad-x1-carbon-gen12',
    monitorCount: '1',
    minResolution: 'qhd',
    minRefreshHz: '60',
    maxAccessoryBudgetUsd: '800',
    needsReliableCharging: true,
    sortPriority: 'cost',
    scenarioLabel: 'Windows office setup (ThinkPad X1 Carbon)',
  },
  highRefresh: {
    description: 'I need one QHD monitor at 144 Hz for fast-paced games. My accessory budget is $700, and the dock should charge the laptop.',
    laptopId: 'macbook-pro-m4-14',
    monitorCount: '1',
    minResolution: 'qhd',
    minRefreshHz: '144',
    maxAccessoryBudgetUsd: '700',
    needsReliableCharging: true,
    sortPriority: 'display',
    scenarioLabel: 'High-refresh display (MacBook Pro M4)',
  },
  unsupported: {
    description: 'I use a MacBook Air M3 and want two QHD monitors for study and coding. My budget is $700, and the dock should charge the laptop.',
    laptopId: 'macbook-air-m3-13',
    monitorCount: '2',
    minResolution: 'qhd',
    minRefreshHz: '60',
    maxAccessoryBudgetUsd: '700',
    needsReliableCharging: true,
    sortPriority: 'cost',
    scenarioLabel: 'MacBook Air M3 — dual-display (expected: not eligible)',
  },
};

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------

let catalog = null;

initialize().catch((error) => {
  console.error(error);
  formMessage.textContent = 'The demo catalog could not load. Restart the local server and try again.';
});

async function initialize() {
  const response = await fetch('/api/catalog');
  if (!response.ok) throw new Error('Catalog request failed.');
  catalog = await response.json();
  populateLaptopOptions();
  updateIntakeStatus();
}

function populateLaptopOptions() {
  laptopSelect.innerHTML = '';
  const placeholder = new Option('— choose laptop —', '');
  // Keep an explicit empty choice selected; disabling it makes the browser
  // silently select the first catalog laptop and skips the clarification.
  placeholder.selected = true;
  laptopSelect.add(placeholder);
  for (const laptop of catalog.laptops) {
    laptopSelect.add(new Option(`${laptop.brand} ${laptop.name}`, laptop.id));
  }
}

// ---------------------------------------------------------------------------
// Scenario loader
// ---------------------------------------------------------------------------

document.querySelectorAll('[data-scenario]').forEach((button) => {
  button.addEventListener('click', () => applyScenario(button.dataset.scenario));
});

function applyScenario(name) {
  const scenario = scenarios[name];
  if (!scenario) return;
  for (const [field, value] of Object.entries(scenario)) {
    if (field === 'scenarioLabel') continue;
    const element = form.elements.namedItem(field);
    if (!element) continue;
    if (element.type === 'checkbox') {
      element.checked = Boolean(value);
    } else {
      element.value = value;
    }
  }
  formMessage.textContent = `Loaded scenario: ${scenario.scenarioLabel || name}`;
  // Hide any previous results when a new scenario is loaded.
  resultsSection.hidden = true;
  clarSection.hidden = true;
  updateIntakeStatus();
}

// ---------------------------------------------------------------------------
// Form events
// ---------------------------------------------------------------------------

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  await runRecommendation();
});

document.querySelector('#change-priorities').addEventListener('click', () => {
  resultsSection.hidden = true;
  clarSection.hidden = true;
  form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  form.querySelector('#laptopId').focus();
});

// Update the intake status indicator whenever any form control changes.
form.addEventListener('change', updateIntakeStatus);
form.addEventListener('input', updateIntakeStatus);

// ---------------------------------------------------------------------------
// Intake status indicator
// ---------------------------------------------------------------------------

function updateIntakeStatus() {
  const values = readFormValues();
  const description = values.description.toLowerCase();
  const countInDescription =
    /\b(two|2|dual)\b.*\b(monitors?|displays?|screens?)\b|\bdual[- ]?(monitor|display|screen)/.test(description) ||
    /\b(one|1|single)\b.*\b(monitors?|displays?|screens?)\b/.test(description);
  const refreshInDescription = /\b(60|75|100|120|144|165|240)\s?(?:hz|hertz)\b/.test(description);
  const missing = [];

  if (!values.laptopId)                 missing.push('Laptop');
  if (!values.monitorCount && !countInDescription) missing.push('Monitor count');
  if (!values.minResolution)            missing.push('Resolution');
  if (!values.minRefreshHz && !refreshInDescription) missing.push('Refresh rate');
  if (!values.maxAccessoryBudgetUsd)    missing.push('Budget');
  if (values._chargingUnchecked)        missing.push('Charging preference');
  if (!values.sortPriority)             missing.push('Sort priority');

  intakeStatus.hidden = false;
  if (missing.length === 0) {
    intakeStatus.className = 'intake-status intake-complete';
    intakeStatus.textContent = '✓ All required fields are set — ready to check setups.';
  } else {
    intakeStatus.className = 'intake-status intake-incomplete';
    intakeStatus.textContent = `Fields not yet set: ${missing.join(', ')}. The advisor will ask for these.`;
  }
}

// ---------------------------------------------------------------------------
// Recommendation flow
// ---------------------------------------------------------------------------

async function runRecommendation() {
  const values = readFormValues();

  submitButton.disabled = true;
  formMessage.textContent = 'Checking the demo catalog…';

  try {
    const response = await fetch('/api/recommend', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'The request failed.');

    if (data.needsClarification) {
      renderClarification(data);
    } else {
      renderResults(data);
    }
  } catch (error) {
    console.error(error);
    formMessage.textContent = error.message || 'Something went wrong. Try again.';
  } finally {
    submitButton.disabled = false;
  }
}

/**
 * Reads all form values, including an explicit _chargingUnchecked flag
 * to distinguish "not set" from "checked=false".
 */
function readFormValues() {
  const values = Object.fromEntries(new FormData(form));
  const chargingEl = form.elements.namedItem('needsReliableCharging');

  // FormData omits unchecked checkboxes; we need to distinguish:
  //   - checkbox not yet interacted with (indeterminate/initial state) → absent
  //   - checkbox explicitly unchecked → needsReliableCharging: false
  //   - checkbox explicitly checked → needsReliableCharging: true
  if (chargingEl.checked) {
    values.needsReliableCharging = true;
  } else if (chargingEl.dataset.explicitlySet === 'true') {
    values.needsReliableCharging = false;
  } else {
    // Not yet explicitly set — omit so the server treats it as missing.
    delete values.needsReliableCharging;
    values._chargingUnchecked = true;
  }

  return values;
}

// Mark the charging checkbox as explicitly set once the user interacts with it.
form.elements.namedItem('needsReliableCharging').addEventListener('change', function () {
  this.dataset.explicitlySet = 'true';
  updateIntakeStatus();
});

// ---------------------------------------------------------------------------
// Clarification rendering
// ---------------------------------------------------------------------------

function renderClarification(data) {
  // Show clarification panel, hide results.
  clarSection.hidden = false;
  resultsSection.hidden = true;

  const q = data.nextQuestion;
  if (!q) {
    clarSection.hidden = true;
    return;
  }

  clarQuestion.textContent = q.question;

  // Make the extracted details visible while the advisor asks about something
  // still missing, so the user can confirm what it understood.
  const existingSummary = clarSection.querySelector('.clarification-understood');
  if (existingSummary) existingSummary.remove();
  const requirements = data.requirements || {};
  const capturedDetails = [];
  if (requirements.monitorCount !== undefined) {
    capturedDetails.push(`${requirements.monitorCount} external monitor${requirements.monitorCount === 1 ? '' : 's'}`);
  }
  if (requirements.minResolution) capturedDetails.push(formatResolution(requirements.minResolution));
  if (requirements.minRefreshHz !== undefined) capturedDetails.push(`${requirements.minRefreshHz} Hz minimum`);
  if (requirements.maxAccessoryBudgetUsd !== undefined) capturedDetails.push(`$${requirements.maxAccessoryBudgetUsd} maximum accessory budget`);
  if (requirements.needsReliableCharging !== undefined) {
    capturedDetails.push(requirements.needsReliableCharging ? 'dock charging required' : 'dock charging optional');
  }
  if (requirements.sortPriority) capturedDetails.push(`sort by ${requirements.sortPriority}`);
  if (capturedDetails.length > 0) {
    const summary = document.createElement('p');
    summary.className = 'clarification-understood';
    summary.textContent = `Already captured: ${capturedDetails.join(' · ')}.`;
    clarQuestion.before(summary);
  }

  // Show a small label indicating whether watsonx phrased the question.
  const clarNote = document.querySelector('.clarification-note');
  if (clarNote) {
    clarNote.textContent = q.phrasingSource === 'watsonx'
      ? 'Question phrased by IBM watsonx.ai. Answer it, then compare setups again — or fill in the form field directly.'
      : 'Answer the question above, then compare setups again — or fill in the form field directly.';
  }
  clarOptions.innerHTML = '';

  if (Array.isArray(q.options) && q.options.length > 0) {
    for (let i = 0; i < q.options.length; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'clarification-option-btn';
      btn.textContent = q.options[i];
      const value = q.values[i];
      btn.addEventListener('click', () => applyAnswer(q.field, value));
      clarOptions.append(btn);
    }
  } else {
    // Free-text answer field (e.g., budget)
    const wrapper = document.createElement('div');
    wrapper.className = 'clarification-freetext';
    const input = document.createElement('input');
    input.type = q.field === 'maxAccessoryBudgetUsd' ? 'number' : 'text';
    input.placeholder = q.field === 'maxAccessoryBudgetUsd' ? 'Enter amount in USD (e.g. 1000)' : 'Enter value';
    input.className = 'clarification-input';
    input.min = '100';
    input.max = '3000';
    const applyBtn = document.createElement('button');
    applyBtn.type = 'button';
    applyBtn.className = 'primary-button';
    applyBtn.textContent = 'Apply';
    applyBtn.addEventListener('click', () => {
      if (input.value.trim()) applyAnswer(q.field, input.value.trim());
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); if (input.value.trim()) applyAnswer(q.field, input.value.trim()); }
    });
    wrapper.append(input, applyBtn);
    clarOptions.append(wrapper);
    input.focus();
  }

  const remaining = data.remainingQuestions || 0;
  formMessage.textContent = remaining > 1
    ? `${remaining} more details needed before options can be shown.`
    : 'One more detail needed before options can be shown.';

  // Show a notice for any needs the user stated that this catalog cannot verify.
  const clarCard = clarSection.querySelector('.clarification-card');
  const existingNotice = clarSection.querySelector('.unverified-needs-notice');
  if (existingNotice) existingNotice.remove();
  const unverifiedNeeds = Array.isArray(data.unverifiedNeeds) ? data.unverifiedNeeds : [];
  if (unverifiedNeeds.length > 0 && clarCard) {
    const notice = document.createElement('p');
    notice.className = 'unverified-needs-notice';
    notice.innerHTML =
      `<strong>Noted but not verified by this catalog:</strong> ` +
      unverifiedNeeds.map((n) => `<em>${n}</em>`).join(', ') +
      `. This catalog has no sourced product facts for ` +
      (unverifiedNeeds.length === 1 ? 'this need' : 'these needs') +
      `. All results will be marked <strong>cannot verify</strong> for ` +
      (unverifiedNeeds.length === 1 ? 'it' : 'them') +
      `. Verify directly with the manufacturer or retailer before purchase.`;
    clarCard.append(notice);
  }

  clarSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/**
 * Apply a user answer to the matching form field, then re-run the recommendation.
 */
function applyAnswer(field, value) {
  const element = form.elements.namedItem(field);
  if (!element) return;

  if (element.type === 'checkbox') {
    element.checked = (value === 'true' || value === true);
    element.dataset.explicitlySet = 'true';
  } else {
    element.value = value;
  }
  updateIntakeStatus();
  runRecommendation();
}

// ---------------------------------------------------------------------------
// Results rendering
// ---------------------------------------------------------------------------

function renderResults(data) {
  clarSection.hidden = true;
  renderInterpretation(data);

  if (data.error) {
    resultSummary.textContent = data.error;
    resultList.innerHTML = '';
    resultsSection.hidden = false;
    resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    formMessage.textContent = data.error;
    return;
  }

  const eligible     = Array.isArray(data.eligible)     ? data.eligible     : [];
  const cannotVerify = Array.isArray(data.cannotVerify)  ? data.cannotVerify : [];
  const ineligible   = Array.isArray(data.ineligible)    ? data.ineligible   : [];

  const priorityLabels = { cost: 'lowest cost first', display: 'best display first', balanced: 'balanced (cost + display)' };
  const priorityLabel = priorityLabels[data.sortPriority] || data.sortPriority || 'stated priority';

  resultSummary.innerHTML = '';
  const summary = document.createElement('p');
  if (eligible.length > 0) {
    summary.innerHTML =
      `<strong>${eligible.length} setup${eligible.length === 1 ? '' : 's'}</strong> from the demo catalog ` +
      `meet${eligible.length === 1 ? 's' : ''} every stated hard constraint. ` +
      `Ordered by: <strong>${priorityLabel}</strong>. ` +
      `Ineligible options are also shown so you can inspect the specific failure reason.`;
  } else {
    summary.innerHTML =
      '<strong>No setup meets every stated hard constraint</strong> in the demo catalog. ' +
      'Review the failed checks below, then adjust a requirement or choose a different laptop.';
  }
  resultSummary.append(summary);

  // Display: up to 4 eligible (ranked), up to 1 cannot_verify, up to 3 ineligible.
  const displayResults = [
    ...eligible.slice(0, 4),
    ...cannotVerify.slice(0, 1),
    ...ineligible.slice(0, eligible.length ? 2 : 4),
  ];

  resultList.innerHTML = '';
  for (const result of displayResults) {
    resultList.append(createResultCard(result, data.requirements));
  }

  resultsSection.hidden = false;
  resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  formMessage.textContent = 'Compatibility check complete.';
}

function renderInterpretation(data) {
  interpretation.innerHTML = '';
  const req = data.requirements;
  if (!req) return;

  const laptop = catalog?.laptops.find((item) => item.id === req.laptopId);

  const chips = [];
  if (laptop) chips.push(laptop.name);
  if (req.monitorCount !== undefined) chips.push(`${req.monitorCount} external monitor${req.monitorCount === 1 ? '' : 's'}`);
  if (req.minResolution)              chips.push(formatResolution(req.minResolution));
  if (req.minRefreshHz !== undefined) chips.push(`${req.minRefreshHz} Hz minimum`);
  if (req.maxAccessoryBudgetUsd !== undefined) chips.push(`${formatCurrency(req.maxAccessoryBudgetUsd)} maximum budget (synthetic)`);
  if (req.needsReliableCharging !== undefined) {
    chips.push(req.needsReliableCharging ? 'Dock charging required' : 'Dock charging optional');
  }
  const spLabels = { cost: 'Sort: lowest cost', display: 'Sort: best display', balanced: 'Sort: balanced' };
  if (req.sortPriority && spLabels[req.sortPriority]) chips.push(spLabels[req.sortPriority]);

  for (const text of chips) {
    const chip = document.createElement('span');
    chip.className = 'requirement-chip';
    chip.textContent = text;
    interpretation.append(chip);
  }

  const inferred = Object.keys(data.inferredFromDescription || {});
  if (inferred.length) {
    const note = document.createElement('span');
    note.className = 'requirement-chip requirement-chip-inferred';
    note.textContent = `Detected from description: ${inferred.join(', ')}`;
    interpretation.append(note);
  }

  const unverifiedNeeds = Array.isArray(data.unverifiedNeeds) ? data.unverifiedNeeds : [];
  for (const need of unverifiedNeeds) {
    const chip = document.createElement('span');
    chip.className = 'requirement-chip requirement-chip-unverified';
    chip.title = 'This catalog has no sourced product facts for this need. All results are marked cannot verify for it.';
    chip.textContent = `⚠ Not verified by catalog: ${need}`;
    interpretation.append(chip);
  }
}

// ---------------------------------------------------------------------------
// Result card
// ---------------------------------------------------------------------------

function createResultCard(result, requirements) {
  const card = document.createElement('article');
  card.className = `result-card result-card-${result.status}`;

  // --- Header ---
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

  // --- Body ---
  const body = document.createElement('div');
  body.className = 'result-body';

  // Sort-rationale panel (eligible only)
  if (result.status === 'eligible' && result.sortRationale) {
    const sortPanel = document.createElement('section');
    sortPanel.className = 'score-panel';
    const sortTitle = document.createElement('h4');
    sortTitle.textContent = 'Ordering rationale';
    const sortText = document.createElement('p');
    sortText.className = 'score-note';
    sortText.textContent = result.sortRationale;
    const sortNote = document.createElement('p');
    sortNote.className = 'score-note';
    sortNote.textContent =
      'Order is determined by your stated priority only. AI does not influence the order.';
    sortPanel.append(sortTitle, sortText, sortNote);
    body.append(sortPanel);
  }

  // Compatibility checks
  const checks = document.createElement('ul');
  checks.className = 'check-list';
  for (const check of result.checks) {
    const item = document.createElement('li');
    const icon = document.createElement('span');
    icon.className = `check-icon check-${check.status}`;
    icon.setAttribute('aria-label', check.status);
    icon.textContent = check.status === 'pass' ? '✓' : check.status === 'fail' ? '✗' : '?';
    const copy = document.createElement('div');
    const label = document.createElement('strong');
    label.textContent = check.label;
    const explanation = document.createElement('span');
    explanation.textContent = ` — ${check.explanation}`;
    copy.append(label, explanation);
    item.append(icon, copy);
    checks.append(item);
  }

  // Tradeoffs
  const tradeoffs = document.createElement('section');
  tradeoffs.className = 'tradeoff-panel';
  const tradeoffTitle = document.createElement('h4');
  tradeoffTitle.textContent = 'Tradeoffs and notes';
  const tradeoffList = document.createElement('ul');
  tradeoffList.className = 'tradeoff-list';
  for (const tradeoff of result.tradeoffs) {
    const item = document.createElement('li');
    item.textContent = tradeoff;
    tradeoffList.append(item);
  }
  tradeoffs.append(tradeoffTitle, tradeoffList);

  // Official-source evidence
  const evidence = document.createElement('section');
  evidence.className = 'evidence-panel';
  const evidenceTitle = document.createElement('h4');
  evidenceTitle.textContent = 'Official-source evidence';
  const evidenceList = document.createElement('ul');
  evidenceList.className = 'evidence-list';
  for (const source of result.sourceClaims.slice(0, 6)) {
    const item = document.createElement('li');
    if (isSafeHttpsUrl(source.sourceUrl)) {
      const link = document.createElement('a');
      link.href = source.sourceUrl;
      link.target = '_blank';
      link.rel = 'noreferrer';
      link.textContent = source.value;
      item.append(link);
    } else {
      const span = document.createElement('span');
      span.textContent = source.value;
      item.append(span);
    }
    const meta = document.createElement('span');
    meta.textContent = ` — Verified ${source.verifiedAt} · ${source.summary}`;
    item.append(meta);
    evidenceList.append(item);
  }
  evidence.append(evidenceTitle, evidenceList);

  // IBM watsonx.ai explanation row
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
    'AI explanation only — compatibility status and result order are determined by the deterministic engine and ' +
    'cannot be changed by this layer. Prices shown are synthetic demo values, not real seller prices. ' +
    'You make the final purchase decision.';

  explainBtn.addEventListener('click', () =>
    explainWithWatsonx(result, requirements, explanationPanel, explainBtn),
  );

  watsonxRow.append(explainBtn, explanationPanel, disclaimer);

  body.append(checks, tradeoffs, evidence, watsonxRow);
  card.append(header, body);
  return card;
}

// ---------------------------------------------------------------------------
// IBM watsonx.ai explanation
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// Evidence drawer (watsonx retrieved claims)
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// Status pill
// ---------------------------------------------------------------------------

function createStatusPill(status) {
  const pill = document.createElement('span');
  pill.className = `status-pill status-${status}`;
  pill.textContent = {
    eligible:       'Meets all stated constraints',
    ineligible:     'Does not meet stated constraints',
    cannot_verify:  'Cannot verify — missing catalog data',
  }[status] || status;
  return pill;
}

// ---------------------------------------------------------------------------
// Markdown renderer (paragraphs, unordered lists, **bold**)
// Never uses innerHTML — DOM APIs and text nodes only.
// ---------------------------------------------------------------------------

function renderMarkdown(text, container) {
  container.textContent = '';
  const lines = text.split('\n');
  let runKind = null;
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
    if (!line) { flushRun(); continue; }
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

function appendInline(el, text) {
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

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function isSafeHttpsUrl(value) {
  if (typeof value !== 'string') return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

function formatCurrency(value) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value);
}

function formatResolution(value) {
  return { fhd: 'Full HD minimum', qhd: 'QHD minimum', '4k': '4K minimum' }[value] || value;
}
