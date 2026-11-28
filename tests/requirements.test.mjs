/**
 * Tests for src/requirements.mjs
 *
 * Covers:
 *  - Explicit-only intake: missing fields produce no defaults
 *  - Text inference: unambiguous keywords fill fields; vague text does not
 *  - Clarification state: getMissingFields, getNextClarifyingQuestion, isComplete
 *  - normalizeRequirements: clamping within safe technical bounds
 *  - getClarifyingQuestions: returns question text for missing fields
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  normalizeRequirements,
  inferRequirementsFromText,
  getMissingFields,
  getNextClarifyingQuestion,
  isComplete,
  getClarifyingQuestions,
  CLARIFICATION_QUESTIONS,
} from '../src/requirements.mjs';

// ---------------------------------------------------------------------------
// normalizeRequirements — no defaults for absent fields
// ---------------------------------------------------------------------------

test('normalizeRequirements: absent fields remain absent (no silent defaults)', () => {
  const result = normalizeRequirements({});
  assert.equal(result.laptopId,             undefined, 'laptopId should be absent');
  assert.equal(result.monitorCount,         undefined, 'monitorCount should be absent');
  assert.equal(result.minResolution,        undefined, 'minResolution should be absent');
  assert.equal(result.minRefreshHz,         undefined, 'minRefreshHz should be absent');
  assert.equal(result.maxAccessoryBudgetUsd, undefined, 'maxAccessoryBudgetUsd should be absent');
  assert.equal(result.needsReliableCharging, undefined, 'needsReliableCharging should be absent');
});

test('normalizeRequirements: empty string laptopId is treated as absent', () => {
  const result = normalizeRequirements({ laptopId: '' });
  assert.equal(result.laptopId, undefined);
});

test('normalizeRequirements: clamps monitorCount within 1–2', () => {
  assert.equal(normalizeRequirements({ monitorCount: '7' }).monitorCount, 2);
  assert.equal(normalizeRequirements({ monitorCount: '-1' }).monitorCount, 1);
  assert.equal(normalizeRequirements({ monitorCount: '1' }).monitorCount, 1);
  assert.equal(normalizeRequirements({ monitorCount: '2' }).monitorCount, 2);
});

test('normalizeRequirements: clamps minRefreshHz within 60–240', () => {
  assert.equal(normalizeRequirements({ minRefreshHz: '999' }).minRefreshHz, 240);
  assert.equal(normalizeRequirements({ minRefreshHz: '10' }).minRefreshHz, 60);
  assert.equal(normalizeRequirements({ minRefreshHz: '144' }).minRefreshHz, 144);
});

test('normalizeRequirements: clamps maxAccessoryBudgetUsd within 100–3000', () => {
  assert.equal(normalizeRequirements({ maxAccessoryBudgetUsd: '1' }).maxAccessoryBudgetUsd, 100);
  assert.equal(normalizeRequirements({ maxAccessoryBudgetUsd: '9999' }).maxAccessoryBudgetUsd, 3000);
  assert.equal(normalizeRequirements({ maxAccessoryBudgetUsd: '800' }).maxAccessoryBudgetUsd, 800);
});

test('normalizeRequirements: rejects unknown resolution tier', () => {
  const result = normalizeRequirements({ minResolution: 'ultrawide' });
  assert.equal(result.minResolution, undefined);
});

test('normalizeRequirements: accepts valid resolution tiers', () => {
  assert.equal(normalizeRequirements({ minResolution: 'fhd' }).minResolution, 'fhd');
  assert.equal(normalizeRequirements({ minResolution: 'qhd' }).minResolution, 'qhd');
  assert.equal(normalizeRequirements({ minResolution: '4k'  }).minResolution, '4k');
});

test('normalizeRequirements: needsReliableCharging false string is parsed correctly', () => {
  const r = normalizeRequirements({ needsReliableCharging: 'false' });
  assert.equal(r.needsReliableCharging, false);
});

test('normalizeRequirements: needsReliableCharging true boolean stays true', () => {
  const r = normalizeRequirements({ needsReliableCharging: true });
  assert.equal(r.needsReliableCharging, true);
});

test('normalizeRequirements: explicit controls override text inference', () => {
  const { inferred } = inferRequirementsFromText('I want two 4K monitors.', {});
  const requirements = normalizeRequirements({
    ...inferred,
    monitorCount: '1',
    minResolution: 'qhd',
  });
  assert.equal(requirements.monitorCount, 1);
  assert.equal(requirements.minResolution, 'qhd');
});

// ---------------------------------------------------------------------------
// inferRequirementsFromText — unambiguous keywords only
// ---------------------------------------------------------------------------

test('inferRequirementsFromText: infers count + resolution + refresh + budget from explicit text', () => {
  const { inferred } = inferRequirementsFromText(
    'I need two 4K monitors at 60 Hz and want to stay under $1400.',
    { laptopId: 'macbook-pro-m4-14' },
  );
  assert.deepEqual(inferred, {
    monitorCount: 2,
    minResolution: '4k',
    minRefreshHz: 60,
    maxAccessoryBudgetUsd: 1400,
  });
});

test('inferRequirementsFromText: vague description infers nothing', () => {
  const { inferred } = inferRequirementsFromText(
    'I need a good setup for work.',
    {},
  );
  assert.deepEqual(inferred, {}, 'No fields should be inferred from vague text');
});

test('inferRequirementsFromText: dual monitor keyword sets monitorCount=2', () => {
  const { inferred } = inferRequirementsFromText('dual-monitor setup', {});
  assert.equal(inferred.monitorCount, 2);
});

test('inferRequirementsFromText: QHD keyword sets resolution', () => {
  const { inferred } = inferRequirementsFromText('needs QHD resolution', {});
  assert.equal(inferred.minResolution, 'qhd');
});

test('inferRequirementsFromText: 1080p keyword sets fhd resolution', () => {
  const { inferred } = inferRequirementsFromText('1080p is enough for email', {});
  assert.equal(inferred.minResolution, 'fhd');
});

test('inferRequirementsFromText: description with no explicit dollar amount infers no budget', () => {
  const { inferred } = inferRequirementsFromText('needs a budget-friendly setup', {});
  assert.equal(inferred.maxAccessoryBudgetUsd, undefined);
});

// ---------------------------------------------------------------------------
// getMissingFields + getNextClarifyingQuestion + isComplete
// ---------------------------------------------------------------------------

test('getMissingFields: empty requirements returns all required fields', () => {
  const missing = getMissingFields(normalizeRequirements({}));
  const missingFieldNames = missing.map((q) => q.field);
  assert.ok(missingFieldNames.includes('laptopId'),             'laptopId should be missing');
  assert.ok(missingFieldNames.includes('monitorCount'),         'monitorCount should be missing');
  assert.ok(missingFieldNames.includes('minResolution'),        'minResolution should be missing');
  assert.ok(missingFieldNames.includes('minRefreshHz'),         'minRefreshHz should be missing');
  assert.ok(missingFieldNames.includes('maxAccessoryBudgetUsd'), 'maxAccessoryBudgetUsd should be missing');
  assert.ok(missingFieldNames.includes('needsReliableCharging'), 'needsReliableCharging should be missing');
  assert.ok(missingFieldNames.includes('sortPriority'),          'sortPriority should be missing');
});

test('getMissingFields: fully specified requirements returns empty array', () => {
  const requirements = normalizeRequirements({
    laptopId: 'macbook-pro-m4-14',
    monitorCount: '2',
    minResolution: '4k',
    minRefreshHz: '60',
    maxAccessoryBudgetUsd: '1500',
    needsReliableCharging: true,
    sortPriority: 'balanced',
  });
  assert.deepEqual(getMissingFields(requirements), []);
});

test('getNextClarifyingQuestion: returns first missing field question', () => {
  const requirements = normalizeRequirements({ monitorCount: '1' });
  const q = getNextClarifyingQuestion(requirements);
  assert.ok(q !== null, 'Should return a question when fields are missing');
  // laptopId should be first priority
  assert.equal(q.field, 'laptopId');
});

test('getNextClarifyingQuestion: returns null when requirements are complete', () => {
  const requirements = normalizeRequirements({
    laptopId: 'macbook-pro-m4-14',
    monitorCount: '1',
    minResolution: 'fhd',
    minRefreshHz: '60',
    maxAccessoryBudgetUsd: '800',
    needsReliableCharging: false,
    sortPriority: 'cost',
  });
  assert.equal(getNextClarifyingQuestion(requirements), null);
});

test('isComplete: returns false for empty requirements', () => {
  assert.equal(isComplete(normalizeRequirements({})), false);
});

test('isComplete: returns true for fully specified requirements', () => {
  const requirements = normalizeRequirements({
    laptopId: 'lenovo-thinkpad-x1-carbon-gen12',
    monitorCount: '1',
    minResolution: 'qhd',
    minRefreshHz: '60',
    maxAccessoryBudgetUsd: '800',
    needsReliableCharging: true,
    sortPriority: 'display',
  });
  assert.equal(isComplete(requirements), true);
});

test('isComplete: returns false with only some fields set', () => {
  const requirements = normalizeRequirements({
    laptopId: 'macbook-pro-m4-14',
    monitorCount: '2',
    minResolution: '4k',
    // minRefreshHz, maxAccessoryBudgetUsd, needsReliableCharging absent
  });
  assert.equal(isComplete(requirements), false);
});

// ---------------------------------------------------------------------------
// getClarifyingQuestions — returns question strings
// ---------------------------------------------------------------------------

test('getClarifyingQuestions: returns question text for all missing fields', () => {
  const questions = getClarifyingQuestions(normalizeRequirements({}));
  assert.equal(questions.length, CLARIFICATION_QUESTIONS.length);
  assert.ok(questions.every((q) => typeof q === 'string' && q.length > 0));
});

test('getClarifyingQuestions: returns empty array when all fields set', () => {
  const requirements = normalizeRequirements({
    laptopId: 'macbook-air-m3-13',
    monitorCount: '1',
    minResolution: 'qhd',
    minRefreshHz: '60',
    maxAccessoryBudgetUsd: '700',
    needsReliableCharging: true,
    sortPriority: 'balanced',
  });
  assert.deepEqual(getClarifyingQuestions(requirements), []);
});

// ---------------------------------------------------------------------------
// No results before clarification (integration-style)
// ---------------------------------------------------------------------------

test('enumerateConfigurations: returns needsClarification when requirements incomplete', async () => {
  const { enumerateConfigurations } = await import('../src/compatibility.mjs');
  const { catalog } = await import('../src/catalog.mjs');

  const requirements = normalizeRequirements({ laptopId: 'macbook-pro-m4-14' });
  const result = enumerateConfigurations({ catalog, requirements });

  assert.equal(result.needsClarification, true, 'Should need clarification');
  assert.ok(Array.isArray(result.missingFields) && result.missingFields.length > 0, 'Should list missing fields');
  assert.deepEqual(result.results, [], 'Should return no results before clarification complete');
});

test('enumerateConfigurations: returns results when requirements complete', async () => {
  const { enumerateConfigurations } = await import('../src/compatibility.mjs');
  const { catalog } = await import('../src/catalog.mjs');

  const requirements = normalizeRequirements({
    laptopId: 'macbook-pro-m4-14',
    monitorCount: '2',
    minResolution: '4k',
    minRefreshHz: '60',
    maxAccessoryBudgetUsd: '1500',
    needsReliableCharging: true,
    sortPriority: 'balanced',
  });
  const result = enumerateConfigurations({ catalog, requirements });

  assert.ok(!result.needsClarification, 'Should not need clarification');
  assert.ok(Array.isArray(result.results) && result.results.length > 0, 'Should return results');
  assert.ok(Array.isArray(result.eligible), 'Should have eligible array');
});
