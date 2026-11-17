import test from 'node:test';
import assert from 'node:assert/strict';

import { inferRequirementsFromText, normalizeRequirements } from '../src/requirements.mjs';

test('infers explicit display, resolution, refresh, and budget terms', () => {
  const { inferred, requirements } = inferRequirementsFromText(
    'I need two 4K monitors at 60 Hz and want to stay under $1400.',
    { laptopId: 'macbook-pro-m4-14' },
  );

  assert.deepEqual(inferred, {
    monitorCount: 2,
    minResolution: '4k',
    minRefreshHz: 60,
    maxAccessoryBudgetUsd: 1400,
  });
  assert.equal(requirements.laptopId, 'macbook-pro-m4-14');
  assert.equal(requirements.monitorCount, 2);
  assert.equal(requirements.minResolution, '4k');
});

test('keeps requirements within safe demo limits', () => {
  const requirements = normalizeRequirements({
    monitorCount: 7,
    minRefreshHz: 999,
    maxAccessoryBudgetUsd: 1,
    minResolution: 'unknown',
  });

  assert.equal(requirements.monitorCount, 2);
  assert.equal(requirements.minRefreshHz, 240);
  assert.equal(requirements.maxAccessoryBudgetUsd, 100);
  assert.equal(requirements.minResolution, 'qhd');
});

test('allows an explicit user control to override a text inference', () => {
  const { inferred } = inferRequirementsFromText('I want two 4K monitors.', {});
  const requirements = normalizeRequirements({
    ...inferred,
    monitorCount: 1,
    minResolution: 'qhd',
  });

  assert.equal(requirements.monitorCount, 1);
  assert.equal(requirements.minResolution, 'qhd');
});
