// Run after npm run build: node --test tests/agents.test.mjs
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import {
  Agents,
  LaylaAbortError,
  LaylaError,
  LaylaSDK,
  installLaylaMock,
} from '../dist/index.js';

globalThis.window = new EventTarget();
let mock;
afterEach(() => {
  mock?.uninstall();
  mock = undefined;
  delete window.ReactNativeWebView;
});
const reply = (request, event, data) =>
  window.dispatchEvent(
    new MessageEvent('message', {
      data: JSON.stringify({ id: request.id, event, data }),
    }),
  );
const result = {
  run_id: 'run-1',
  agent_id: 'summarise',
  agent_name: 'Summarise',
  output: 'Short.',
  error: null,
  img_path: null,
};
const progress = {
  run_id: 'run-1',
  agent_id: 'summarise',
  agent_name: 'Summarise',
  type: 'tool_started',
  tool_index: 0,
  tool_id: 'llm',
  tool_name: 'LLM',
  status: 'Thinking',
  error: null,
};

test('exposes the resource on the client', () => {
  assert.ok(new LaylaSDK().agents instanceof Agents);
});

test(
  'sends an agent id with input and params, relays progress and resolves the result',
  { timeout: 2000 },
  async () => {
    const sent = [];
    const seen = [];
    window.ReactNativeWebView = {
      postMessage(raw) {
        const request = JSON.parse(raw);
        sent.push(request);
        reply(request, 'on_run_agent_progress', progress);
        reply(request, 'on_run_agent_response', result);
      },
    };
    const run = await new Agents().run('summarise', {
      input: 'A long text',
      params: { length: 'short' },
      onProgress: (value) => seen.push(value),
    });
    assert.equal(sent[0].cmd, 'run_agent');
    assert.deepEqual(sent[0].data, {
      agent_id: 'summarise',
      input: 'A long text',
      params: { length: 'short' },
    });
    assert.deepEqual(seen, [progress]);
    assert.deepEqual(run, result);
  },
);

test('sends a whole agent definition as agent', { timeout: 2000 }, async () => {
  const sent = [];
  window.ReactNativeWebView = {
    postMessage(raw) {
      const request = JSON.parse(raw);
      sent.push(request);
      reply(request, 'on_run_agent_response', result);
    },
  };
  const definition = { id: 'inline', name: 'Inline', tools: [] };
  await new Agents().run(definition);
  assert.deepEqual(sent[0].data, { agent: definition });
});

test('resolves a run whose tool failed, with error set', { timeout: 2000 }, async () => {
  const failed = { ...result, output: 'Page not found', error: 'Fetch failed' };
  window.ReactNativeWebView = {
    postMessage: (raw) => reply(JSON.parse(raw), 'on_run_agent_response', failed),
  };
  assert.deepEqual(await new Agents().run('summarise'), failed);
});

test('rejects with the host error when the agent cannot run', { timeout: 2000 }, async () => {
  window.ReactNativeWebView = {
    postMessage: (raw) =>
      reply(JSON.parse(raw), 'on_error', { message: 'Agents cannot be run from here.' }),
  };
  await assert.rejects(
    new Agents().run('summarise'),
    (error) => error instanceof LaylaError && error.message === 'Agents cannot be run from here.',
  );
});

test('rejects an empty id or a non-object definition without sending', async () => {
  const sent = [];
  window.ReactNativeWebView = { postMessage: (raw) => sent.push(raw) };
  const agents = new Agents();
  await assert.rejects(agents.run('  '), LaylaError);
  await assert.rejects(agents.run(null), LaylaError);
  await assert.rejects(agents.run([]), LaylaError);
  assert.equal(sent.length, 0);
});

test(
  'aborting rejects locally and the next run waits for the host to end the first',
  { timeout: 2000 },
  async () => {
    const sent = [];
    window.ReactNativeWebView = { postMessage: (raw) => sent.push(JSON.parse(raw)) };
    const agents = new Agents();
    const controller = new AbortController();
    const first = agents.run('first', { signal: controller.signal });
    const second = agents.run('second');
    assert.equal(sent.length, 1);
    controller.abort();
    await assert.rejects(first, LaylaAbortError);
    assert.equal(sent.length, 1);
    reply(sent[0], 'on_run_agent_response', { ...result, agent_id: 'first' });
    assert.equal(sent.length, 2);
    assert.equal(sent[1].data.agent_id, 'second');
    reply(sent[1], 'on_run_agent_response', result);
    assert.deepEqual(await second, result);
  },
);

test('an already aborted signal never sends the request', async () => {
  const sent = [];
  window.ReactNativeWebView = { postMessage: (raw) => sent.push(raw) };
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(new Agents().run('summarise', { signal: controller.signal }), LaylaAbortError);
  assert.equal(sent.length, 0);
});

test('the default mock echoes the input through one tool', { timeout: 2000 }, async () => {
  mock = installLaylaMock({ latencyMs: 0 });
  const seen = [];
  const run = await new Agents().run('echo-agent', {
    input: 'hello',
    onProgress: (value) => seen.push(value.type),
  });
  assert.equal(run.output, 'hello');
  assert.equal(run.error, null);
  assert.deepEqual(seen, ['agent_started', 'tool_started', 'tool_finished']);
});

test('a custom mock runner receives the wire payload', { timeout: 2000 }, async () => {
  const calls = [];
  mock = installLaylaMock({
    latencyMs: 0,
    runAgent: (request, reportProgress) => {
      calls.push(request);
      if (request.agent_id === 'broken') throw new Error('Agent not found');
      reportProgress(progress);
      return result;
    },
  });
  const agents = new Agents();
  await assert.rejects(
    agents.run('broken'),
    (error) => error instanceof LaylaError && error.message === 'Agent not found',
  );
  assert.deepEqual(await agents.run('summarise', { params: { a: 1 } }), result);
  assert.deepEqual(calls[1], { agent_id: 'summarise', params: { a: 1 } });
});
