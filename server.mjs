import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { catalog, publicCatalog } from './src/catalog.mjs';
import { enumerateConfigurations, evaluateConfiguration } from './src/compatibility.mjs';
import {
  buildLaptopClarificationOptions,
  getClarifyingQuestions,
  getMissingFields,
  getNextClarifyingQuestion,
  isComplete,
  mergeRequirementInputs,
  normalizeRequirements,
} from './src/requirements.mjs';
import { explainConfiguration, phraseClarifyingQuestion } from './src/watsonx.mjs';

const dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDirectory = path.join(dirname, 'public');
const port = Number(process.env.PORT || 4173);
const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
};

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);

    if (request.method === 'GET' && url.pathname === '/api/catalog') {
      return sendJson(response, 200, publicCatalog());
    }

    if (request.method === 'POST' && url.pathname === '/api/recommend') {
      const body = await readJson(request);

      // Explicit guided controls take priority; blank controls do not erase
      // values extracted from the description.
      const { inferred, unverifiedNeeds, requirements } = mergeRequirementInputs(body);

      // --- Clarification gate: no results before all fields are set. ---
      const nextQuestionDefinition = getNextClarifyingQuestion(requirements);
      if (nextQuestionDefinition) {
        let nextQuestionRaw = nextQuestionDefinition;
        // For the laptopId question, populate options from the current catalog
        // so the browser renders clickable buttons instead of a free-text field.
        if (nextQuestionDefinition.field === 'laptopId') {
          const { options, values } = buildLaptopClarificationOptions(catalog.laptops);
          // Clone the shared question definition; do not mutate the exported
          // CLARIFICATION_QUESTIONS metadata across requests.
          nextQuestionRaw = { ...nextQuestionDefinition, options, values };
        }
        // watsonx may rephrase the question in plain language for a tech buyer.
        // If unavailable or phrasing fails, the deterministic text is used.
        const nextQuestion = await phraseClarifyingQuestion(nextQuestionRaw);
        return sendJson(response, 200, {
          needsClarification: true,
          requirements,
          nextQuestion,
          remainingQuestions: getMissingFields(requirements).length,
          clarifyingQuestions: getClarifyingQuestions(requirements),
          unverifiedNeeds: unverifiedNeeds || [],
          results: [],
          eligible: [],
          cannotVerify: [],
          ineligible: [],
        });
      }

      const decision = enumerateConfigurations({ catalog, requirements });
      return sendJson(response, 200, {
        needsClarification: false,
        requirements,
        inferredFromDescription: inferred,
        unverifiedNeeds: unverifiedNeeds || [],
        clarifyingQuestions: [],
        ...decision,
      });
    }

    if (request.method === 'POST' && url.pathname === '/api/explain') {
      const body = await readJson(request);
      const { configurationId, requirements: clientRequirements } = body;
      if (typeof configurationId !== 'string' || !configurationId) {
        return sendJson(response, 400, { error: 'configurationId is required.' });
      }
      if (!clientRequirements || typeof clientRequirements !== 'object') {
        return sendJson(response, 400, { error: 'requirements object is required.' });
      }

      // Resolve catalog items from the config ID.
      const [laptopId, dockId, monitorId] = configurationId.split(':');
      const laptop  = catalog.laptops.find((item) => item.id === laptopId);
      const dock    = catalog.docks.find((item) => item.id === dockId);
      const monitor = catalog.monitors.find((item) => item.id === monitorId);

      if (!laptop || !dock || !monitor) {
        return sendJson(response, 400, { error: 'Configuration ID references unknown catalog items.' });
      }

      // Re-normalise the requirements sent by the client.
      const requirements = normalizeRequirements(clientRequirements);

      // All fields must be present for a valid explain request.
      if (!isComplete(requirements)) {
        return sendJson(response, 400, {
          error: 'Requirements are incomplete — an explain request requires all decision-critical fields.',
        });
      }

      const decision = evaluateConfiguration({ laptop, dock, monitor, requirements });

      // Guard: the config ID the client sent must match what the engine computed.
      if (configurationId !== decision.id) {
        return sendJson(response, 400, {
          error: `configurationId "${configurationId}" does not match the resolved decision ID "${decision.id}".`,
        });
      }

      const { explanation, retrievedClaims } = await explainConfiguration({ configurationId, decision });
      return sendJson(response, 200, { configurationId, explanation, retrievedClaims });
    }

    if (request.method === 'GET') {
      return serveStaticFile(url.pathname, response);
    }

    return sendJson(response, 404, { error: 'Route not found.' });
  } catch (error) {
    console.error(error);
    const status = error.message === 'Invalid JSON request body.' ? 400 : 500;
    return sendJson(response, status, { error: status === 400 ? error.message : 'Unexpected server error.' });
  }
});

server.listen(port, () => {
  console.log(`Tech Product Advisor is running at http://localhost:${port}`);
});

async function serveStaticFile(pathname, response) {
  const requestedPath = pathname === '/' ? '/index.html' : pathname;
  const safePath = path.normalize(requestedPath).replace(/^([.][.][/\\])+/, '');
  const filePath = path.join(publicDirectory, safePath);

  if (!filePath.startsWith(publicDirectory)) {
    return sendJson(response, 403, { error: 'Forbidden.' });
  }

  try {
    const content = await readFile(filePath);
    const extension = path.extname(filePath);
    response.writeHead(200, {
      'Content-Type': mimeTypes[extension] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    response.end(content);
  } catch {
    sendJson(response, 404, { error: 'File not found.' });
  }
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let raw = '';
    request.setEncoding('utf8');
    request.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 100_000) {
        request.destroy();
        reject(new Error('Request body is too large.'));
      }
    });
    request.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON request body.'));
      }
    });
    request.on('error', reject);
  });
}

function sendJson(response, status, payload) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(payload));
}
