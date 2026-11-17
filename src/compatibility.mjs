import { getResolutionRank, resolutionLabels } from './requirements.mjs';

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

  return {
    id: `${laptop.id}:${dock.id}:${monitor.id}:${requirements.monitorCount}`,
    status,
    laptop,
    dock,
    monitor,
    monitorCount: requirements.monitorCount,
    accessoryCostUsd,
    checks,
    sourceClaims,
    tradeoffs: describeTradeoffs({ laptop, dock, monitor, requirements, accessoryCostUsd }),
  };
}

export function enumerateConfigurations({ catalog, requirements }) {
  const laptop = catalog.laptops.find((item) => item.id === requirements.laptopId);
  if (!laptop) {
    return {
      error: 'The selected laptop is not in the supported demo catalog.',
      results: [],
    };
  }

  const results = [];
  for (const dock of catalog.docks) {
    for (const monitor of catalog.monitors) {
      results.push(evaluateConfiguration({ laptop, dock, monitor, requirements }));
    }
  }

  const weight = { eligible: 0, cannot_verify: 1, ineligible: 2 };
  results.sort((a, b) => weight[a.status] - weight[b.status] || a.accessoryCostUsd - b.accessoryCostUsd);

  return { laptop, results };
}

function checkHostProtocol(laptop, dock) {
  const required = dock.specs.requiredHostProtocol;
  const supported = laptop.specs.hostProtocols;
  if (!required || !Array.isArray(supported)) {
    return unknown('Host connection', 'The demo catalog lacks a verified host-protocol field.');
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
    return unknown('Operating system', 'The demo catalog lacks a verified operating-system field.');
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
    return unknown('Laptop display capacity', 'The demo catalog lacks a verified external-display limit for this laptop.');
  }
  const passed = capacity >= requirements.monitorCount;
  return result(
    'Laptop display capacity',
    passed,
    `${laptop.name} is verified for up to ${capacity} external display${capacity === 1 ? '' : 's'} in this demo catalog; you requested ${requirements.monitorCount}.`,
  );
}

function checkDockDisplayCapacity(dock, requirements) {
  const capacity = dock.specs.maxExternalDisplays;
  if (!Number.isFinite(capacity)) {
    return unknown('Dock display capacity', 'The demo catalog lacks a verified external-display limit for this dock.');
  }
  const passed = capacity >= requirements.monitorCount;
  return result(
    'Dock display capacity',
    passed,
    `${dock.name} is verified for up to ${capacity} external display${capacity === 1 ? '' : 's'}; you requested ${requirements.monitorCount}.`,
  );
}

function checkDisplayQuality(dock, monitor, requirements) {
  const dockResolution = getResolutionRank(dock.specs.maxResolutionPerDisplay);
  const monitorResolution = getResolutionRank(monitor.specs.resolutionTier);
  const requestedResolution = getResolutionRank(requirements.minResolution);
  const dockRefresh = dock.specs.maxRefreshHz;
  const monitorRefresh = monitor.specs.refreshHz;

  if (!dockResolution || !monitorResolution || !Number.isFinite(dockRefresh) || !Number.isFinite(monitorRefresh)) {
    return unknown('Display quality', 'The demo catalog lacks a verified resolution or refresh-rate field.');
  }

  const passed = dockResolution >= requestedResolution
    && monitorResolution >= requestedResolution
    && dockRefresh >= requirements.minRefreshHz
    && monitorRefresh >= requirements.minRefreshHz;

  return result(
    'Display quality',
    passed,
    `Requested: ${resolutionLabels[requirements.minResolution]} at ${requirements.minRefreshHz} Hz. ${dock.name} supports up to ${resolutionLabels[dock.specs.maxResolutionPerDisplay]} at ${dockRefresh} Hz per display; ${monitor.name} is ${resolutionLabels[monitor.specs.resolutionTier]} at ${monitorRefresh} Hz.`,
  );
}

function checkMonitorInput(dock, monitor) {
  const dockOutputs = dock.specs.displayOutputs;
  const monitorInputs = monitor.specs.inputs;
  if (!Array.isArray(dockOutputs) || !Array.isArray(monitorInputs)) {
    return unknown('Display connection', 'The demo catalog lacks a verified monitor-input or dock-output field.');
  }
  const common = dockOutputs.find((output) => monitorInputs.includes(output));
  return result(
    'Display connection',
    Boolean(common),
    common
      ? `${dock.name} and ${monitor.name} share a ${common} display connection.`
      : `${dock.name} has no verified display output that matches ${monitor.name}'s listed inputs.`,
  );
}

function checkPowerDelivery(laptop, dock, requirements) {
  if (!requirements.needsReliableCharging) {
    return result('Laptop charging', true, 'You marked continuous charging as optional for this decision.');
  }
  const required = laptop.specs.preferredDockPowerW;
  const offered = dock.specs.powerDeliveryW;
  if (!Number.isFinite(required) || !Number.isFinite(offered)) {
    return unknown('Laptop charging', 'The demo catalog lacks a verified charging-power field.');
  }
  const passed = offered >= required;
  return result(
    'Laptop charging',
    passed,
    `${laptop.name} uses a ${required} W preferred dock-power threshold for this demo; ${dock.name} provides up to ${offered} W to the host.`,
  );
}

function checkBudget(dock, monitor, requirements) {
  const cost = dock.priceSnapshotUsd + (monitor.priceSnapshotUsd * requirements.monitorCount);
  const passed = cost <= requirements.maxAccessoryBudgetUsd;
  return result(
    'Static accessory budget',
    passed,
    `Demo price snapshot: ${formatCurrency(cost)} for the dock plus ${requirements.monitorCount} monitor${requirements.monitorCount === 1 ? '' : 's'}, against your ${formatCurrency(requirements.maxAccessoryBudgetUsd)} budget. This is not a live price.`,
  );
}

function describeTradeoffs({ dock, monitor, requirements, accessoryCostUsd }) {
  const tradeoffs = [];
  if (accessoryCostUsd > requirements.maxAccessoryBudgetUsd * 0.8) {
    tradeoffs.push('This setup uses most of the stated accessory budget.');
  }
  if (monitor.specs.refreshHz === 60 && requirements.minRefreshHz <= 60) {
    tradeoffs.push('This monitor prioritizes workspace resolution over high-refresh motion performance.');
  }
  if (dock.specs.requiredHostProtocol === 'thunderbolt4') {
    tradeoffs.push('This dock offers higher display capacity but requires Thunderbolt 4 support from the host laptop.');
  }
  if (tradeoffs.length === 0) {
    tradeoffs.push('No additional tradeoff was generated from the selected demo requirements.');
  }
  return tradeoffs;
}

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
