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
    resultList.append(createResultCard(result));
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

function createResultCard(result) {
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
    const link = document.createElement('a');
    link.href = source.sourceUrl;
    link.target = '_blank';
    link.rel = 'noreferrer';
    link.textContent = source.value;
    const meta = document.createElement('span');
    meta.textContent = `Verified ${source.verifiedAt} · ${source.summary}`;
    item.append(link, meta);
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

  body.append(checks, evidence, tradeoffs);
  card.append(header, body);
  return card;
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
