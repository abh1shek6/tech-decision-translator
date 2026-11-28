import test from 'node:test';
import assert from 'node:assert/strict';

import { isSafeClarifyingRephrase } from '../src/watsonx.mjs';

const question = {
  field: 'sortPriority',
  question: 'Which comparison criterion should appear first in the eligible results?',
  options: ['Lowest cost first', 'Best display first', 'Balanced (cost + display)'],
  values: ['cost', 'display', 'balanced'],
};

test('accepts a concise neutral clarification question', () => {
  assert.equal(
    isSafeClarifyingRephrase(question, 'What comparison priority would you like to use?'),
    true,
  );
});

test('rejects a bare answer option', () => {
  assert.equal(isSafeClarifyingRephrase(question, 'Lowest cost first'), false);
});

test('rejects a recommendation presented as a question', () => {
  assert.equal(isSafeClarifyingRephrase(question, 'I recommend the lowest cost option?'), false);
});

test('rejects multiple sentences and multiline output', () => {
  assert.equal(isSafeClarifyingRephrase(question, 'Which priority matters? Choose one.'), false);
  assert.equal(isSafeClarifyingRephrase(question, 'Which priority matters?\nThanks?'), false);
  assert.equal(isSafeClarifyingRephrase(question, 'Which priority matters. What do you want?'), false);
});
