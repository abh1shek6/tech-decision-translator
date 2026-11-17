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

export function normalizeRequirements(input = {}) {
  const requestedResolution = RESOLUTION_RANK[input.minResolution]
    ? input.minResolution
    : 'qhd';
  const monitorCount = clampInt(input.monitorCount, 1, 2, 1);
  const minRefreshHz = clampInt(input.minRefreshHz, 60, 240, 60);
  const maxAccessoryBudgetUsd = clampInt(input.maxAccessoryBudgetUsd, 100, 3000, 1000);

  return {
    laptopId: typeof input.laptopId === 'string' ? input.laptopId : '',
    monitorCount,
    minResolution: requestedResolution,
    minRefreshHz,
    maxAccessoryBudgetUsd,
    needsReliableCharging: input.needsReliableCharging !== false,
    description: cleanText(input.description),
  };
}

export function inferRequirementsFromText(description, existing = {}) {
  const text = cleanText(description).toLowerCase();
  const inferred = {};

  if (/\b(two|2|dual)\b.*\b(monitors?|displays?|screens?)\b|\bdual[- ]?(monitor|display|screen)/.test(text)) {
    inferred.monitorCount = 2;
  } else if (/\b(one|1|single)\b.*\b(monitors?|displays?|screens?)\b/.test(text)) {
    inferred.monitorCount = 1;
  }

  if (/\b4k\b|\b2160p\b|\bultra hd\b/.test(text)) {
    inferred.minResolution = '4k';
  } else if (/\b1440p\b|\bqhd\b|\b2k\b/.test(text)) {
    inferred.minResolution = 'qhd';
  } else if (/\b1080p\b|\bfhd\b|\bfull hd\b/.test(text)) {
    inferred.minResolution = 'fhd';
  }

  const refreshMatch = text.match(/\b(60|75|100|120|144|165|240)\s?(?:hz|hertz)\b/);
  if (refreshMatch) {
    inferred.minRefreshHz = Number(refreshMatch[1]);
  }

  const moneyMatch = text.match(/(?:\$|usd\s?)(\d{2,4})\b/);
  if (moneyMatch) {
    inferred.maxAccessoryBudgetUsd = Number(moneyMatch[1]);
  }

  const requirements = normalizeRequirements({
    ...existing,
    ...inferred,
    description,
  });

  return { inferred, requirements };
}

export function getClarifyingQuestions(requirements) {
  const questions = [];

  if (!requirements.laptopId) {
    questions.push('Which laptop from the supported demo catalog are you connecting to the setup?');
  }
  if (!requirements.description) {
    questions.push('What will you use the setup for, and what matters most to you?');
  }
  if (requirements.monitorCount > 1 && requirements.minResolution === '4k') {
    questions.push('Two 4K displays are demanding. Is 60 Hz sufficient for your work, or is a higher refresh rate essential?');
  }

  return questions;
}

export function getResolutionRank(resolution) {
  return RESOLUTION_RANK[resolution] ?? 0;
}

function clampInt(value, min, max, fallback) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  return Math.min(max, Math.max(min, Math.round(numeric)));
}

function cleanText(value) {
  return typeof value === 'string' ? value.trim().slice(0, 1200) : '';
}
