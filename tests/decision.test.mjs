// Run after npm run build: node --test tests/decision.test.mjs
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { LaylaAbortError, LaylaError, LaylaSDK, installLaylaMock } from '../dist/index.js';

// One window for the whole file: the bridge binds its `message` listener to the
// first one it sees, so a per-test window would leave later tests unheard.
globalThis.window = new EventTarget();

let mock;
afterEach(() => {
  mock?.uninstall();
  mock = undefined;
});

/** Installs the mock and records every command the SDK posts. */
function record(options) {
  const messages = [];
  mock = installLaylaMock({ latencyMs: 0, ...options });
  const host = window.ReactNativeWebView;
  const post = host.postMessage.bind(host);
  host.postMessage = (raw) => {
    messages.push(JSON.parse(raw));
    post(raw);
  };
  return messages;
}

// TypeSafe's documented example request for POST /v1/systemone.
const REQUEST = {
  model: 'jev-latest',
  state: 'I was charged twice for my subscription this month. Please refund the extra charge.',
  questions: {
    billing: { type: 'noul', instructions: 'Is this message about billing?' },
    tone: {
      type: 'choice',
      instructions: 'What is the tone of this message?',
      criteria: { angry: 'An upset or hostile message', calm: 'A neutral or polite message' },
    },
    urgency: {
      type: 'score',
      instructions: 'How urgent is this message?',
      criteria: ['Can wait', 'Needs attention this week', 'Needs attention today'],
    },
  },
};

test('getStatus sends get_decision_model_status and resolves with the status', async () => {
  const messages = record();
  const status = await new LaylaSDK().classifier.decision.getStatus();

  assert.deepEqual(status, {
    available: true,
    provider: 'mock',
    local: true,
    max_options: 24,
    max_input_tokens: 1024,
  });
  assert.deepEqual(
    messages.map(({ cmd, data }) => ({ cmd, data })),
    [{ cmd: 'get_decision_model_status', data: null }],
  );
});

test('make sends the System One request unchanged as make_decision', async () => {
  const messages = record();
  await new LaylaSDK().classifier.decision.make(REQUEST);

  assert.deepEqual(
    messages.map(({ cmd, data }) => ({ cmd, data })),
    [{ cmd: 'make_decision', data: REQUEST }],
  );
});

test('the mock answers every question undecided, in the System One shape', async () => {
  record();
  const result = await new LaylaSDK().classifier.decision.make(REQUEST);

  assert.deepEqual(result, {
    model: 'mock',
    answers: {
      billing: { type: 'noul', noul: 0.5 },
      tone: {
        type: 'choice',
        choice: 'angry',
        confidence: 0,
        probabilities: { angry: 0.5, calm: 0.5 },
      },
      urgency: {
        type: 'score',
        score: 1,
        confidence: 0,
        legend: { 0: 'Can wait', 1: 'Needs attention this week', 2: 'Needs attention today' },
        probabilities: { 0: 1 / 3, 1: 1 / 3, 2: 1 / 3 },
      },
    },
    usage: { input_tokens: 0, output_tokens: 0 },
  });
});

test('a custom handler supplies the answers', async () => {
  const seen = [];
  record({
    makeDecision: async (request) => {
      seen.push(request);
      return {
        model: 'thx01',
        answers: { billing: { type: 'noul', noul: 0.98 } },
        usage: { input_tokens: 0, output_tokens: 0 },
      };
    },
  });
  const request = { state: 's', questions: { billing: REQUEST.questions.billing } };
  const result = await new LaylaSDK().classifier.decision.make(request);

  assert.deepEqual(seen, [request]);
  assert.equal(result.model, 'thx01');
  assert.equal(result.answers.billing.noul, 0.98);
});

test('with no decision model installed, getStatus says so and make rejects', async () => {
  record({ decisionModelStatus: { available: false } });
  const decision = new LaylaSDK().classifier.decision;

  assert.equal((await decision.getStatus()).available, false);
  await assert.rejects(
    decision.make(REQUEST),
    (error) => error instanceof LaylaError && /not installed/.test(error.message),
  );
});

test('an aborted decision rejects with LaylaAbortError', async () => {
  record({ latencyMs: 50 });
  const controller = new AbortController();
  const pending = new LaylaSDK().classifier.decision.make(REQUEST, { signal: controller.signal });
  controller.abort();
  await assert.rejects(pending, (error) => error instanceof LaylaAbortError);
});
