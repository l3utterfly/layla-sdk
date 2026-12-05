// Run after npm run build: node --test tests/unload-model.test.mjs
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

test('unloadModel sends unload_model and resolves once the host answers', async () => {
  const messages = record();
  const result = await new LaylaSDK().utils.unloadModel();

  assert.equal(result, undefined);
  assert.deepEqual(
    messages.map(({ cmd, data }) => ({ cmd, data })),
    [{ cmd: 'unload_model', data: null }],
  );
});

test('unloadModel waits for the mock handler', async () => {
  let unloads = 0;
  record({
    unloadModel: async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      unloads++;
    },
  });

  await new LaylaSDK().utils.unloadModel();
  assert.equal(unloads, 1);
});

test('unloadModel rejects when a model could not be unloaded', async () => {
  record({
    unloadModel: () => {
      throw new Error('The image model is still loaded.');
    },
  });

  await assert.rejects(new LaylaSDK().utils.unloadModel(), (error) => {
    assert.ok(error instanceof LaylaError);
    assert.match(error.message, /The image model is still loaded\./);
    return true;
  });
});

test('unloadModel rejects with LaylaAbortError when aborted', async () => {
  record({ latencyMs: 50 });
  const controller = new AbortController();
  const pending = new LaylaSDK().utils.unloadModel({ signal: controller.signal });
  controller.abort();

  await assert.rejects(pending, LaylaAbortError);
});
