/**
 * Requirements — intake, validation, and clarification.
 *
 * DESIGN PRINCIPLE: only explicit user choices or confirmed text inputs may
 * set a requirement. When a decision-critical value is absent or ambiguous,
 * this module returns a clarification state rather than silently applying a
 * default.  No requirement is inferred unless it is unambiguously explicit in
 * the user's text; partial matches are ignored.
 *
 * Ranking priority (sortPriority):
 *   The user must explicitly state which dimension matters most.  Eligible
 *   results are ordered by cost, display performance, or a balanced sort —
 *   never by an arbitrary hidden composite score.  The sort key and its
 *   rationale are shown next to each eligible result.
 *
 * The AI layer (watsonx.mjs) may phrase a clarifying question but cannot fill
 * values.  The deterministic fallback below is used when watsonx is unavailable.
 */

// ---------------------------------------------------------------------------
// Resolution tiers
// ---------------------------------------------------------------------------

const RESOLUTION_RANK = {
  fhd: 1,
  qhd: 2,
  '4k': 3,
};

export const resolutionLabels = {
  fhd: 'Full HD (1080p)',
  qhd: 'QHD (1440p)',
  '4k': '4K (2160p)',
};

// ---------------------------------------------------------------------------
// Clarification questions — deterministic fallbacks used when watsonx is
// unavailable, plus the structured metadata for the interactive flow.
// ---------------------------------------------------------------------------

/**
 * Each entry describes a single missing/ambiguous decision-critical field.
 * The UI asks exactly one at a time.
 *
 * @property {string}   field       - The requirements key this resolves.
 * @property {string}   question    - Plain-language question (shown as-is when watsonx unavailable).
 * @property {string[]} options     - Suggested answer labels (optional; omit for free text).
 * @property {string[]} values      - Corresponding machine values for each option.
 */
export const CLARIFICATION_QUESTIONS = [
  {
    field: 'laptopId',
    question: 'Which laptop model should this setup work with?',
    // options and values are intentionally empty here; the server fills them
    // at request time from the current catalog using buildLaptopClarificationOptions.
    options: [],
    values: [],
  },
  {
    field: 'monitorCount',
    question: 'How many external monitors does this setup need?',
    options: ['One monitor', 'Two monitors'],
    values: ['1', '2'],
  },
  {
    field: 'minResolution',
    question: 'What minimum resolution must each external monitor support?',
    options: ['Full HD (1080p)', 'QHD (1440p)', '4K (2160p)'],
    values: ['fhd', 'qhd', '4k'],
  },
  {
    field: 'minRefreshHz',
    question: 'What minimum refresh rate must the monitors support?',
    options: ['60 Hz (standard office)', '100 Hz', '120 Hz', '144 Hz', '165 Hz'],
    values: ['60', '100', '120', '144', '165'],
  },
  {
    field: 'maxAccessoryBudgetUsd',
    question: 'What is your maximum budget for the dock and monitors, in US dollars?',
    options: [],
    values: [],
  },
  {
    field: 'needsReliableCharging',
    question: 'Should the dock charge the laptop through the same connection?',
    options: ['Yes — dock must charge the laptop', 'No — will use laptop charger separately'],
    values: ['true', 'false'],
  },
  {
    field: 'sortPriority',
    question: 'Which comparison criterion should appear first in the eligible results?',
    options: ['Lowest cost first', 'Best display first', 'Balanced (cost + display)'],
    values: ['cost', 'display', 'balanced'],
  },
];

/** Valid sort-priority values. */
export const SORT_PRIORITIES = ['cost', 'display', 'balanced'];

// ---------------------------------------------------------------------------
// Core: normalizeRequirements
//
// IMPORTANT: this function does NOT apply defaults for missing values.
// It clamps provided values within safe technical bounds and passes through
// 'undefined' (via the absence of the key) for fields the caller did not set.
// The clarification logic below is what handles absent fields.
// ---------------------------------------------------------------------------

/**
 * Filters a raw browser form body, removing fields whose value is an empty
 * string.  This prevents unanswered <select> controls (value="") from
 * overwriting text-inferred values during the server merge step.
 *
 * Rules:
 *  - Empty string → omit (unanswered select or text input).
 *  - Boolean false and numeric 0 → keep (explicit user choices).
 *  - All other values → keep.
 *
 * @param {object} body  Raw parsed JSON body from the browser.
 * @returns {object}     New object with blank-string fields removed.
 */
export function filterBlankFormValues(body) {
  const out = {};
  for (const [key, value] of Object.entries(body)) {
    if (value !== '') out[key] = value;
  }
  return out;
}

/**
 * Combines explicit form values with deterministic description inference.
 * Non-empty form choices win; unanswered controls cannot erase inferred data.
 * The unverified needs are derived only from the description and are not
 * accepted from arbitrary client fields.
 *
 * @param {object} body  Parsed browser request body.
 * @returns {{inferred: object, unverifiedNeeds: string[], requirements: object}}
 */
export function mergeRequirementInputs(body = {}) {
  const { inferred, unverifiedNeeds } = inferRequirementsFromText(body.description || '', {});
  const filteredBody = filterBlankFormValues(body);
  const requirements = normalizeRequirements({
    ...inferred,
    ...filteredBody,
    unverifiedNeeds,
  });

  return { inferred, unverifiedNeeds, requirements };
}

/**
 * Returns a normalised requirements object.  Fields that were not explicitly
 * set by the caller are absent from the result (not defaulted).
 *
 * @param {object} input  Raw field values from the form or a preset scenario.
 * @returns {object}
 */
export function normalizeRequirements(input = {}) {
  const out = {};

  if (typeof input.laptopId === 'string' && input.laptopId !== '') {
    out.laptopId = input.laptopId;
  }

  if (input.monitorCount !== undefined && input.monitorCount !== '') {
    const n = clampInt(input.monitorCount, 1, 2);
    if (n !== null) out.monitorCount = n;
  }

  if (input.minResolution !== undefined && RESOLUTION_RANK[input.minResolution]) {
    out.minResolution = input.minResolution;
  }

  if (input.minRefreshHz !== undefined && input.minRefreshHz !== '') {
    const n = clampInt(input.minRefreshHz, 60, 240);
    if (n !== null) out.minRefreshHz = n;
  }

  if (input.maxAccessoryBudgetUsd !== undefined && input.maxAccessoryBudgetUsd !== '') {
    const n = clampInt(input.maxAccessoryBudgetUsd, 100, 3000);
    if (n !== null) out.maxAccessoryBudgetUsd = n;
  }

  if (input.needsReliableCharging !== undefined) {
    out.needsReliableCharging = input.needsReliableCharging !== false && input.needsReliableCharging !== 'false';
  }

  if (typeof input.sortPriority === 'string' && SORT_PRIORITIES.includes(input.sortPriority)) {
    out.sortPriority = input.sortPriority;
  }

  out.description = cleanText(input.description);

  // Pass through unverifiedNeeds array when present (set by inferRequirementsFromText).
  if (Array.isArray(input.unverifiedNeeds) && input.unverifiedNeeds.length > 0) {
    out.unverifiedNeeds = input.unverifiedNeeds;
  }

  return out;
}

// ---------------------------------------------------------------------------
// Core: inferRequirementsFromText
//
// Only assigns a field when the text contains an UNAMBIGUOUS, specific mention.
// Ambiguous text does not set a value; that field will then trigger a question.
// ---------------------------------------------------------------------------

/**
 * Returns { inferred, requirements } where inferred lists fields parsed from
 * unambiguous keywords in `description`.  Never applies a default for a field
 * that was not explicitly mentioned.
 */
export function inferRequirementsFromText(description, existing = {}) {
  const text = cleanText(description).toLowerCase();
  const inferred = {};

  // Monitor count — requires an unambiguous number + display noun together
  if (/\b(two|2|dual)\b.*\b(monitors?|displays?|screens?)\b|\bdual[- ]?(monitor|display|screen)/.test(text)) {
    inferred.monitorCount = 2;
  } else if (/\b(one|1|single)\b.*\b(monitors?|displays?|screens?)\b/.test(text)) {
    inferred.monitorCount = 1;
  }

  // Resolution — requires explicit pixel-resolution keyword.
  // "ultrawide" is an aspect-ratio preference, not a pixel-resolution tier;
  // it must NOT be mapped to 4K or any other resolution value.
  if (/\b4k\b|\b2160p\b|\bultra[- ]?hd\b/.test(text)) {
    inferred.minResolution = '4k';
  } else if (/\b1440p\b|\bqhd\b|\b2k\b/.test(text)) {
    inferred.minResolution = 'qhd';
  } else if (/\b1080p\b|\bfhd\b|\bfull[- ]?hd\b/.test(text)) {
    inferred.minResolution = 'fhd';
  }

  // Refresh rate — only if an explicit Hz value appears
  const refreshMatch = text.match(/\b(60|75|100|120|144|165|240)\s?(?:hz|hertz)\b/);
  if (refreshMatch) {
    inferred.minRefreshHz = Number(refreshMatch[1]);
  }

  // Budget — only if an explicit dollar amount appears
  const moneyMatch = text.match(/(?:\$|usd\s?)(\d{2,4})\b/);
  if (moneyMatch) {
    inferred.maxAccessoryBudgetUsd = Number(moneyMatch[1]);
  }

  // Unverified needs — user preferences the catalog has no product facts for.
  // These are captured and surfaced as "not verified by this catalog" notices;
  // they cause cannot_verify checks on all results so the buyer is not misled.
  const unverifiedNeeds = [];
  if (/\bultrawide\b|\bultra[- ]wide\b/.test(text)) {
    unverifiedNeeds.push('ultrawide aspect ratio');
  }
  if (/\baudio\b.*\bswitch(ing)?\b|\bswitch(ing)?\b.*\baudio\b|\bheadphone\b|\bspeaker\b.*\bswitch|\bswitch.*\bspeaker/.test(text)) {
    unverifiedNeeds.push('audio output switching');
  }

  const requirements = normalizeRequirements({
    ...existing,
    ...inferred,
    description,
    ...(unverifiedNeeds.length > 0 ? { unverifiedNeeds } : {}),
  });

  return { inferred, unverifiedNeeds, requirements };
}

// ---------------------------------------------------------------------------
// Core: getMissingFields
//
// Returns, in priority order, the clarification questions whose field is not
// yet set in `requirements`.  The first entry is the question to ask next.
// ---------------------------------------------------------------------------

/**
 * @param {object} requirements  Normalised (possibly partial) requirements.
 * @returns {Array<{field, question, options, values}>}  Ordered list of missing fields.
 */
export function getMissingFields(requirements) {
  return CLARIFICATION_QUESTIONS.filter(({ field }) => requirements[field] === undefined);
}

/**
 * Returns the first clarifying question to ask, or null when all required
 * fields are present.
 *
 * @param {object} requirements  Normalised (possibly partial) requirements.
 * @returns {{ field:string, question:string, options:string[], values:string[] } | null}
 */
export function getNextClarifyingQuestion(requirements) {
  const missing = getMissingFields(requirements);
  return missing.length > 0 ? missing[0] : null;
}

/**
 * Returns true when every decision-critical field is present.
 */
export function isComplete(requirements) {
  return getMissingFields(requirements).length === 0;
}

/**
 * Legacy helper — returns an array of question strings for the
 * interpretation panel (backward-compat; still used in server.mjs response).
 */
export function getClarifyingQuestions(requirements) {
  return getMissingFields(requirements).map((q) => q.question);
}

export function getResolutionRank(resolution) {
  return RESOLUTION_RANK[resolution] ?? 0;
}

/**
 * Builds the options/values arrays for the laptopId clarification question
 * from the current catalog laptop list.
 *
 * @param {Array<{id: string, brand: string, name: string}>} laptopList
 * @returns {{ options: string[], values: string[] }}
 */
export function buildLaptopClarificationOptions(laptopList) {
  const options = laptopList.map((l) => `${l.brand} ${l.name}`);
  const values  = laptopList.map((l) => l.id);
  return { options, values };
}

// ---------------------------------------------------------------------------
// Private helpers
// ---------------------------------------------------------------------------

function clampInt(value, min, max) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return null;
  return Math.min(max, Math.max(min, Math.round(numeric)));
}

function cleanText(value) {
  return typeof value === 'string' ? value.trim().slice(0, 1200) : '';
}
