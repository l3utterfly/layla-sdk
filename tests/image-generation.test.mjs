// Run after npm run build: node --test tests/image-generation.test.mjs
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import {
  LaylaAbortError,
  LaylaBridgeUnavailableError,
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

const reply = (request, event, data) => window.dispatchEvent(new MessageEvent('message', {
  data: JSON.stringify({ id: request.id, event, data }),
}));
const references = ['data:image/png;base64,Zmlyc3Q=', 'data:image/jpeg;base64,c2Vjb25k'];

test('forwards references alongside img2img, model selection and progress', { timeout: 1000 }, async () => {
  const sent = [];
  const progress = [];
  window.ReactNativeWebView = {
    postMessage(raw) {
      const request = JSON.parse(raw);
      sent.push(request);
      // Even a host that responds synchronously must reach the registered callbacks.
      reply(request, 'on_generate_image_progress', { status: 'Generating', steps: 1, total_steps: 4 });
      reply(request, 'on_generate_image_response', { image_data_base64: 'data:image/png;base64,cmVzdWx0' });
    },
  };
  const result = await new LaylaSDK().images.generateImage(
    'Edit the references', (...args) => progress.push(args),
    'data:image/png;base64,YmFzZQ==', 'reference-model',
    { referenceImages: references, signal: new AbortController().signal },
  );
  assert.equal(sent[0].cmd, 'generate_image');
  assert.deepEqual(sent[0].data, {
    prompt: 'Edit the references', img2img_base64: 'data:image/png;base64,YmFzZQ==',
    model_id: 'reference-model', reference_images: references,
  });
  assert.deepEqual(progress, [['Generating', 1, 4, { phase: null, phaseStep: 0, phaseTotal: 0, preview: null }]]);
  assert.equal(result, 'data:image/png;base64,cmVzdWx0');
});

test('preserves calls without references and forwards an empty array unchanged', { timeout: 1000 }, async () => {
  const sent = [];
  window.ReactNativeWebView = { postMessage(raw) {
    const request = JSON.parse(raw);
    sent.push(request);
    reply(request, 'on_generate_image_response', { image_data_base64: null });
  } };
  const images = new LaylaSDK().images;
  assert.equal(await images.generateImage('Draw', () => {}), null);
  assert.deepEqual(sent[0].data, { prompt: 'Draw' });
  await images.generateImage('Draw', () => {}, undefined, undefined, { referenceImages: [] });
  assert.deepEqual(sent[1].data, { prompt: 'Draw', reference_images: [] });
});

test('rejects an unsupported-model error and releases the lane for the next request', { timeout: 1000 }, async () => {
  const sent = [];
  window.ReactNativeWebView = { postMessage(raw) { sent.push(JSON.parse(raw)); } };
  const images = new LaylaSDK().images;
  const rejected = assert.rejects(
    images.generateImage('Edit', () => {}, undefined, 'unsupported', { referenceImages: references }),
    (error) => error instanceof LaylaError && error.message === 'Model does not support reference images.',
  );
  const next = images.generateImage('Draw', () => {});
  assert.equal(sent.length, 1);
  reply(sent[0], 'on_error', { message: 'Model does not support reference images.' });
  await rejected;
  assert.equal(sent.length, 2);
  reply(sent[1], 'on_generate_image_response', { image_data_base64: 'result' });
  assert.equal(await next, 'result');
});

test('rejects when the native bridge is unavailable', { timeout: 1000 }, async () => {
  await assert.rejects(
    new LaylaSDK().images.generateImage('Edit', () => {}, undefined, undefined, { referenceImages: references }),
    (error) => error instanceof LaylaBridgeUnavailableError,
  );
});

test('an already-aborted reference request rejects without posting', { timeout: 1000 }, async () => {
  const sent = [];
  window.ReactNativeWebView = { postMessage: (raw) => sent.push(raw) };
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    new LaylaSDK().images.generateImage('Edit', () => {}, undefined, undefined, {
      referenceImages: references, signal: controller.signal,
    }),
    (error) => error instanceof LaylaAbortError,
  );
  assert.deepEqual(sent, []);
});

test('aborting rejects and suppresses subsequent progress while awaiting the terminal response', { timeout: 1000 }, async () => {
  const sent = [];
  const progress = [];
  window.ReactNativeWebView = { postMessage: (raw) => sent.push(JSON.parse(raw)) };
  const controller = new AbortController();
  const rejected = assert.rejects(
    new LaylaSDK().images.generateImage('Edit', (...args) => progress.push(args), undefined, undefined, {
      referenceImages: references, signal: controller.signal,
    }),
    (error) => error instanceof LaylaAbortError,
  );
  controller.abort();
  await rejected;
  reply(sent[0], 'on_generate_image_progress', { status: 'Late', steps: 2, total_steps: 4 });
  reply(sent[0], 'on_generate_image_response', { image_data_base64: 'late' });
  assert.deepEqual(progress, []);
});

test('the browser mock accepts reference requests without simulating model capabilities', { timeout: 1000 }, async () => {
  mock = installLaylaMock({ latencyMs: 0 });
  const result = await new LaylaSDK().images.generateImage('Edit', () => {}, undefined, undefined, {
    referenceImages: references,
  });
  assert.equal(typeof result, 'string');
});

test('aborting an in-flight image posts cancel and frees the lane on the host error', { timeout: 1000 }, async () => {
  const sent = [];
  window.ReactNativeWebView = { postMessage: (raw) => sent.push(JSON.parse(raw)) };
  const images = new LaylaSDK().images;
  const controller = new AbortController();
  const rejected = assert.rejects(
    images.generateImage('Draw', () => {}, undefined, undefined, { signal: controller.signal }),
    (error) => error instanceof LaylaAbortError,
  );
  const next = images.generateImage('Draw again', () => {});
  controller.abort();
  await rejected;
  assert.equal(sent.length, 2);
  assert.equal(sent[1].cmd, 'cancel');
  assert.equal(sent[1].id, sent[0].id);
  // The next image waits until the host ends the cancelled request.
  reply(sent[0], 'on_error', { message: 'Generation cancelled' });
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(sent.length, 3);
  assert.equal(sent[2].data.prompt, 'Draw again');
  reply(sent[2], 'on_generate_image_response', { image_data_base64: 'next' });
  assert.equal(await next, 'next');
});

test('the mock stops an image on cancel and runs the next one', { timeout: 3000 }, async () => {
  mock = installLaylaMock({ latencyMs: 20 });
  const images = new LaylaSDK().images;
  const controller = new AbortController();
  const progress = [];
  const first = images.generateImage('Draw', (...args) => progress.push(args), undefined, undefined, {
    signal: controller.signal,
  });
  await new Promise((resolve) => setTimeout(resolve, 50));
  controller.abort();
  await assert.rejects(first, (error) => error instanceof LaylaAbortError);
  const seen = progress.length;
  assert.equal(
    await images.generateImage('Draw again', () => {}),
    'https://picsum.photos/200/300',
  );
  assert.equal(progress.length, seen);
});

test('forwards generation settings and reports progress details and the settings used', { timeout: 1000 }, async () => {
  const sent = [];
  const progress = [];
  const generated = [];
  const used = {
    negative_prompt: 'blurry', width: 1024, height: 768, steps: 8, cfg: 1.5, seed: 1234,
    scheduler: null, denoise_strength: 0.4, use_gpu: null, show_preview: true, upscale: false,
  };
  window.ReactNativeWebView = { postMessage(raw) {
    const request = JSON.parse(raw);
    sent.push(request);
    reply(request, 'on_generate_image_progress', {
      status: 'Sampling', steps: 3, total_steps: 9, phase: 'sampling', phase_step: 2, phase_total: 8,
      preview: 'data:image/jpeg;base64,cHJldmlldw==',
    });
    reply(request, 'on_generate_image_response', {
      image_data_base64: 'data:image/png;base64,cmVzdWx0', model_id: 'dit', settings: used,
    });
  } };
  const result = await new LaylaSDK().images.generateImage(
    'Repaint the sky', (...args) => progress.push(args), 'data:image/png;base64,YmFzZQ==', 'dit', {
      negativePrompt: 'blurry', width: 1024, height: 768, steps: 8, cfg: 1.5, seed: -1,
      scheduler: null, denoiseStrength: 0.4, mask: 'data:image/png;base64,bWFzaw==',
      useGpu: undefined, showPreview: true, upscale: false,
      onGenerated: (info) => generated.push(info),
    },
  );
  assert.deepEqual(sent[0].data, {
    prompt: 'Repaint the sky', img2img_base64: 'data:image/png;base64,YmFzZQ==', model_id: 'dit',
    negative_prompt: 'blurry', width: 1024, height: 768, steps: 8, cfg: 1.5, seed: -1,
    scheduler: null, denoise_strength: 0.4, mask_base64: 'data:image/png;base64,bWFzaw==',
    show_preview: true, upscale: false,
  });
  assert.deepEqual(progress, [['Sampling', 3, 9, {
    phase: 'sampling', phaseStep: 2, phaseTotal: 8, preview: 'data:image/jpeg;base64,cHJldmlldw==',
  }]]);
  assert.deepEqual(generated, [{ modelId: 'dit', settings: used }]);
  assert.equal(result, 'data:image/png;base64,cmVzdWx0');
});

test('an older host gets no settings fields and never calls onGenerated', { timeout: 1000 }, async () => {
  const sent = [];
  const progress = [];
  let generated = 0;
  window.ReactNativeWebView = { postMessage(raw) {
    const request = JSON.parse(raw);
    sent.push(request);
    reply(request, 'on_generate_image_progress', { status: 'Generating', steps: 1, total_steps: 4 });
    reply(request, 'on_generate_image_response', { image_data_base64: 'old' });
  } };
  const result = await new LaylaSDK().images.generateImage('Draw', (...args) => progress.push(args), undefined, undefined, {
    onGenerated: () => { generated++; },
  });
  assert.deepEqual(sent[0].data, { prompt: 'Draw' });
  assert.deepEqual(progress, [['Generating', 1, 4, { phase: null, phaseStep: 0, phaseTotal: 0, preview: null }]]);
  assert.equal(generated, 0);
  assert.equal(result, 'old');
});

test('the mock applies requested settings over the model settings and lists capabilities', { timeout: 2000 }, async () => {
  mock = installLaylaMock({ latencyMs: 0 });
  const images = new LaylaSDK().images;
  const models = await images.getImageGenerationModels();
  assert.ok(models.every((model) => model.capabilities && model.settings));
  const quality = models.find((model) => model.id === 'mock-image-model-quality');
  const previews = [];
  let info;
  await images.generateImage('Draw', (_s, _a, _b, details) => previews.push(details.preview), undefined, quality.id, {
    steps: 30, seed: 7, showPreview: true, onGenerated: (generated) => { info = generated; },
  });
  assert.equal(info.modelId, quality.id);
  assert.deepEqual(info.settings, { ...quality.settings, steps: 30, seed: 7, show_preview: true });
  assert.ok(previews.length > 0 && previews.every((preview) => preview.startsWith('data:image/')));
});
