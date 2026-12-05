// Run after npm run build: node --test tests/delete-memories.test.mjs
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

const memory = (id, characterId) => ({
  id,
  character_id: characterId,
  session_id: `${characterId}-session`,
  rawText: `memory ${id}`,
  timestamp: 1_000 + id,
  summary: null,
  knowledgeGraphJSON: null,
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

test('delete sends delete_memories and resolves with the deleted ids', async () => {
  const messages = record({ memories: [memory(1, 'a'), memory(2, 'a'), memory(3, 'b')] });
  const layla = new LaylaSDK();

  const deleted = await layla.memories.delete([2, 3]);

  assert.deepEqual(deleted, [2, 3]);
  assert.deepEqual(
    messages.map(({ cmd, data }) => ({ cmd, data })),
    [{ cmd: 'delete_memories', data: { ids: [2, 3] } }],
  );
  assert.deepEqual((await layla.memories.list('a')).map((m) => m.id), [1]);
  assert.deepEqual(await layla.memories.list('b'), []);
});

test('delete leaves out ids that match no memory, so deleting twice is safe', async () => {
  record({ memories: [memory(1, 'a'), memory(2, 'a')] });
  const layla = new LaylaSDK();

  assert.deepEqual(await layla.memories.delete([2, 99, 2]), [2]);
  assert.deepEqual(await layla.memories.delete([2]), []);
  assert.deepEqual(await layla.memories.delete([]), []);
  assert.deepEqual((await layla.memories.getTopMemories('a')).map((m) => m.id), [1]);
});

test('delete rejects ids that are not positive integers', async () => {
  record({ memories: [memory(1, 'a')] });
  const layla = new LaylaSDK();

  await assert.rejects(layla.memories.delete([0]), (error) => {
    assert.ok(error instanceof LaylaError);
    assert.match(error.message, /positive integer memory ids/);
    return true;
  });
  assert.equal((await layla.memories.list('a')).length, 1);
});

test('delete rejects with LaylaAbortError when aborted', async () => {
  record({ latencyMs: 50 });
  const controller = new AbortController();
  const pending = new LaylaSDK().memories.delete([1], { signal: controller.signal });
  controller.abort();

  await assert.rejects(pending, LaylaAbortError);
});
