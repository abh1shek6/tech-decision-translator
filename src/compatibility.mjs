/**
 * Compatibility engine — deterministic hard-constraint checks and
 * user-priority-driven ordering of eligible configurations.
 *
 * Design principles:
 *  - Hard constraints filter first.  An ineligible or cannot_verify
 *    configuration is never ranked against eligible ones.
 *  - Eligible configurations are sorted by the user's explicitly stated
 *    sortPriority ('cost' | 'display' | 'balanced').  No hidden weights.
 *  - The sort key and its rationale are returned as sortKey / sortRationale
 *    so the UI can display exactly why one option appears before another.
 *  - AI cannot change compatibility status or sort order.
 */

import { getResolutionRank, resolutionLabels } from './requirements.mjs';

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Evaluates a single laptop + dock + monitor combination.
 * Returns a decision object with status, checks, sortKey, sortRationale,
 * tradeoffs, accessoryCostUsd, and sourceClaims.
 *
 * sortKey is a numeric sort value meaningful only within the context of the
 * user's sortPriority.  It is not a quality score and is not shown as a number
 * in the UI — only the sortRationale text is shown.
 * AI cannot change compatibility status or sort order.
 */
export function evaluateConfiguration({ laptop, dock, monitor, requirements }) {
  const checks = [
    checkHostProtocol(laptop, dock),
    checkOperatingSystem(laptop, dock),
    checkLaptopDisplayCapacity(laptop, requirements),
    checkDockDisplayCapacity(dock, requirements),
    checkDisplayQuality(dock, monitor, requirements),
    checkMonitorInput(dock, monitor),
    checkPowerDelivery(laptop, dock, requirements),
    checkBudget(dock, monitor, requirements),
    ...checkUnverifiedNeeds(requirements),
  ];

  const status = checks.some((item) => item.status === 'unknown')
    ? 'cannot_verify'
    : checks.some((item) => item.status === 'fail')
      ? 'ineligible'
      : 'eligible';

  const accessoryCostUsd = dock.priceSnapshotUsd + (monitor.priceSnapshotUsd * requirements.monitorCount);
  const sourceClaims = uniqueClaims([
    ...laptop.sourceClaims,
    ...dock.sourceClaims,
    ...monitor.sourceClaims,
  ]);

  // Sort key is only computed for eligible configurations.
  const { sortKey, sortRationale } = status === 'eligible'
    ? computeSortKey({ dock, monitor, requirements, accessoryCostUsd })
    : { sortKey: 0, sortRationale: '' };

  return {
    id: `${laptop.id}:${dock.id}:${monitor.id}:${requirements.monitorCount}`,
    status,
    laptop,
    dock,
    monitor,
    monitorCount: requirements.monitorCount,
    accessoryCostUsd,
    checks,
    sortKey,
    sortRationale,
    sourceClaims,
    tradeoffs: describeTradeoffs({ laptop, dock, monitor, requirements, accessoryCostUsd, checks }),
  };
}

/**
 * Enumerates all dock × monitor combinations for the given laptop.
 *
 * Returns:
 *  - { needsClarification: true, missingFields: string[] } when requirements are incomplete.
 *  - { error: string, results: [] } when the laptop ID is not in the catalog.
 *  - { laptop, results, eligible, cannotVerify, ineligible, sortPriority } otherwise.
 *
 * Eligible results are sorted by the user's explicit sortPriority.
 * Cannot-verify and ineligible are sorted by cost ascending.
 */
export function enumerateConfigurations({ catalog, requirements }) {
  // Guard: all decision-critical fields must be present.
  const missingFields = decideMissingFields(requirements);
  if (missingFields.length > 0) {
    return { needsClarification: true, missingFields, results: [] };
  }

  const laptop = catalog.laptops.find((item) => item.id === requirements.laptopId);
  if (!laptop) {
    return {
      error: 'The selected laptop is not in the current demo catalog.',
      results: [],
    };
  }

  const results = [];
  for (const dock of catalog.docks) {
    for (const monitor of catalog.monitors) {
      results.push(evaluateConfiguration({ laptop, dock, monitor, requirements }));
    }
  }

  // Sort eligible by user-stated priority; non-eligible by cost asc.
  results.sort((a, b) => {
    if (a.status === 'eligible' && b.status === 'eligible') {
      return b.sortKey - a.sortKey || a.accessoryCostUsd - b.accessoryCostUsd;
    }
    const weight = { eligible: 0, cannot_verify: 1, ineligible: 2 };
    return weight[a.status] - weight[b.status] || a.accessoryCostUsd - b.accessoryCostUsd;
  });

  const eligible     = results.filter((r) => r.status === 'eligible');
  const cannotVerify = results.filter((r) => r.status === 'cannot_verify');
  const ineligible   = results.filter((r) => r.status === 'ineligible');

  return { laptop, results, eligible, cannotVerify, ineligible, sortPriority: requirements.sortPriority };
}

// ---------------------------------------------------------------------------
// Sort-key computation — driven entirely by user's sortPriority
// ---------------------------------------------------------------------------

/**
 * Returns { sortKey, sortRationale } for an eligible configuration.
 *
 * sortPriority 'cost':     lower cost = higher sortKey (inverted)
 * sortPriority 'display':  higher resolution tier + higher refresh = higher sortKey
 * sortPriority 'balanced': cost rank + display rank, equal weight
 *
 * sortKey is an internal numeric value; only sortRationale is shown in the UI.
 */
function computeSortKey({ dock, monitor, requirements, accessoryCostUsd }) {
  const priority = requirements.sortPriority;

  const monitorTier   = getResolutionRank(monitor.specs.resolutionTier);
  const monitorRefresh = monitor.specs.refreshHz || 0;
  // Display key: resolution tier (0–3) × 1000 + refresh Hz / 10
  const displayKey = monitorTier * 1000 + monitorRefresh / 10;
  // Cost key: invert cost so cheaper = higher sort key (use a large baseline)
  const costKey = 10000 - accessoryCostUsd;

  let sortKey;
  let sortRationale;

  if (priority === 'cost') {
    sortKey = costKey;
    sortRationale =
      `Sorted by: lowest cost first. ` +
      `This setup costs ${formatCurrency(accessoryCostUsd)} (synthetic demo prices).`;
  } else if (priority === 'display') {
    sortKey = displayKey;
    sortRationale =
      `Sorted by: best display first. ` +
      `${monitor.name} is ${resolutionLabels[monitor.specs.resolutionTier]} at ${monitorRefresh} Hz.`;
  } else {
    // 'balanced': equal weight on cost and display, normalised to 0–1 range
    // relative to fixed reference points so the formula is explicit.
    const normCost    = costKey / 10000;   // 0 = max cost ($10 000), 1 = $0
    const normDisplay = displayKey / 4165; // 4165 = max (tier 3 × 1000 + 240/10)
    sortKey = (normCost + normDisplay) / 2;
    sortRationale =
      `Sorted by: balanced (cost + display quality, equal weight). ` +
      `Cost: ${formatCurrency(accessoryCostUsd)} (synthetic demo prices); ` +
      `display: ${resolutionLabels[monitor.specs.resolutionTier]} at ${monitorRefresh} Hz.`;
  }

  return { sortKey, sortRationale };
}

// ---------------------------------------------------------------------------
// Hard-constraint checks
// ---------------------------------------------------------------------------

function checkHostProtocol(laptop, dock) {
  const required = dock.specs.requiredHostProtocol;
  const supported = laptop.specs.hostProtocols;
  if (!required || !Array.isArray(supported)) {
    return unknown('Host connection', 'The catalog lacks a verified host-protocol field for this combination.');
  }
  const passed = supported.includes(required);
  return result(
    'Host connection',
    passed,
    `${laptop.name} ${passed ? 'supports' : 'does not list support for'} ${formatProtocol(required)}, which ${dock.name} requires.`,
  );
}

function checkOperatingSystem(laptop, dock) {
  if (!laptop.specs.os || !dock.specs.supportedOperatingSystems) {
    return unknown('Operating system', 'The catalog lacks a verified operating-system field for this combination.');
  }
  const passed = dock.specs.supportedOperatingSystems.includes(laptop.specs.os);
  return result(
    'Operating system',
    passed,
    `${dock.name} ${passed ? 'lists support for' : 'does not list support for'} ${laptop.specs.os}.`,
  );
}

function checkLaptopDisplayCapacity(laptop, requirements) {
  const capacity = laptop.specs.maxExternalDisplays;
  if (!Number.isFinite(capacity)) {
    return unknown('Laptop display capacity', 'The catalog lacks a verified external-display limit for this laptop.');
  }
  const passed = capacity >= requirements.monitorCount;
  return result(
    'Laptop display capacity',
    passed,
    `${laptop.name} is verified for up to ${capacity} external display${capacity === 1 ? '' : 's'} in this catalog; the request is for ${requirements.monitorCount}.`,
  );
}

function checkDockDisplayCapacity(dock, requirements) {
  const capacity = dock.specs.maxExternalDisplays;
  if (!Number.isFinite(capacity)) {
    return unknown('Dock display capacity', 'The catalog lacks a verified external-display limit for this dock.');
  }
  const passed = capacity >= requirements.monitorCount;
  return result(
    'Dock display capacity',
    passed,
    `${dock.name} is verified for up to ${capacity} external display${capacity === 1 ? '' : 's'}; the request is for ${requirements.monitorCount}.`,
  );
}

function checkDisplayQuality(dock, monitor, requirements) {
  const dockResolution = getResolutionRank(dock.specs.maxResolutionPerDisplay);
  const monitorResolution = getResolutionRank(monitor.specs.resolutionTier);
  const requestedResolution = getResolutionRank(requirements.minResolution);
  const dockRefresh = dock.specs.maxRefreshHz;
  const monitorRefresh = monitor.specs.refreshHz;

  if (!dockResolution || !monitorResolution || !Number.isFinite(dockRefresh) || !Number.isFinite(monitorRefresh)) {
    return unknown('Display quality', 'The catalog lacks a verified resolution or refresh-rate field for this combination.');
  }

  const passed = dockResolution >= requestedResolution
    && monitorResolution >= requestedResolution
    && dockRefresh >= requirements.minRefreshHz
    && monitorRefresh >= requirements.minRefreshHz;

  return result(
    'Display quality',
    passed,
    `Required: ${resolutionLabels[requirements.minResolution]} at ${requirements.minRefreshHz} Hz. ` +
    `${dock.name} supports up to ${resolutionLabels[dock.specs.maxResolutionPerDisplay]} at ${dockRefresh} Hz per display; ` +
    `${monitor.name} is ${resolutionLabels[monitor.specs.resolutionTier]} at ${monitorRefresh} Hz.`,
  );
}

function checkMonitorInput(dock, monitor) {
  const dockOutputs = dock.specs.displayOutputs;
  const monitorInputs = monitor.specs.inputs;
  if (!Array.isArray(dockOutputs) || !Array.isArray(monitorInputs)) {
    return unknown('Display connection', 'The catalog lacks a verified monitor-input or dock-output field for this combination.');
  }
  const common = dockOutputs.find((output) => monitorInputs.includes(output));
  return result(
    'Display connection',
    Boolean(common),
    common
      ? `${dock.name} and ${monitor.name} share a ${common} display connection.`
      : `${dock.name} has no verified display output that matches ${monitor.name}'s listed inputs (${monitorInputs.join(', ')}).`,
  );
}

function checkPowerDelivery(laptop, dock, requirements) {
  if (!requirements.needsReliableCharging) {
    return result('Laptop charging', true, 'Dock charging was marked optional — this check is skipped.');
  }
  const required = laptop.specs.preferredDockPowerW;
  const offered = dock.specs.powerDeliveryW;
  if (!Number.isFinite(required) || !Number.isFinite(offered)) {
    return unknown('Laptop charging', 'The catalog lacks a verified charging-power field for this combination.');
  }
  const passed = offered >= required;
  // Surface the dockPowerNote if present so the UI shows the assumption boundary.
  const noteText = typeof laptop.specs.dockPowerNote === 'string'
    ? ` Note: ${laptop.specs.dockPowerNote}`
    : '';
  return result(
    'Laptop charging',
    passed,
    `${laptop.name} demo profile threshold: ${required} W; ${dock.name} provides up to ${offered} W to the host.` +
    (passed ? '' : ` To pass this check, choose a dock that provides at least ${required} W.`) +
    noteText,
  );
}

function checkBudget(dock, monitor, requirements) {
  const cost = dock.priceSnapshotUsd + (monitor.priceSnapshotUsd * requirements.monitorCount);
  const passed = cost <= requirements.maxAccessoryBudgetUsd;
  return result(
    'Accessory budget',
    passed,
    `Synthetic demo price snapshot: ${formatCurrency(cost)} for the dock + ${requirements.monitorCount} monitor${requirements.monitorCount === 1 ? '' : 's'}, ` +
    `against the ${formatCurrency(requirements.maxAccessoryBudgetUsd)} maximum budget. These prices are not real seller prices.`,
  );
}

/**
 * Returns one unknown check per unverified user need.
 * Unverified needs are preferences the user stated that the current catalog
 * has no sourced product facts for (e.g. ultrawide aspect ratio, audio
 * switching).  Each one produces a cannot_verify outcome so the buyer is
 * not falsely reassured.
 *
 * @param {object} requirements  Normalised requirements, may include unverifiedNeeds.
 * @returns {Array}  Zero or more unknown check objects.
 */
function checkUnverifiedNeeds(requirements) {
  const needs = requirements.unverifiedNeeds;
  if (!Array.isArray(needs) || needs.length === 0) return [];
  return needs.map((need) =>
    unknown(
      `Requested need: ${need}`,
      `"${need}" was noted in your request but this catalog has no sourced product facts for it. ` +
      `Verify this requirement directly with the manufacturer or retailer before purchase.`,
    ),
  );
}

// ---------------------------------------------------------------------------
// Tradeoffs (deterministic plain-language commentary)
// ---------------------------------------------------------------------------

function describeTradeoffs({ laptop, dock, monitor, requirements, accessoryCostUsd, checks }) {
  const tradeoffs = [];

  const failedChecks = checks.filter((c) => c.status === 'fail');
  for (const c of failedChecks) {
    tradeoffs.push(`Fails: ${c.label} — ${c.explanation}`);
  }

  const unknownChecks = checks.filter((c) => c.status === 'unknown');
  for (const c of unknownChecks) {
    tradeoffs.push(`Cannot verify: ${c.label} — ${c.explanation}`);
  }

  if (failedChecks.length === 0 && unknownChecks.length === 0) {
    // Only add preference-level notes for passing configs.
    if (accessoryCostUsd > requirements.maxAccessoryBudgetUsd * 0.8) {
      tradeoffs.push('This setup uses most of the stated accessory budget (synthetic demo prices).');
    }
    if (monitor.specs.refreshHz === 60 && requirements.minRefreshHz <= 60) {
      tradeoffs.push('This monitor prioritises workspace resolution over high-refresh motion performance.');
    }
    if (dock.specs.requiredHostProtocol === 'thunderbolt4') {
      tradeoffs.push('This dock provides higher display bandwidth and power but requires Thunderbolt 4 on the host laptop.');
    }
    if (laptop.specs.limitation) {
      tradeoffs.push(`Laptop note: ${laptop.specs.limitation}`);
    }
    if (dock.specs.adapterNote) {
      tradeoffs.push(`Dock note: ${dock.specs.adapterNote}`);
    }
  }

  if (tradeoffs.length === 0) {
    tradeoffs.push('No additional tradeoff notes for this configuration.');
  }
  return tradeoffs;
}

// ---------------------------------------------------------------------------
// Helpers for missing-field detection (uses same list as requirements.mjs
// but without importing to keep modules independent)
// ---------------------------------------------------------------------------

const REQUIRED_FIELDS = [
  'laptopId', 'monitorCount', 'minResolution', 'minRefreshHz',
  'maxAccessoryBudgetUsd', 'needsReliableCharging', 'sortPriority',
];

function decideMissingFields(requirements) {
  return REQUIRED_FIELDS.filter((f) => requirements[f] === undefined);
}

// ---------------------------------------------------------------------------
// Low-level helpers
// ---------------------------------------------------------------------------

function result(label, passed, explanation) {
  return { label, status: passed ? 'pass' : 'fail', hardConstraint: true, explanation };
}

function unknown(label, explanation) {
  return { label, status: 'unknown', hardConstraint: true, explanation };
}

function formatProtocol(protocol) {
  const labels = {
    thunderbolt4: 'Thunderbolt 4',
    'usb-c-dp-alt-mode': 'USB-C DisplayPort Alt Mode',
  };
  return labels[protocol] || protocol.replaceAll('-', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatCurrency(value) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value);
}

function uniqueClaims(claims) {
  const seen = new Set();
  return claims.filter((claim) => {
    const key = `${claim.sourceUrl}:${claim.field}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
