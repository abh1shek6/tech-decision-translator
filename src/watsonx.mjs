/**
 * IBM watsonx.ai agentic explanation layer.
 *
 * This module uses watsonx chat with function/tool calling to produce a
 * plain-language explanation of an already-computed deterministic decision.
 *
 * The deterministic compatibility engine (src/compatibility.mjs) is the sole
 * authority for eligible / ineligible / cannot_verify status and costs.
 * This layer only explains; it cannot change those outcomes.
 *
 * WATSONX_API_KEY is loaded from the local .env file and never leaves
 * the server process. It is never logged, returned to the browser, or included
 * in any response payload.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// ---------------------------------------------------------------------------
// Config — loaded once at module evaluation time
// ---------------------------------------------------------------------------

const dirname = path.dirname(fileURLToPath(import.meta.url));
loadDotEnv(path.join(dirname, '..', '.env'));

const WATSONX_API_KEY    = process.env.WATSONX_API_KEY    || '';
const WATSONX_PROJECT_ID = process.env.WATSONX_PROJECT_ID || '4e051970-56f0-415f-9136-7b44e2d7c5b1';
const WATSONX_URL        = process.env.WATSONX_URL        || 'https://us-south.ml.cloud.ibm.com';
const MODEL_ID           = 'ibm/granite-4-h-small';

/** Maximum tool-call rounds before we stop and return what we have. */
const MAX_ROUNDS = 3;

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Returns a plain-language explanation string for a single configuration, or
 * a configuration-needed / provider-failure message string — never throws.
 *
 * @param {{ configurationId: string, decision: object }} params
 *   decision is the full object from evaluateConfiguration()
 */
export async function explainConfiguration({ configurationId, decision }) {
  if (!WATSONX_API_KEY) {
    return (
      'IBM watsonx explanation is not configured. ' +
      'Add WATSONX_API_KEY to your local .env file and restart the server. ' +
      'See .env.example for the other required values.'
    );
  }

  let iamToken;
  try {
    iamToken = await fetchIamToken(WATSONX_API_KEY);
  } catch (error) {
    console.error('[watsonx] IAM token exchange failed:', error.message);
    return (
      'The IBM watsonx service could not be reached right now (IAM token exchange failed). ' +
      'The compatibility result above is still accurate.'
    );
  }

  try {
    return await runAgenticLoop({ iamToken, configurationId, decision });
  } catch (error) {
    console.error('[watsonx] Agentic loop failed:', error.message);
    return (
      'The IBM watsonx service returned an unexpected error. ' +
      'The compatibility result above is still accurate.'
    );
  }
}

// ---------------------------------------------------------------------------
// IAM token exchange
// ---------------------------------------------------------------------------

async function fetchIamToken(apiKey) {
  const response = await fetch('https://iam.cloud.ibm.com/identity/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ibm:params:oauth:grant-type:apikey',
      apikey: apiKey,
    }),
  });
  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`IAM ${response.status}: ${text.slice(0, 200)}`);
  }
  const data = await response.json();
  if (!data.access_token) throw new Error('IAM response missing access_token.');
  return data.access_token;
}

// ---------------------------------------------------------------------------
// Tool definitions (server-side only — never sent to the browser)
// ---------------------------------------------------------------------------

const TOOLS = [
  {
    type: 'function',
    function: {
      name: 'get_decision',
      description:
        'Returns the deterministic compatibility decision (status, accessory cost, and a summary of each check) ' +
        'for the configuration being explained. Call this first.',
      parameters: {
        type: 'object',
        properties: {
          configuration_id: {
            type: 'string',
            description: 'The configuration ID to retrieve the decision for.',
          },
        },
        required: ['configuration_id'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_source_claims',
      description:
        'Returns the official-source evidence claims (field, value, source URL, and summary) ' +
        'for the configuration. Use these to ground your explanation in verified facts.',
      parameters: {
        type: 'object',
        properties: {
          configuration_id: {
            type: 'string',
            description: 'The configuration ID to retrieve source claims for.',
          },
        },
        required: ['configuration_id'],
      },
    },
  },
];

// Valid tool names — guards against model hallucinating tool names
const VALID_TOOL_NAMES = new Set(TOOLS.map((t) => t.function.name));

// ---------------------------------------------------------------------------
// Tool execution (uses the already-computed decision — no re-evaluation)
// ---------------------------------------------------------------------------

function executeTool(name, argsJson, decision) {
  if (!VALID_TOOL_NAMES.has(name)) {
    return JSON.stringify({ error: `Unknown tool: ${name}. Valid tools: ${[...VALID_TOOL_NAMES].join(', ')}.` });
  }

  // Parse and validate that arguments are a plain object (not an array or primitive).
  try {
    const parsed = JSON.parse(argsJson || '{}');
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return JSON.stringify({ error: 'Tool arguments must be a JSON object.' });
    }
  } catch {
    return JSON.stringify({ error: 'Tool arguments were not valid JSON.' });
  }

  if (name === 'get_decision') {
    const { status, accessoryCostUsd, checks, monitorCount, laptop, dock, monitor } = decision;
    return JSON.stringify({
      configurationId: decision.id,
      status,
      accessoryCostUsd,
      laptopName: laptop?.name,
      dockName: dock?.name,
      monitorName: monitor?.name,
      monitorCount,
      checks: (checks || []).map(({ label, status: s, explanation }) => ({ label, status: s, explanation })),
      priceNote: 'Price is a synthetic static demo snapshot — not a live seller price.',
    });
  }

  if (name === 'get_source_claims') {
    return JSON.stringify({
      configurationId: decision.id,
      sourceClaims: (decision.sourceClaims || []).map(({ field, value, sourceUrl, summary, verifiedAt }) => ({
        field, value, sourceUrl, summary, verifiedAt,
      })),
      note: 'These are the only product facts verified in this demo catalog. Do not invent additional facts.',
    });
  }

  return JSON.stringify({ error: 'Tool execution error.' });
}

// ---------------------------------------------------------------------------
// System prompt
// ---------------------------------------------------------------------------

const SYSTEM_PROMPT = `You are a transparent technical advisor integrated into an evidence-first decision-support tool.

Your job is to explain, in plain language, why a specific laptop + dock + monitor configuration was marked eligible, ineligible, or cannot_verify by the deterministic compatibility engine.

Rules you must follow:
1. Use the get_decision tool to retrieve the compatibility decision. Use get_source_claims to retrieve official-source evidence.
2. Explain the outcome in 3–5 sentences of plain language. Mention the specific check that passed, failed, or could not be verified.
3. If a check failed, state clearly what the user would need to change. If cannot_verify, explain what information is missing.
4. Never invent product specifications, prices, or compatibility facts. If a fact is not in the tool results, say you do not have enough information.
5. Prices in the tool results are synthetic demo snapshots, not live prices. Tell the user this if you mention cost.
6. Acknowledge uncertainty when you have it. Do not speculate beyond what the tools return.
7. The user makes the final purchase decision. Do not make the decision for them.
8. Keep the explanation focused and concise — do not include JSON, tables, or markdown formatting.`;

// ---------------------------------------------------------------------------
// Agentic loop
// ---------------------------------------------------------------------------

async function runAgenticLoop({ iamToken, configurationId, decision }) {
  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    {
      role: 'user',
      content: `Please explain the compatibility result for configuration ID: ${configurationId}`,
    },
  ];

  for (let round = 0; round < MAX_ROUNDS; round++) {
    // First round: force a tool call so the model always retrieves facts before
    // producing its explanation. Subsequent rounds: let the model decide.
    const toolChoiceOption = round === 0 ? 'required' : 'auto';
    const response = await callWatsonxChat({ iamToken, messages, toolChoiceOption });

    const message = response?.choices?.[0]?.message;
    if (!message) {
      throw new Error(
        'watsonx chat API returned no choices[0].message. ' +
        'Response shape: ' + JSON.stringify(Object.keys(response || {})),
      );
    }

    const content   = message.content ?? '';
    const toolCalls = Array.isArray(message.tool_calls) ? message.tool_calls : [];

    // If no tool calls, the model has produced its final explanation.
    if (toolCalls.length === 0) {
      if (content.trim()) return content.trim();
      // Message present but empty — nothing useful returned.
      break;
    }

    // Preserve the full assistant message (including tool_calls) in history.
    messages.push({ role: 'assistant', content: content || null, tool_calls: toolCalls });

    // Execute each tool call and append a tool-role response for each.
    for (const tc of toolCalls) {
      const toolName   = tc?.function?.name ?? '';
      const rawArgs    = tc?.function?.arguments;
      const toolCallId = tc?.id ?? `call_${round}_${toolName}`;

      // arguments may arrive as a JSON string or as an already-parsed object.
      let argsJson;
      if (typeof rawArgs === 'string') {
        argsJson = rawArgs;
      } else if (rawArgs !== null && typeof rawArgs === 'object') {
        argsJson = JSON.stringify(rawArgs);
      } else {
        argsJson = '{}';
      }

      const result = executeTool(toolName, argsJson, decision);
      messages.push({
        role: 'tool',
        tool_call_id: toolCallId,
        content: result,
      });
    }
  }

  return (
    'IBM watsonx did not return a usable explanation for this configuration. ' +
    'The compatibility result above is still accurate.'
  );
}

// ---------------------------------------------------------------------------
// watsonx chat API call
// ---------------------------------------------------------------------------

async function callWatsonxChat({ iamToken, messages, toolChoiceOption }) {
  const url = `${WATSONX_URL}/ml/v1/text/chat?version=2024-05-31`;
  const body = {
    model_id: MODEL_ID,
    project_id: WATSONX_PROJECT_ID,
    messages,
    tools: TOOLS,
    // tool_choice_option is IBM's supported field for controlling tool use.
    tool_choice_option: toolChoiceOption,
    max_tokens: 400,
    temperature: 0.1,
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${iamToken}`,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`watsonx ${response.status}: ${text.slice(0, 400)}`);
  }

  return response.json();
}

// ---------------------------------------------------------------------------
// Minimal .env loader — no external dependencies
// ---------------------------------------------------------------------------

function loadDotEnv(filePath) {
  let raw;
  try {
    raw = readFileSync(filePath, 'utf8');
  } catch {
    return; // .env is optional; missing file is not an error
  }
  for (const line of raw.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) continue;
    const key   = trimmed.slice(0, eqIndex).trim();
    const value = trimmed.slice(eqIndex + 1).trim().replace(/^["']|["']$/g, '');
    if (key && !(key in process.env)) {
      process.env[key] = value;
    }
  }
}
