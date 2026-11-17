import test from 'node:test';
import assert from 'node:assert/strict';

import { catalog } from '../src/catalog.mjs';
import { evaluateConfiguration, enumerateConfigurations } from '../src/compatibility.mjs';
import { normalizeRequirements } from '../src/requirements.mjs';

const byId = (items, id) => items.find((item) => item.id === id);

test('accepts a supported dual-4K setup when all hard constraints pass', () => {
  const requirements = normalizeRequirements({
    laptopId: 'macbook-pro-m4-14',
    monitorCount: 2,
    minResolution: '4k',
    minRefreshHz: 60,
    maxAccessoryBudgetUsd: 1500,
    needsReliableCharging: true,
  });
  const result = evaluateConfiguration({
    laptop: byId(catalog.laptops, 'macbook-pro-m4-14'),
    dock: byId(catalog.docks, 'caldigit-ts4'),
    monitor: byId(catalog.monitors, 'dell-u2723qe'),
    requirements,
  });

  assert.equal(result.status, 'eligible');
  assert.equal(result.accessoryCostUsd, 1397);
  assert.ok(result.checks.every((check) => check.status === 'pass'));
});

test('rejects a configuration that does not meet the preferred charging threshold', () => {
  const requirements = normalizeRequirements({
    laptopId: 'macbook-pro-m4-14',
    monitorCount: 1,
    minResolution: 'qhd',
    minRefreshHz: 60,
    maxAccessoryBudgetUsd: 1000,
    needsReliableCharging: true,
  });
  const result = evaluateConfiguration({
    laptop: byId(catalog.laptops, 'macbook-pro-m4-14'),
    dock: byId(catalog.docks, 'caldigit-usbc-pro'),
    monitor: byId(catalog.monitors, 'dell-g2724d'),
    requirements,
  });

  assert.equal(result.status, 'ineligible');
  assert.equal(result.checks.find((check) => check.label === 'Laptop charging').status, 'fail');
});

test('rejects the unsupported dual-display request for the open-lid MacBook Air scenario', () => {
  const requirements = normalizeRequirements({
    laptopId: 'macbook-air-m3-13',
    monitorCount: 2,
    minResolution: 'qhd',
    minRefreshHz: 60,
    maxAccessoryBudgetUsd: 1500,
    needsReliableCharging: true,
  });
  const decision = enumerateConfigurations({ catalog, requirements });

  assert.equal(decision.results.some((result) => result.status === 'eligible'), false);
  assert.ok(decision.results.every((result) =>
    result.checks.some((check) => check.label === 'Laptop display capacity' && check.status === 'fail'),
  ));
});

test('returns cannot verify when a required product fact is missing', () => {
  const requirements = normalizeRequirements({
    laptopId: 'macbook-pro-m4-14',
    monitorCount: 1,
    minResolution: 'qhd',
    minRefreshHz: 60,
    maxAccessoryBudgetUsd: 1000,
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

// ---------------------------------------------------------------------------
// cannot_verify — host protocol
// ---------------------------------------------------------------------------

test('cannot_verify when dock is missing requiredHostProtocol', () => {
  const requirements = normalizeRequirements({
    laptopId: 'macbook-pro-m4-14',
    monitorCount: 1,
    minResolution: 'qhd',
    minRefreshHz: 60,
    maxAccessoryBudgetUsd: 1000,
    needsReliableCharging: false,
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
    monitorCount: 1,
    minResolution: 'qhd',
    minRefreshHz: 60,
    maxAccessoryBudgetUsd: 1000,
    needsReliableCharging: false,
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

// ---------------------------------------------------------------------------
// cannot_verify — laptop display capacity
// ---------------------------------------------------------------------------

test('cannot_verify when laptop is missing maxExternalDisplays', () => {
  const requirements = normalizeRequirements({
    laptopId: 'macbook-pro-m4-14',
    monitorCount: 1,
    minResolution: 'qhd',
    minRefreshHz: 60,
    maxAccessoryBudgetUsd: 1000,
    needsReliableCharging: false,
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

// ---------------------------------------------------------------------------
// cannot_verify — dock display capacity
// ---------------------------------------------------------------------------

test('cannot_verify when dock is missing maxExternalDisplays', () => {
  const requirements = normalizeRequirements({
    laptopId: 'macbook-pro-m4-14',
    monitorCount: 1,
    minResolution: 'qhd',
    minRefreshHz: 60,
    maxAccessoryBudgetUsd: 1000,
    needsReliableCharging: false,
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

// ---------------------------------------------------------------------------
// cannot_verify — monitor input compatibility
// ---------------------------------------------------------------------------

test('cannot_verify when dock is missing displayOutputs', () => {
  const requirements = normalizeRequirements({
    laptopId: 'macbook-pro-m4-14',
    monitorCount: 1,
    minResolution: 'qhd',
    minRefreshHz: 60,
    maxAccessoryBudgetUsd: 1000,
    needsReliableCharging: false,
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
    monitorCount: 1,
    minResolution: 'qhd',
    minRefreshHz: 60,
    maxAccessoryBudgetUsd: 1000,
    needsReliableCharging: false,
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

// ---------------------------------------------------------------------------
// cannot_verify — dock charging power
// ---------------------------------------------------------------------------

test('cannot_verify when laptop is missing preferredDockPowerW and charging is required', () => {
  const requirements = normalizeRequirements({
    laptopId: 'macbook-pro-m4-14',
    monitorCount: 1,
    minResolution: 'qhd',
    minRefreshHz: 60,
    maxAccessoryBudgetUsd: 1000,
    needsReliableCharging: true,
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
    monitorCount: 1,
    minResolution: 'qhd',
    minRefreshHz: 60,
    maxAccessoryBudgetUsd: 1000,
    needsReliableCharging: true,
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
    monitorCount: 1,
    minResolution: 'qhd',
    minRefreshHz: 60,
    maxAccessoryBudgetUsd: 1000,
    needsReliableCharging: false,
  });
  const dockWithoutPower = structuredClone(byId(catalog.docks, 'caldigit-ts4'));
  delete dockWithoutPower.specs.powerDeliveryW;

  const result = evaluateConfiguration({
    laptop: byId(catalog.laptops, 'macbook-pro-m4-14'),
    dock: dockWithoutPower,
    monitor: byId(catalog.monitors, 'dell-g2724d'),
    requirements,
  });

  // Missing powerDeliveryW must NOT cause cannot_verify when charging is optional.
  assert.notEqual(result.status, 'cannot_verify');
  const check = result.checks.find((c) => c.label === 'Laptop charging');
  assert.equal(check.status, 'pass');
});
