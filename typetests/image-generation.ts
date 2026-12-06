import {
  LaylaSDK,
  type GenerateImageOptions,
  type GenerateImageProgressDetails,
  type GenerateImageProgressListener,
  type GeneratedImageInfo,
  type LaylaApiGenerateImage,
  type LaylaImageGenCapabilities,
  type LaylaImageGenScheduler,
  type LaylaImageGenSettings,
  type RequestOptions,
} from '../src';

const layla = new LaylaSDK();
const onProgress = (status: string, step: number, totalSteps: number) => {
  void [status, step, totalSteps];
};
const references = ['data:image/png;base64,cmVmZXJlbmNl'];
const options: GenerateImageOptions = {
  referenceImages: references,
  signal: new AbortController().signal,
};
const legacyOptions: RequestOptions = { signal: options.signal };
const generated: Promise<string | null> = layla.images.generateImage(
  'Edit these references', onProgress, undefined, 'reference-model', options,
);
void generated;
void layla.images.generateImage('Draw', onProgress);
void layla.images.generateImage('Draw', onProgress, undefined, undefined, legacyOptions);
const request: LaylaApiGenerateImage = {
  cmd: 'generate_image', data: { prompt: 'Edit', reference_images: references },
};
void request;

// @ts-expect-error References must be an array of data URI strings.
const invalidReferences: GenerateImageOptions = { referenceImages: 'data:image/png;base64,YQ==' };
// @ts-expect-error Reference entries must be strings.
const invalidEntry: GenerateImageOptions = { referenceImages: [42] };
void [invalidReferences, invalidEntry];

// Generation settings, progress details and the generated-image report.
const settingsOptions: GenerateImageOptions = {
  negativePrompt: 'blurry',
  width: 1024,
  height: 768,
  steps: 8,
  cfg: 1.5,
  seed: 42,
  scheduler: 'euler_a',
  denoiseStrength: 0.4,
  mask: 'data:image/png;base64,bWFzaw==',
  useGpu: true,
  showPreview: true,
  upscale: false,
  onGenerated: (info: GeneratedImageInfo) => {
    const seed: number = info.settings.seed;
    const steps: number | null = info.settings.steps;
    const modelId: string = info.modelId;
    void [seed, steps, modelId];
  },
};
// Passing a model's reported settings back is allowed, nulls included.
const inherited: GenerateImageOptions = { negativePrompt: null, cfg: null, scheduler: null };
const detailedProgress: GenerateImageProgressListener = (status, step, total, details) => {
  const phase: GenerateImageProgressDetails['phase'] = details.phase;
  const preview: string | null = details.preview;
  void [status, step, total, phase, preview, details.phaseStep, details.phaseTotal];
};
void layla.images.generateImage('Draw', detailedProgress, undefined, undefined, settingsOptions);
void layla.images.generateImage('Draw', onProgress, undefined, undefined, inherited);
void layla.images.getImageGenerationModels().then(([model]) => {
  const capabilities: LaylaImageGenCapabilities | undefined = model?.capabilities;
  const saved: LaylaImageGenSettings | undefined = model?.settings;
  const scheduler: LaylaImageGenScheduler | null | undefined = saved?.scheduler;
  void [capabilities?.size_range, capabilities?.size_presets, scheduler];
});

// @ts-expect-error Unknown schedulers are rejected.
const invalidScheduler: GenerateImageOptions = { scheduler: 'ddim' };
// @ts-expect-error Steps are numbers.
const invalidSteps: GenerateImageOptions = { steps: '20' };
void [invalidScheduler, invalidSteps];
