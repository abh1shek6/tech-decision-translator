/**
 * Deterministic claim retrieval — limited RAG over the curated catalog.
 *
 * Given an already-evaluated decision object (from evaluateConfiguration or
 * enumerateConfigurations) and a short free-text query, ranks the decision's
 * existing sourceClaims by normalised token overlap and returns at most 4.
 *
 * No new sources, no embeddings, no network calls. All claims are drawn from
 * the catalog's own source-backed records.
 */

const MAX_RESULTS = 4;

/**
 * Boost applied to claims whose field matches a check that failed or could
 * not be verified. This surfaces the evidence most relevant to problems first.
 */
const FAILED_CHECK_BOOST = 0.15;

/**
 * @param {object} decision  Result of evaluateConfiguration().
 * @param {string} query     Short free-text query (e.g. "charging power 96W").
 * @returns {Array<{field:string, value:string, sourceUrl:string, summary:string, verifiedAt:string}>}
 */
export function retrieveClaims(decision, query) {
  if (!decision || !Array.isArray(decision.sourceClaims) || !query) {
    return [];
  }

  const queryTokens = tokenize(query);
  if (queryTokens.size === 0) return [];

  // Build a set of fields that belong to checks that failed or are unknown.
  const weakCheckFields = buildWeakCheckFields(decision.checks || []);

  const scored = decision.sourceClaims.map((claim) => {
    const claimTokens = tokenize(`${claim.field} ${claim.value} ${claim.summary}`);
    const overlap = jaccardOverlap(queryTokens, claimTokens);
    const boost = weakCheckFields.has(normalizeField(claim.field)) ? FAILED_CHECK_BOOST : 0;
    return { claim, score: overlap + boost };
  });

  scored.sort((a, b) => b.score - a.score || 0);

  return scored
    .slice(0, MAX_RESULTS)
    .filter((item) => item.score > 0)
    .map(({ claim }) => ({
      field: claim.field,
      value: claim.value,
      sourceUrl: claim.sourceUrl,
      summary: claim.summary,
      verifiedAt: claim.verifiedAt,
    }));
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Split text into a Set of lowercase alphabetic/numeric tokens.
 * Short stop-words (≤2 chars) are excluded to avoid noise.
 */
function tokenize(text) {
  const tokens = String(text)
    .toLowerCase()
    .match(/[a-z0-9]+/g) || [];
  return new Set(tokens.filter((t) => t.length > 2));
}

/** Jaccard overlap: |A ∩ B| / |A ∪ B|, returning 0 when union is empty. */
function jaccardOverlap(a, b) {
  if (a.size === 0 && b.size === 0) return 0;
  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) intersection++;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Map check labels (from compatibility.mjs) to the claim field names used in
 * catalog.mjs, so the boost logic can connect them without coupling the files.
 */
const CHECK_LABEL_TO_FIELD = {
  'host connection':       'hostconnection',
  'operating system':      'operatingsystem',
  'laptop display capacity': 'externaldisplays',
  'dock display capacity':   'displaysupport',
  'display quality':       'displaysupport',
  'display connection':    'displaysupport',
  'laptop charging':       'powerdelivery',
  'static accessory budget': 'budget',
};

function normalizeField(field) {
  return field.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function buildWeakCheckFields(checks) {
  const weak = new Set();
  for (const check of checks) {
    if (check.status === 'fail' || check.status === 'unknown') {
      const mapped = CHECK_LABEL_TO_FIELD[check.label.toLowerCase()];
      if (mapped) weak.add(mapped);
      // Also add the raw normalised label as a fallback.
      weak.add(normalizeField(check.label));
    }
  }
  return weak;
}
