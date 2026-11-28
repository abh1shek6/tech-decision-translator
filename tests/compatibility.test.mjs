/**
 * Tests for src/compatibility.mjs
 *
 * Covers:
 *  - Hard constraint pass / fail / cannot_verify
 *  - Deterministic sort: eligible configs have sortKey + sortRationale; ineligible have sortKey=0, sortRationale=''
 *  - Sort ordering: eligible results ordered by sortKey descending within a given sortPriority
 *  - Tradeoffs: fails and unknowns surfaced in tradeoffs array
 *  - enumerateConfigurations: needsClarification gate, eligible/cannotVerify/ineligible arrays
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { catalog } from '../src/catalog.mjs';
import { evaluateConfiguration, enumerateConfigurations } from '../src/compatibility.mjs';
import { normalizeRequirements } from '../src/requirements.mjs';

const byId = (items, id) => items.find((item) => item.id === id);

// ---------------------------------------------------------------------------
// Hard-constraint: eligible
// ---------------------------------------------------------------------------

test('accepts a supported dual-4K setup when all hard constraints pass', () => {
  const requirements = normalizeRequirements({
    laptopId: 'macbook-pro-m4-14',
    monitorCount: '2',
    minResolution: '4k',
    minRefreshHz: '60',
    maxAccessoryBudgetUsd: '1500',
    needsReliableCharging: true,
    sortPriority: 'balanced',
  });
  const result = evaluateConfiguration({
    laptop: byId(catalog.laptops, 'macbook-pro-m4-14'),
    dock: byId(catalog.docks, 'caldigit-ts4'),
    monitor: byId(catalog.monitors, 'dell-u2723qe'),
    requirements,
  });

  assert.equal(result.status, 'eligible');
  assert.ok(result.checks.every((check) => check.status === 'pass'));
  assert.equal(result.accessoryCostUsd, 1397); // 399 + 499*2
});

test('Windows laptop with Lenovo dock: eligible for single QHD 60Hz setup', () => {
  const requirements = normalizeRequirements({
    laptopId: 'lenovo-thinkpad-x1-carbon-gen12',
    monitorCount: '1',
    minResolution: 'qhd',
    minRefreshHz: '60',
    maxAccessoryBudgetUsd: '800',
    needsReliableCharging: true,
    sortPriority: 'balanced',
  });
  const result = evaluateConfiguration({
    laptop: byId(catalog.laptops, 'lenovo-thinkpad-x1-carbon-gen12'),
    dock: byId(catalog.docks, 'lenovo-tb4-universal'),
    monitor: byId(catalog.monitors, 'dell-g2724d'),
    requirements,
  });

  assert.equal(result.status, 'eligible');
  assert.ok(result.checks.every((check) => check.status === 'pass'));
});

// ---------------------------------------------------------------------------
// Hard-constraint: ineligible
// ---------------------------------------------------------------------------

test('rejects a configuration that does not meet the preferred charging threshold', () => {
  const requirements = normalizeRequirements({
    laptopId: 'macbook-pro-m4-14',
    monitorCount: '1',
    minResolution: 'qhd',
    minRefreshHz: '60',
    maxAccessoryBudgetUsd: '1000',
    needsReliableCharging: true,
    sortPriority: 'balanced',
  });
  const result = evaluateConfiguration({
    laptop: byId(catalog.laptops, 'macbook-pro-m4-14'),
    dock: byId(catalog.docks, 'caldigit-usbc-pro'),
    monitor: byId(catalog.monitors, 'dell-g2724d'),
    requirements,
  });

  // caldigit-usbc-pro provides 85 W, MBP M4 needs 96 W → charging fails
  assert.equal(result.status, 'ineligible');
  assert.equal(result.checks.find((check) => check.label === 'Laptop charging').status, 'fail');
});

test('rejects the unsupported dual-display request for the open-lid MacBook Air scenario', () => {
  const requirements = normalizeRequirements({
    laptopId: 'macbook-air-m3-13',
    monitorCount: '2',
    minResolution: 'qhd',
    minRefreshHz: '60',
    maxAccessoryBudgetUsd: '1500',
    needsReliableCharging: true,
    sortPriority: 'balanced',
  });
  const decision = enumerateConfigurations({ catalog, requirements });

  assert.ok(!decision.needsClarification);
  assert.equal(decision.eligible.length, 0, 'No eligible configurations for MacBook Air with 2 monitors');
  assert.ok(decision.ineligible.length > 0, 'All configs should be ineligible');
  assert.ok(decision.results.every((result) =>
    result.checks.some((check) => check.label === 'Laptop display capacity' && check.status === 'fail'),
  ));
});

test('rejects setup that exceeds budget', () => {
  const requirements = normalizeRequirements({
    laptopId: 'macbook-pro-m4-14',
    monitorCount: '2',
    minResolution: '4k',
    minRefreshHz: '60',
    maxAccessoryBudgetUsd: '400', // too low for TS4 + 2×U2723QE = $1397
    needsReliableCharging: true,
    sortPriority: 'balanced',
  });
  const result = evaluateConfiguration({
    laptop: byId(catalog.laptops, 'macbook-pro-m4-14'),
    dock: byId(catalog.docks, 'caldigit-ts4'),
    monitor: byId(catalog.monitors, 'dell-u2723qe'),
    requirements,
  });

  assert.equal(result.status, 'ineligible');
  const budgetCheck = result.checks.find((c) => c.label === 'Accessory budget');
  assert.equal(budgetCheck.status, 'fail');
});

// ---------------------------------------------------------------------------
// Hard-constraint: cannot_verify
// ---------------------------------------------------------------------------

test('returns cannot_verify when a required product fact is missing (powerDeliveryW)', () => {
  const requirements = normalizeRequirements({
    laptopId: 'macbook-pro-m4-14',
    monitorCount: '1',
    minResolution: 'qhd',
    minRefreshHz: '60',
    maxAccessoryBudgetUsd: '1000',
    needsReliableCharging: true,
    sortPriority: 'balanced',
  });
  const dockWithoutVerifiedPower = structuredClone(byId(catalog.docks, 'caldigit-ts4'));
  delete dockWithoutVerifiedPower.specs.powerDeliveryW;
  const result = evaluateConfiguration({
    laptop: byId(catalog.laptops, 'macbook-pro-m4-14'),
    dock: dockWithoutVerifiedPower,
    monitor: byId(catalog.monitors, 'dell-g2724d'),
    requirements,
  });

  assert.equal(result.status, 'cannot_verify');
  assert.equal(result.checks.find((check) => check.label === 'Laptop charging').status, 'unknown');
});

test('cannot_verify when dock is missing requiredHostProtocol', () => {
  const requirements = normalizeRequirements({
    laptopId: 'macbook-pro-m4-14',
    monitorCount: '1',
    minResolution: 'qhd',
    minRefreshHz: '60',
    maxAccessoryBudgetUsd: '1000',
    needsReliableCharging: false,
    sortPriority: 'balanced',
  });
  const dockWithoutProtocol = structuredClone(byId(catalog.docks, 'caldigit-ts4'));
  delete dockWithoutProtocol.specs.requiredHostProtocol;

  const result = evaluateConfiguration({
    laptop: byId(catalog.laptops, 'macbook-pro-m4-14'),
    dock: dockWithoutProtocol,
    monitor: byId(catalog.monitors, 'dell-g2724d'),
    requirements,
  });

  assert.equal(result.status, 'cannot_verify');
  const check = result.checks.find((c) => c.label === 'Host connection');
  assert.equal(check.status, 'unknown');
});

test('cannot_verify when laptop is missing hostProtocols array', () => {
  const requirements = normalizeRequirements({
    laptopId: 'macbook-pro-m4-14',
    monitorCount: '1',
    minResolution: 'qhd',
    minRefreshHz: '60',
    maxAccessoryBudgetUsd: '1000',
    needsReliableCharging: false,
    sortPriority: 'balanced',
  });
  const laptopWithoutProtocols = structuredClone(byId(catalog.laptops, 'macbook-pro-m4-14'));
  delete laptopWithoutProtocols.specs.hostProtocols;

  const result = evaluateConfiguration({
    laptop: laptopWithoutProtocols,
    dock: byId(catalog.docks, 'caldigit-ts4'),
    monitor: byId(catalog.monitors, 'dell-g2724d'),
    requirements,
  });

  assert.equal(result.status, 'cannot_verify');
  const check = result.checks.find((c) => c.label === 'Host connection');
  assert.equal(check.status, 'unknown');
});

test('cannot_verify when laptop is missing maxExternalDisplays', () => {
  const requirements = normalizeRequirements({
    laptopId: 'macbook-pro-m4-14',
    monitorCount: '1',
    minResolution: 'qhd',
    minRefreshHz: '60',
    maxAccessoryBudgetUsd: '1000',
    needsReliableCharging: false,
    sortPriority: 'balanced',
  });
  const laptopWithoutCapacity = structuredClone(byId(catalog.laptops, 'macbook-pro-m4-14'));
  delete laptopWithoutCapacity.specs.maxExternalDisplays;

  const result = evaluateConfiguration({
    laptop: laptopWithoutCapacity,
    dock: byId(catalog.docks, 'caldigit-ts4'),
    monitor: byId(catalog.monitors, 'dell-g2724d'),
    requirements,
  });

  assert.equal(result.status, 'cannot_verify');
  const check = result.checks.find((c) => c.label === 'Laptop display capacity');
  assert.equal(check.status, 'unknown');
});

test('cannot_verify when dock is missing maxExternalDisplays', () => {
  const requirements = normalizeRequirements({
    laptopId: 'macbook-pro-m4-14',
    monitorCount: '1',
    minResolution: 'qhd',
    minRefreshHz: '60',
    maxAccessoryBudgetUsd: '1000',
    needsReliableCharging: false,
    sortPriority: 'balanced',
  });
  const dockWithoutCapacity = structuredClone(byId(catalog.docks, 'caldigit-ts4'));
  delete dockWithoutCapacity.specs.maxExternalDisplays;

  const result = evaluateConfiguration({
    laptop: byId(catalog.laptops, 'macbook-pro-m4-14'),
    dock: dockWithoutCapacity,
    monitor: byId(catalog.monitors, 'dell-g2724d'),
    requirements,
  });

  assert.equal(result.status, 'cannot_verify');
  const check = result.checks.find((c) => c.label === 'Dock display capacity');
  assert.equal(check.status, 'unknown');
});

test('cannot_verify when dock is missing displayOutputs', () => {
  const requirements = normalizeRequirements({
    laptopId: 'macbook-pro-m4-14',
    monitorCount: '1',
    minResolution: 'qhd',
    minRefreshHz: '60',
    maxAccessoryBudgetUsd: '1000',
    needsReliableCharging: false,
    sortPriority: 'balanced',
  });
  const dockWithoutOutputs = structuredClone(byId(catalog.docks, 'caldigit-ts4'));
  delete dockWithoutOutputs.specs.displayOutputs;

  const result = evaluateConfiguration({
    laptop: byId(catalog.laptops, 'macbook-pro-m4-14'),
    dock: dockWithoutOutputs,
    monitor: byId(catalog.monitors, 'dell-g2724d'),
    requirements,
  });

  assert.equal(result.status, 'cannot_verify');
  const check = result.checks.find((c) => c.label === 'Display connection');
  assert.equal(check.status, 'unknown');
});

test('cannot_verify when monitor is missing inputs', () => {
  const requirements = normalizeRequirements({
    laptopId: 'macbook-pro-m4-14',
    monitorCount: '1',
    minResolution: 'qhd',
    minRefreshHz: '60',
    maxAccessoryBudgetUsd: '1000',
    needsReliableCharging: false,
    sortPriority: 'balanced',
  });
  const monitorWithoutInputs = structuredClone(byId(catalog.monitors, 'dell-g2724d'));
  delete monitorWithoutInputs.specs.inputs;

  const result = evaluateConfiguration({
    laptop: byId(catalog.laptops, 'macbook-pro-m4-14'),
    dock: byId(catalog.docks, 'caldigit-ts4'),
    monitor: monitorWithoutInputs,
    requirements,
  });

  assert.equal(result.status, 'cannot_verify');
  const check = result.checks.find((c) => c.label === 'Display connection');
  assert.equal(check.status, 'unknown');
});

test('cannot_verify when laptop is missing preferredDockPowerW and charging is required', () => {
  const requirements = normalizeRequirements({
    laptopId: 'macbook-pro-m4-14',
    monitorCount: '1',
    minResolution: 'qhd',
    minRefreshHz: '60',
    maxAccessoryBudgetUsd: '1000',
    needsReliableCharging: true,
    sortPriority: 'balanced',
  });
  const laptopWithoutPowerPref = structuredClone(byId(catalog.laptops, 'macbook-pro-m4-14'));
  delete laptopWithoutPowerPref.specs.preferredDockPowerW;

  const result = evaluateConfiguration({
    laptop: laptopWithoutPowerPref,
    dock: byId(catalog.docks, 'caldigit-ts4'),
    monitor: byId(catalog.monitors, 'dell-g2724d'),
    requirements,
  });

  assert.equal(result.status, 'cannot_verify');
  const check = result.checks.find((c) => c.label === 'Laptop charging');
  assert.equal(check.status, 'unknown');
});

test('cannot_verify when dock is missing powerDeliveryW and charging is required', () => {
  const requirements = normalizeRequirements({
    laptopId: 'macbook-pro-m4-14',
    monitorCount: '1',
    minResolution: 'qhd',
    minRefreshHz: '60',
    maxAccessoryBudgetUsd: '1000',
    needsReliableCharging: true,
    sortPriority: 'balanced',
  });
  const dockWithoutPower = structuredClone(byId(catalog.docks, 'caldigit-ts4'));
  delete dockWithoutPower.specs.powerDeliveryW;

  const result = evaluateConfiguration({
    laptop: byId(catalog.laptops, 'macbook-pro-m4-14'),
    dock: dockWithoutPower,
    monitor: byId(catalog.monitors, 'dell-g2724d'),
    requirements,
  });

  assert.equal(result.status, 'cannot_verify');
  const check = result.checks.find((c) => c.label === 'Laptop charging');
  assert.equal(check.status, 'unknown');
});

test('skips power check and does not emit cannot_verify when charging is not required', () => {
  const requirements = normalizeRequirements({
    laptopId: 'macbook-pro-m4-14',
    monitorCount: '1',
    minResolution: 'qhd',
    minRefreshHz: '60',
    maxAccessoryBudgetUsd: '1000',
    needsReliableCharging: false,
    sortPriority: 'balanced',
  });
  const dockWithoutPower = structuredClone(byId(catalog.docks, 'caldigit-ts4'));
  delete dockWithoutPower.specs.powerDeliveryW;

  const result = evaluateConfiguration({
    laptop: byId(catalog.laptops, 'macbook-pro-m4-14'),
    dock: dockWithoutPower,
    monitor: byId(catalog.monitors, 'dell-g2724d'),
    requirements,
  });

  assert.notEqual(result.status, 'cannot_verify');
  const check = result.checks.find((c) => c.label === 'Laptop charging');
  assert.equal(check.status, 'pass');
});

// ---------------------------------------------------------------------------
// Sort key: eligible configurations get sortKey + sortRationale; ineligible get defaults
// ---------------------------------------------------------------------------

test('eligible configuration has non-zero sortKey and non-empty sortRationale', () => {
  const requirements = normalizeRequirements({
    laptopId: 'macbook-pro-m4-14',
    monitorCount: '1',
    minResolution: 'qhd',
    minRefreshHz: '60',
    maxAccessoryBudgetUsd: '1000',
    needsReliableCharging: true,
    sortPriority: 'balanced',
  });
  const result = evaluateConfiguration({
    laptop: byId(catalog.laptops, 'macbook-pro-m4-14'),
    dock: byId(catalog.docks, 'caldigit-ts4'),
    monitor: byId(catalog.monitors, 'dell-g2724d'),
    requirements,
  });

  assert.equal(result.status, 'eligible');
  assert.ok(typeof result.sortKey === 'number' && result.sortKey > 0, 'sortKey should be a positive number for eligible configs');
  assert.ok(typeof result.sortRationale === 'string' && result.sortRationale.length > 0, 'sortRationale should be non-empty for eligible configs');
});

test('ineligible configuration has sortKey of 0 and empty sortRationale', () => {
  const requirements = normalizeRequirements({
    laptopId: 'macbook-pro-m4-14',
    monitorCount: '2',
    minResolution: '4k',
    minRefreshHz: '60',
    maxAccessoryBudgetUsd: '400', // forces budget fail
    needsReliableCharging: true,
    sortPriority: 'balanced',
  });
  const result = evaluateConfiguration({
    laptop: byId(catalog.laptops, 'macbook-pro-m4-14'),
    dock: byId(catalog.docks, 'caldigit-ts4'),
    monitor: byId(catalog.monitors, 'dell-u2723qe'),
    requirements,
  });

  assert.equal(result.status, 'ineligible');
  assert.equal(result.sortKey, 0, 'ineligible configs should have sortKey 0');
  assert.equal(result.sortRationale, '', 'ineligible configs should have empty sortRationale');
});

test('with sortPriority=display, 4K monitor gets higher sortKey than FHD monitor', () => {
  const requirements = normalizeRequirements({
    laptopId: 'macbook-pro-m4-14',
    monitorCount: '1',
    minResolution: 'fhd', // low bar so both are eligible
    minRefreshHz: '60',
    maxAccessoryBudgetUsd: '2000',
    needsReliableCharging: true,
    sortPriority: 'display', // explicitly prefer display quality
  });

  const result4k = evaluateConfiguration({
    laptop: byId(catalog.laptops, 'macbook-pro-m4-14'),
    dock: byId(catalog.docks, 'caldigit-ts4'),
    monitor: byId(catalog.monitors, 'dell-u2723qe'), // 4K
    requirements,
  });
  const resultFhd = evaluateConfiguration({
    laptop: byId(catalog.laptops, 'macbook-pro-m4-14'),
    dock: byId(catalog.docks, 'caldigit-ts4'),
    monitor: byId(catalog.monitors, 'dell-p2425h'), // FHD
    requirements,
  });

  assert.equal(result4k.status, 'eligible');
  assert.equal(resultFhd.status, 'eligible');
  assert.ok(
    result4k.sortKey > resultFhd.sortKey,
    `4K sortKey (${result4k.sortKey}) should exceed FHD sortKey (${resultFhd.sortKey}) when sortPriority=display`,
  );
});

// ---------------------------------------------------------------------------
// enumerateConfigurations: clarification gate + result arrays
// ---------------------------------------------------------------------------

test('enumerateConfigurations: needsClarification when requirements incomplete', () => {
  const requirements = normalizeRequirements({ laptopId: 'macbook-pro-m4-14' });
  const result = enumerateConfigurations({ catalog, requirements });

  assert.equal(result.needsClarification, true);
  assert.ok(result.missingFields.length > 0);
  assert.deepEqual(result.results, []);
});

test('enumerateConfigurations: returns eligible, cannotVerify, ineligible arrays', () => {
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

  assert.ok(!result.needsClarification);
  assert.ok(Array.isArray(result.eligible),     'eligible array should exist');
  assert.ok(Array.isArray(result.cannotVerify),  'cannotVerify array should exist');
  assert.ok(Array.isArray(result.ineligible),    'ineligible array should exist');
  assert.ok(result.eligible.length > 0, 'At least one eligible configuration should exist');
});

test('enumerateConfigurations: eligible results sorted by sortKey descending', () => {
  const requirements = normalizeRequirements({
    laptopId: 'macbook-pro-m4-14',
    monitorCount: '1',
    minResolution: 'fhd', // low bar so multiple configs can be eligible
    minRefreshHz: '60',
    maxAccessoryBudgetUsd: '3000',
    needsReliableCharging: true,
    sortPriority: 'display', // use display priority so different monitors get different sortKeys
  });
  const result = enumerateConfigurations({ catalog, requirements });

  assert.ok(!result.needsClarification);
  assert.ok(result.eligible.length >= 2, 'Need at least 2 eligible configs to test ordering');

  for (let i = 0; i < result.eligible.length - 1; i++) {
    assert.ok(
      result.eligible[i].sortKey >= result.eligible[i + 1].sortKey,
      `eligible[${i}].sortKey (${result.eligible[i].sortKey}) should be >= eligible[${i + 1}].sortKey (${result.eligible[i + 1].sortKey})`,
    );
  }
});

test('enumerateConfigurations: returns error for unknown laptop ID', () => {
  const requirements = normalizeRequirements({
    laptopId: 'unknown-laptop-xyz',
    monitorCount: '1',
    minResolution: 'qhd',
    minRefreshHz: '60',
    maxAccessoryBudgetUsd: '1000',
    needsReliableCharging: true,
    sortPriority: 'balanced',
  });
  const result = enumerateConfigurations({ catalog, requirements });

  assert.ok(typeof result.error === 'string' && result.error.length > 0);
  assert.deepEqual(result.results, []);
});

// ---------------------------------------------------------------------------
// Tradeoffs: fails and unknowns surfaced
// ---------------------------------------------------------------------------

test('tradeoffs include fail explanation for ineligible configs', () => {
  const requirements = normalizeRequirements({
    laptopId: 'macbook-air-m3-13',
    monitorCount: '2',
    minResolution: 'qhd',
    minRefreshHz: '60',
    maxAccessoryBudgetUsd: '1500',
    needsReliableCharging: true,
    sortPriority: 'balanced',
  });
  const result = evaluateConfiguration({
    laptop: byId(catalog.laptops, 'macbook-air-m3-13'),
    dock: byId(catalog.docks, 'caldigit-ts4'),
    monitor: byId(catalog.monitors, 'dell-u2723qe'),
    requirements,
  });

  assert.equal(result.status, 'ineligible');
  assert.ok(result.tradeoffs.length > 0, 'tradeoffs should be non-empty for ineligible configs');
  // At least one tradeoff should mention the failing check
  assert.ok(result.tradeoffs.some((t) => t.startsWith('Fails:')), 'tradeoffs should include Fails: prefix');
});

test('tradeoffs include cannot-verify explanation when status is cannot_verify', () => {
  const requirements = normalizeRequirements({
    laptopId: 'macbook-pro-m4-14',
    monitorCount: '1',
    minResolution: 'qhd',
    minRefreshHz: '60',
    maxAccessoryBudgetUsd: '1000',
    needsReliableCharging: true,
    sortPriority: 'balanced',
  });
  const dockMissingPower = structuredClone(byId(catalog.docks, 'caldigit-ts4'));
  delete dockMissingPower.specs.powerDeliveryW;

  const result = evaluateConfiguration({
    laptop: byId(catalog.laptops, 'macbook-pro-m4-14'),
    dock: dockMissingPower,
    monitor: byId(catalog.monitors, 'dell-g2724d'),
    requirements,
  });

  assert.equal(result.status, 'cannot_verify');
  assert.ok(result.tradeoffs.some((t) => t.startsWith('Cannot verify:')), 'tradeoffs should include Cannot verify: prefix');
});
