/**
 * IBM watsonx.ai layer — explanation and clarification phrasing.
 *
 * Exports:
 *   explainConfiguration  — agentic explanation of a deterministic decision.
 *   phraseClarifyingQuestion — rephrase a deterministic clarification question.
 *
 * The deterministic compatibility engine (src/compatibility.mjs) is the sole
 * authority for eligible / ineligible / cannot_verify status and sort order.
 * watsonx.ai only explains and rephrases; it cannot change those outcomes.
 *
 * phraseClarifyingQuestion constraints (enforced by system prompt):
 *   - The model may only rephrase the provided question in plain language.
 *   - It must NOT answer the question, infer a value, or suggest a default.
 *   - It must NOT set or imply any requirement field.
 *   - Choice labels and machine values remain outside the model's control.
 *   - If the rephrased text cannot be validated (not one concise question or
 *     it appears to recommend an answer), the deterministic fallback is used.
 *
 * WATSONX_API_KEY is loaded from the local .env file and never leaves
 * the server process. It is never logged, returned to the browser, or included
 * in any response payload.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { retrieveClaims } from './retrieval.mjs';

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
 * Returns a rephrased version of a deterministic clarification question,
 * phrased by IBM watsonx.ai in plain language for a tech buyer.
 *
 * Strictly enforced constraints (see PHRASE_SYSTEM_PROMPT):
 *  - The model may ONLY rephrase the question. It must NOT answer it.
 *  - It must NOT infer, suggest, or imply any value for the missing field.
 *  - If watsonx is unavailable or the rephrased text fails validation,
 *    the original deterministic question text is returned unchanged.
 *
 * @param {{ field: string, question: string, options: string[], values: string[] }} clarifyingQuestion
 * @returns {Promise<{ field: string, question: string, options: string[], values: string[], phrasingSource: 'watsonx'|'deterministic' }>}
 */
export async function phraseClarifyingQuestion(clarifyingQuestion) {
  // Always preserve field / options / values — only the question text may change.
  const fallback = { ...clarifyingQuestion, phrasingSource: 'deterministic' };

  if (!WATSONX_API_KEY) return fallback;

  let iamToken;
  try {
    iamToken = await fetchIamToken(WATSONX_API_KEY);
  } catch (error) {
    console.error('[watsonx:phrase] IAM token exchange failed:', error.message);
    return fallback;
  }

  try {
    const messages = [
      { role: 'system', content: PHRASE_SYSTEM_PROMPT },
      {
        role: 'user',
        content:
          `Rephrase this neutral tech-product question in plain, friendly language. ` +
          `Ask for the same missing detail. Do not answer it, recommend an option, ` +
          `give an example value, or introduce choices. The interface presents ` +
          `the allowed choices separately. Return one question only, ending in a question mark.\n\n` +
          `Question: ${clarifyingQuestion.question}`,
      },
    ];

    const response = await callWatsonxChat({
      iamToken,
      messages,
      allowedTools: [],
      toolChoiceOption: 'none',
    });

    const content = response?.choices?.[0]?.message?.content ?? '';
    const rephrased = content.trim();

    if (!isSafeClarifyingRephrase(clarifyingQuestion, rephrased)) {
      console.error('[watsonx:phrase] Rephrased text failed question-only validation.');
      return fallback;
    }

    return { ...clarifyingQuestion, question: rephrased, phrasingSource: 'watsonx' };
  } catch (error) {
    console.error('[watsonx:phrase] Phrasing call failed:', error.message);
    return fallback;
  }
}

/**
 * Accept only a single concise question. Structured choices and values stay
 * with the deterministic intake; the model receives no choice labels or
 * machine values and cannot submit an answer.
 */
export function isSafeClarifyingRephrase(clarifyingQuestion, text) {
  if (typeof text !== 'string') return false;
  const question = text.trim();
  if (question.length < 10 || question.length > 220) return false;
  if (/[\r\n]/.test(question) || !/^\s*[^?]+\?\s*$/.test(question)) return false;

  const normalizedQuestion = question.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  if (/[.!]/.test(question)) return false;
  const exactOption = (clarifyingQuestion.options || []).some((option) => {
    const normalizedOption = option.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    return normalizedQuestion === normalizedOption;
  });
  if (exactOption) return false;

  // These are answer-like statements, rather than neutral questions. Keep the
  // blocklist small so ordinary language such as “what should I prioritize?”
  // is not mistaken for a recommendation.
  return !/\b(?:i recommend|i suggest|you should choose|the best option is|the default is|i would pick)\b/i.test(question);
}

/** System prompt for the clarification-phrasing call. */
const PHRASE_SYSTEM_PROMPT = `You are a technology product advisor helping to phrase a clarifying question.

Your only job is to rephrase the question you are given in plain, friendly language suitable for someone comparing technology products. You must follow these rules strictly:

1. You may ONLY rephrase the question. Do NOT answer it.
2. Do NOT suggest, imply, infer, or state any value for the missing field.
3. Do NOT suggest a default, a recommendation, or what the user should choose.
4. Do not add examples, answer options, or product-specific facts.
5. Return one short question ending with a question mark. Do not add a preamble or explanation.

If you cannot rephrase without implying an answer, return the original question unchanged.`;

/**
 * Returns { explanation: string, retrievedClaims: Claim[] } for a single
 * configuration.  Never throws — explanation carries the error message on
 * failure, retrievedClaims is [] when the loop never called search_source_claims.
 *
 * retrievedClaims is the de-duplicated union of claims from every
 * search_source_claims tool call made inside the agentic loop, capped at 4.
 * De-duplication uses the same sourceUrl:field key as the catalog layer.
 *
 * @param {{ configurationId: string, decision: object }} params
 *   decision is the full object from evaluateConfiguration()
 */
export async function explainConfiguration({ configurationId, decision }) {
  if (!WATSONX_API_KEY) {
    return {
      explanation:
        'IBM watsonx explanation is not configured. ' +
        'Add WATSONX_API_KEY to your local .env file and restart the server. ' +
        'See .env.example for the other required values.',
      retrievedClaims: [],
    };
  }

  let iamToken;
  try {
    iamToken = await fetchIamToken(WATSONX_API_KEY);
  } catch (error) {
    console.error('[watsonx] IAM token exchange failed:', error.message);
    return {
      explanation:
        'The IBM watsonx service could not be reached right now (IAM token exchange failed). ' +
        'The compatibility result above is still accurate.',
      retrievedClaims: [],
    };
  }

  try {
    return await runAgenticLoop({ iamToken, configurationId, decision });
  } catch (error) {
    console.error('[watsonx] Agentic loop failed:', error.message);
    return {
      explanation:
        'The IBM watsonx service returned an unexpected error. ' +
        'The compatibility result above is still accurate.',
      retrievedClaims: [],
    };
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
      name: 'search_source_claims',
      description:
        'Searches the official-source evidence claims for the configuration and returns ' +
        'the most relevant ones (up to 4). Pass a short query describing what you need ' +
        'evidence for (e.g. "charging power delivery", "external display limit", ' +
        '"host connection protocol"). Use these claims to ground your explanation in verified facts.',
      parameters: {
        type: 'object',
        properties: {
          configuration_id: {
            type: 'string',
            description: 'The configuration ID to search source claims for.',
          },
          query: {
            type: 'string',
            description:
              'Short free-text query describing which aspect of the configuration ' +
              'you need evidence for (e.g. "96W charging", "dual display", "Thunderbolt 4").',
          },
        },
        required: ['configuration_id', 'query'],
      },
    },
  },
];

// Per-round tool subsets used to enforce the retrieval sequence.
// Round 0: decision only  — model must call get_decision.
// Round 1: retrieval only — model must call search_source_claims.
// Round 2: both tools     — model is expected to produce its final text.
const TOOLS_DECISION_ONLY  = [TOOLS[0]];
const TOOLS_RETRIEVAL_ONLY = [TOOLS[1]];
const TOOLS_ALL            = TOOLS;

// Valid tool names — guards against model hallucinating tool names
const VALID_TOOL_NAMES = new Set(TOOLS.map((t) => t.function.name));

// ---------------------------------------------------------------------------
// Tool execution (uses the already-computed decision — no re-evaluation)
// claimsCollector is mutated in-place so the loop accumulates unique claims
// across every search_source_claims call made during the agentic session.
// ---------------------------------------------------------------------------

function executeTool(name, argsJson, decision, claimsCollector) {
  if (!VALID_TOOL_NAMES.has(name)) {
    return JSON.stringify({ error: `Unknown tool: ${name}. Valid tools: ${[...VALID_TOOL_NAMES].join(', ')}.` });
  }

  let args;
  try {
    const parsed = JSON.parse(argsJson || '{}');
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return JSON.stringify({ error: 'Tool arguments must be a JSON object.' });
    }
    args = parsed;
  } catch {
    return JSON.stringify({ error: 'Tool arguments were not valid JSON.' });
  }

  if (name === 'get_decision') {
    // configuration_id is required and must match the decision in scope.
    if (!args.configuration_id) {
      return JSON.stringify({ error: 'configuration_id is required for get_decision.' });
    }
    if (args.configuration_id !== decision.id) {
      return JSON.stringify({
        error: `configuration_id "${args.configuration_id}" does not match the active decision "${decision.id}".`,
      });
    }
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

  if (name === 'search_source_claims') {
    // configuration_id is required and must match the decision in scope.
    if (!args.configuration_id) {
      return JSON.stringify({ error: 'configuration_id is required for search_source_claims.' });
    }
    if (args.configuration_id !== decision.id) {
      return JSON.stringify({
        error: `configuration_id "${args.configuration_id}" does not match the active decision "${decision.id}".`,
      });
    }
    const query = typeof args.query === 'string' ? args.query : '';
    const claims = retrieveClaims(decision, query);

    // Accumulate unique claims across all search_source_claims calls in this
    // session. De-duplication key: sourceUrl:field (same as catalog uniqueClaims).
    // The final set is capped at 4 when the loop returns.
    for (const claim of claims) {
      const key = `${claim.sourceUrl}:${claim.field}`;
      if (!claimsCollector.seen.has(key)) {
        claimsCollector.seen.add(key);
        claimsCollector.claims.push(claim);
      }
    }

    return JSON.stringify({
      configurationId: decision.id,
      query,
      sourceClaims: claims,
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
1. Use the get_decision tool to retrieve the compatibility decision. Use search_source_claims with a focused query (e.g. "charging power", "display outputs", "host protocol") to retrieve the official-source evidence most relevant to the checks you need to explain.
2. Explain the outcome in 3–5 sentences of plain language. Mention the specific check that passed, failed, or could not be verified.
3. If a check failed, state clearly what the user would need to change. If cannot_verify, explain what information is missing.
4. Never invent product specifications, prices, or compatibility facts. If a fact is not in the tool results, say you do not have enough information.
5. Prices in the tool results are synthetic demo snapshots, not live prices. Tell the user this if you mention cost.
6. Acknowledge uncertainty when you have it. Do not speculate beyond what the tools return.
7. The user makes the final purchase decision. Do not make the decision for them.
8. Keep the explanation focused and concise — do not include JSON, tables, or markdown formatting.`;

// ---------------------------------------------------------------------------
// Agentic loop
//
// Enforced tool sequence across up to MAX_ROUNDS (3) rounds:
//
//   Round 0 — expose get_decision only, require a tool call.
//             If the model skips the call, fail immediately.
//   Round 1 — expose search_source_claims only, require a tool call.
//             Guarantees retrieval happens before the explanation.
//             If the model skips the call, fail immediately.
//   Round 2 — expose both tools, let the model produce final text (auto).
//             If it fires another tool call we execute it and fall through
//             to the fallback message rather than fabricating an answer.
// ---------------------------------------------------------------------------

async function runAgenticLoop({ iamToken, configurationId, decision }) {
  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    {
      role: 'user',
      content: `Please explain the compatibility result for configuration ID: ${configurationId}`,
    },
  ];

  // Mutable collector: accumulates unique claims across all search_source_claims
  // calls in this session. Using an object so executeTool can mutate by reference.
  // seen: de-duplication set (sourceUrl:field); claims: ordered unique list.
  const claimsCollector = { seen: new Set(), claims: [] };

  // Per-round configuration: which tools to expose and whether a tool call
  // is mandatory (required) or optional (auto).
  const roundConfig = [
    { allowedTools: TOOLS_DECISION_ONLY,  toolChoiceOption: 'required' },
    { allowedTools: TOOLS_RETRIEVAL_ONLY, toolChoiceOption: 'required' },
    { allowedTools: TOOLS_ALL,            toolChoiceOption: 'auto'     },
  ];

  for (let round = 0; round < MAX_ROUNDS; round++) {
    const { allowedTools, toolChoiceOption } = roundConfig[round];
    const response = await callWatsonxChat({ iamToken, messages, allowedTools, toolChoiceOption });

    const message = response?.choices?.[0]?.message;
    if (!message) {
      throw new Error(
        'watsonx chat API returned no choices[0].message. ' +
        'Response shape: ' + JSON.stringify(Object.keys(response || {})),
      );
    }

    const content   = message.content ?? '';
    const toolCalls = Array.isArray(message.tool_calls) ? message.tool_calls : [];

    if (toolCalls.length === 0) {
      // Rounds 0 and 1 required a tool call — the model skipped it.
      // Return the fallback rather than presenting an unsupported answer.
      if (toolChoiceOption === 'required') {
        console.error(`[watsonx] Round ${round}: model did not call a required tool.`);
        return {
          explanation:
            'IBM watsonx did not retrieve the required evidence for this configuration. ' +
            'The compatibility result above is still accurate.',
          retrievedClaims: claimsCollector.claims,
        };
      }

      // Round 2 (auto): no tool call means the model produced its final answer.
      if (content.trim()) {
        return { explanation: content.trim(), retrievedClaims: claimsCollector.claims };
      }

      // Empty content on the final round — nothing useful returned.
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

      const result = executeTool(toolName, argsJson, decision, claimsCollector);
      messages.push({
        role: 'tool',
        tool_call_id: toolCallId,
        content: result,
      });
    }
  }

  return {
    explanation:
      'IBM watsonx did not return a usable explanation for this configuration. ' +
      'The compatibility result above is still accurate.',
    retrievedClaims: claimsCollector.claims,
  };
}

// ---------------------------------------------------------------------------
// watsonx chat API call
// ---------------------------------------------------------------------------

async function callWatsonxChat({ iamToken, messages, allowedTools, toolChoiceOption }) {
  const url = `${WATSONX_URL}/ml/v1/text/chat?version=2024-05-31`;
  // The watsonx API rejects an empty tools array — omit tools/tool_choice_option
  // entirely when no tools are needed (e.g. the phrasing call).
  const body = {
    model_id: MODEL_ID,
    project_id: WATSONX_PROJECT_ID,
    messages,
    max_tokens: 400,
    temperature: 0.1,
  };
  if (allowedTools && allowedTools.length > 0) {
    body.tools = allowedTools;
    body.tool_choice_option = toolChoiceOption;
  }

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
