/**
 * mock.ts
 * -------
 * A fake Layla native host for running the SDK OUTSIDE the app (Vite dev server,
 * Storybook, a browser test, etc.). It installs a stand-in
 * `window.ReactNativeWebView` and answers the web->RN commands by dispatching the
 * same `MessageEvent`s the real host would, so the SDK's bridge, queue,
 * streaming, and cancel paths all run for real against it.
 *
 * Usage (Vite — install in dev before you use the SDK):
 *
 *   // main.ts
 *   if (import.meta.env.DEV) {
 *     const { installLaylaMock } = await import('layla-sdk/mock');
 *     installLaylaMock({ debug: true });
 *   }
 *
 * Install BEFORE the SDK posts its first message; otherwise the bridge sees no
 * host and rejects with LaylaBridgeUnavailableError.
 */

import type { LaylaApiEvent, LaylaApiRequest } from './interface';
import type {
  LaylaApiEvent_onBackgroundAudioFinished,
  LaylaApiEvent_onBackgroundAudioStatus,
  LaylaApiEvent_onBackgroundAudioTrackChanged,
  LaylaApiEvent_onChatContextFinishedSpeaking,
  LaylaApiEvent_onChatContextNewMessage,
  LaylaApiEvent_onChatContextSentimentUpdate,
  LaylaApiEvent_onChatContextStartedSpeaking,
  LaylaApiEvent_onChatContextStartedThinking,
  LaylaApiEvent_onGetChatSessionsResponse,
  LaylaApiEvent_onExecuteSqlResponse,
  LaylaApiEvent_onCloudLogin,
  LaylaApiEvent_onGetImageGenerationModelsResponse,
  LaylaApiGenerateImage,
  LaylaImageGenTag,
  LaylaApiEvent_onNeodragonGenerateVideoResponse,
  LaylaApiNeodragonGenerateVideo,
  LaylaApiNightmareMobileGenerateVideo,
  LaylaApiRunAgent,
  LaylaApiEvent_onRunAgentResponse,
  LaylaApiEvent_onNightmareMobileGetModelsResponse,
  LaylaApiEvent_onNightmareMobileGenerateVideoResponse,
  LaylaApiSendOutOfBandMessage,
  LaylaApiEvent_onGetDecisionModelStatusResponse,
  LaylaApiEvent_onMakeDecisionResponse,
  LaylaApiMakeDecision,
  LaylaDecisionAnswer,
  LaylaApiAceStepGetModelsResponse,
  LaylaApiEvent_onAceStepGenerateResponse,
  LaylaApiEvent_onAceStepLmResponse,
  LaylaApiEvent_onAceStepSynthResponse,
  LaylaApiEvent_onAceStepUnderstandResponse,
  LaylaApiEvent_onAceStepVaeResponse,
  LaylaApiAceStepRequest,
  LaylaApiAceStepGenerate,
  LaylaApiAceStepLm,
  LaylaApiAceStepSynth,
  LaylaApiAceStepUnderstand,
  LaylaApiAceStepVae,
  LaylaApiEvent_onSaveFileResponse,
  LaylaApiEvent_onReadFileResponse,
  LaylaApiEvent_onSaveChatMessageResponse,
  LaylaApiSaveChatMessage,
  LaylaApiEvent_onListDirResponse,
  LaylaApiEvent_onSTTSpeechRecognized,
  LaylaApiStartBackgroundAudioPlayer,
  LaylaApiStartBackgroundAudioPlayerV2,
  LaylaCharacter,
  LaylaChatHistoryEntry,
  LaylaChatMessage,
  LaylaMemory,
  LaylaPersona,
  LaylaScheduledChatMessage,
  LaylaScheduledNotification,
  LaylaTTSVoice,
  LaylaExecutionContext,
  TavernCardV2,
  LaylaImageGenCapabilities,
  LaylaImageGenSettings,
} from './protocol';
import type {
  LaylaApiEvent_onAceStepGenerateProgress,
  LaylaApiEvent_onNeodragonGenerateVideoProgress,
} from './typescript-protocol';
import { makeMockChatHistory } from './mock-data/chat-history';
import { bytesToBase64 } from './internal/base64';
import { createMockImageGenTagHandler, type MockImageGenTagRequest } from './mock-data/image-gen-tags';

type MockReply =
  | string
  | string[]
  | Iterable<string>
  | AsyncIterable<string>;

/** A function tool a request declared, as `respond` sees it. */
export interface MockChatTool {
  name: string;
  description?: string;
  parameters?: Record<string, unknown>;
}

/**
 * The raw OpenAI request body behind a generation, handed to `respond`
 * alongside the flattened messages.
 *
 * Only the `send_message_v2` path has one — the older `send_message` command
 * carries messages and nothing else — so this is `null` whenever the SDK
 * decided the host was too old for the richer command. Answering a request
 * that declared tools is what makes it worth reading: see {@link mockToolCall}.
 */
export interface MockChatRequest {
  /** The body exactly as the mini-app sent it. */
  body: Record<string, unknown>;
  /** The function tools it declared; empty when it declared none. */
  tools: MockChatTool[];
}

type MockChatHistorySource =
  | LaylaChatHistoryEntry[]
  | Record<string, LaylaChatHistoryEntry[]>;

type MockMemorySource =
  | LaylaMemory[]
  | Record<string, LaylaMemory[]>;

type MockPersonaSource = Record<string, LaylaPersona>;

type MockScheduledChatMessageSource = LaylaScheduledChatMessage[];

type MockScheduledNotificationSource = LaylaScheduledNotification[];

type MockChatSession =
  LaylaApiEvent_onGetChatSessionsResponse['data']['sessions'][number];

type MockImageGenerationModel =
  LaylaApiEvent_onGetImageGenerationModelsResponse['data'][number];

const MOCK_IMAGE_GEN_CAPABILITIES: LaylaImageGenCapabilities = {
  negative_prompt: true,
  negative_prompt_needs_cfg: false,
  cfg: true,
  steps: true,
  scheduler: true,
  img2img: true,
  reference_images: false,
  use_gpu: false,
  preview: true,
  transparent_output: false,
  size_range: { min: 512, max: 2048, step: 64 },
  size_presets: [{ width: 1024, height: 1024 }, { width: 768, height: 1024 }, { width: 1024, height: 768 }],
};

const MOCK_IMAGE_GEN_SETTINGS: LaylaImageGenSettings = {
  negative_prompt: 'blurry, low quality',
  width: 1024,
  height: 1024,
  steps: 20,
  cfg: 7,
  seed: -1,
  scheduler: 'dpm',
  denoise_strength: 0.6,
  use_gpu: null,
  show_preview: false,
  upscale: false,
};

/** generate_image fields that share their name with a settings field. */
const MOCK_IMAGE_GEN_SETTING_KEYS = [
  'negative_prompt', 'width', 'height', 'steps', 'cfg', 'seed', 'scheduler',
  'denoise_strength', 'use_gpu', 'show_preview', 'upscale',
] as const satisfies readonly (keyof LaylaImageGenSettings)[];

/** A 1x1 PNG standing in for a diffusion preview. */
const MOCK_IMAGE_PREVIEW =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

type MockNightmareMobileModel = LaylaApiEvent_onNightmareMobileGetModelsResponse['data'][number];
type MockNightmareMobileResult = LaylaApiEvent_onNightmareMobileGenerateVideoResponse['data'];
type MockNightmareMobileProgress = import('./typescript-protocol').LaylaApiEvent_onNightmareMobileGenerateVideoProgress['data'];
type MockRunAgentResult = LaylaApiEvent_onRunAgentResponse['data'];
type MockRunAgentProgress = import('./typescript-protocol').LaylaApiEvent_onRunAgentProgress['data'];

type MockNeodragonGenerateVideoResult =
  LaylaApiEvent_onNeodragonGenerateVideoResponse['data'];

type MockNeodragonGenerateVideoProgress =
  LaylaApiEvent_onNeodragonGenerateVideoProgress['data'];

type MockExecuteSqlResult = LaylaApiEvent_onExecuteSqlResponse['data'];

type MockCloudLoginResult =
  LaylaApiEvent_onCloudLogin['data']['access_token'];

type MockOutOfBandMessageRequest = LaylaApiSendOutOfBandMessage['data'];

type MockSaveFileResult = LaylaApiEvent_onSaveFileResponse['data'];

type MockReadFileResult = LaylaApiEvent_onReadFileResponse['data'];

type MockListDirResult = LaylaApiEvent_onListDirResponse['data'];

type MockAceStepGenerateResult =
  LaylaApiEvent_onAceStepGenerateResponse['data'];

type MockAceStepModel = LaylaApiAceStepGetModelsResponse['data'][number];

type MockAceStepGenerateProgress =
  LaylaApiEvent_onAceStepGenerateProgress['data'];

type MockAceStepRequest = LaylaApiAceStepRequest;

type MockAceStepLmResult = LaylaApiEvent_onAceStepLmResponse['data'];

type MockAceStepSynthResult = LaylaApiEvent_onAceStepSynthResponse['data'];

type MockAceStepUnderstandResult =
  LaylaApiEvent_onAceStepUnderstandResponse['data'];

type MockAceStepVaeResult = LaylaApiEvent_onAceStepVaeResponse['data'];

type MockBackgroundAudioStatus =
  LaylaApiEvent_onBackgroundAudioStatus['data'];

type MockBackgroundAudioTrackChanged =
  LaylaApiEvent_onBackgroundAudioTrackChanged['data'];

type MockStartBackgroundAudioRequest =
  LaylaApiStartBackgroundAudioPlayer['data'];

/**
 * Emits background-audio events to the SDK from a custom mock player supplied
 * via {@link LaylaMockOptions.backgroundAudio}. Each method dispatches the same
 * host->web event the real Layla host would.
 */
export interface LaylaMockBackgroundAudioEmitter {
  /** Emit an `on_background_audio_status` update (playhead, playing flag, etc). */
  emitStatus(data: MockBackgroundAudioStatus): void;
  /** Emit an `on_background_audio_track_changed` event. */
  emitTrackChanged(data: MockBackgroundAudioTrackChanged): void;
  /** Emit `on_background_audio_finished` (queue ended, player released). */
  emitFinished(): void;
}

/**
 * A custom background-audio player supplied via
 * {@link LaylaMockOptions.backgroundAudio}. The mock routes each fire-and-forget
 * background-audio command to the matching method; drive playback however you
 * like and report state through the emitter passed to the factory.
 */
export interface LaylaMockBackgroundAudioController {
  /** Handle `backgroundAudio.start(queueAudioFiles, metadata)`. */
  start(request: MockStartBackgroundAudioRequest): void;
  /**
   * Handle `backgroundAudio.start(tracks)` with per-track metadata.
   * When omitted, falls back to `start` with file paths and the first track's metadata.
   */
  startV2?(tracks: LaylaApiStartBackgroundAudioPlayerV2['data']): void;
  /** Handle `backgroundAudio.stop()`. Also called once on mock uninstall. */
  stop(): void;
  /** Handle `backgroundAudio.pause()`. */
  pause(): void;
  /** Handle `backgroundAudio.resume()`. */
  resume(): void;
  /** Handle `backgroundAudio.skip(index)`; `index` is omitted for "next". */
  skip(request: { index?: number }): void;
}

export interface LaylaMockOptions {
  /**
   * Produce the assistant reply for a `send_message`. Return a string (which the
   * mock tokenises and streams), an array of pre-split tokens, or an
   * (async) iterable of tokens for full control over timing/content. May be
   * async. Defaults to a canned reply that echoes the last user message.
   */
  respond?: (
    messages: LaylaChatMessage[],
    request: MockChatRequest | null,
  ) => MockReply | Promise<MockReply>;
  /** Cards returned by `get_characters`. Defaults to two sample cards. */
  characters?: LaylaCharacter[];
  /**
   * Initial messages used by chat session/history reads and message saves.
   * Pass an array of all messages, or a record of message arrays keyed by
   * session id, character id, or any app-specific label.
   */
  chatHistory?: MockChatHistorySource;
  /**
   * Initial memories used by memory list and create/update calls.
   * Pass an array of all memories, or a record of memory arrays keyed by
   * character id or any app-specific label.
   */
  memories?: MockMemorySource;
  /** Default persona returned by `get_persona` when no character id is passed. */
  persona?: LaylaPersona;
  /** Character-specific personas keyed by character id. */
  personas?: MockPersonaSource;
  /**
   * Handle each `save_file` message. Return the result the mock should reply
   * with (`filename`, `success`, optional `message` and `size`). May be async,
   * so you can back it with your own store. When omitted, the mock stores files
   * in browser `localStorage`, or in memory until the page reloads when they
   * are too large for it (and triggers a browser download when `share` is
   * true).
   *
   * `utils.saveFile` sends large files in parts: the first replaces the file
   * (or has `append: true` too, when the caller passed `{ append: true }`),
   * later ones have `append: true`, and only the last carries `share`. Report
   * the file's `size` after the write to accept parts and appends; without
   * `size` the SDK treats the handler as an older host: it resends a split
   * file in one message, and fails a save made with `{ append: true }`.
   */
  saveFile?: (request: {
    filename: string;
    contentBase64: string;
    share: boolean;
    append: boolean;
  }) => MockSaveFileResult | Promise<MockSaveFileResult>;
  /**
   * Handle `utils.readFile(filename)` calls. Return the result the mock should
   * reply with; set `content_base64` to `null` (with an optional `message`) to
   * simulate a missing/unreadable file. `content_base64` should include a data
   * URI prefix, mirroring the real host. May be async. When omitted, the mock
   * reads from browser `localStorage`.
   */
  readFile?: (request: {
    filename: string;
  }) => MockReadFileResult | Promise<MockReadFileResult>;
  /**
   * Handle `utils.listDir(path)` calls. Return the directory entries the mock
   * should reply with (each with a `path` relative to the app's private
   * directory and an `is_dir` flag). May be async. When omitted, the mock lists
   * the browser `localStorage`-backed store. Provide this alongside
   * {@link LaylaMockOptions.saveFile}/{@link LaylaMockOptions.readFile} to back
   * every file operation with the same custom store.
   */
  listDir?: (request: {
    path: string;
  }) => MockListDirResult | Promise<MockListDirResult>;
  /**
   * Handle `utils.deleteFileOrDir(path)` calls. Perform the deletion in your own
   * store; the mock replies with the success response once it resolves. Throw to
   * simulate a failure (the mock emits `on_error` with the thrown message). May
   * be async. When omitted, the mock deletes from the browser `localStorage`
   * store.
   */
  deleteFileOrDir?: (request: { path: string }) => void | Promise<void>;
  /**
   * Handle `utils.unloadModel()` calls, for example to record that the
   * mini-app freed its models. The mock replies with the success response once
   * it resolves. Throw to simulate a model that could not be unloaded (the mock
   * emits `on_error` with the thrown message). May be async. When omitted, the
   * mock has no models loaded and answers at once.
   */
  unloadModel?: () => void | Promise<void>;
  /**
   * Initial scheduled chat messages used by scheduled-message APIs.
   */
  scheduledChatMessages?: MockScheduledChatMessageSource;
  /** Initial pending notifications used by the utility notification APIs. */
  scheduledNotifications?: MockScheduledNotificationSource;
  /**
   * Inference engines returned by `chat.getInferenceEngines()`.
   * Defaults to three sample engines.
   */
  inferenceEngines?: string[];
  /**
   * Context returned by `contextual.getExecutionContext()`.
   * Defaults to a mock app version with no active character or session.
   */
  executionContext?: LaylaExecutionContext;
  /** TTS voices returned by `tts.getVoices()`. Defaults to two sample voices. */
  ttsVoices?: LaylaTTSVoice[];
  /**
   * Transcript the mock emits as an `on_stt_recognised_speech` event shortly
   * after `stt.startListening()` succeeds, so listeners fire without extra
   * wiring. Set to `null` to disable the automatic event and drive recognised
   * speech manually via {@link LaylaMockHandle.emitSTTSpeechRecognized}.
   * Defaults to a sample phrase.
   */
  sttTranscript?: string | null;
  /**
   * Image generation models returned by `images.getImageGenerationModels()`.
   * Defaults to two sample models.
   */
  imageGenerationModels?: MockImageGenerationModel[];
  /**
   * Initial text tag dictionaries keyed by relative main CSV filename. Edits
   * survive dictionary switches until uninstall, without touching real files.
   * Defaults to mock/tags.csv with two sample tags; pass {} for no dictionaries.
   */
  imageTagDictionaries?: Record<string, LaylaImageGenTag[]>;
  /** Nightmare Mobile catalog, including download state and advisory UI limits. */
  nightmareMobileModels?: MockNightmareMobileModel[];
  /**
   * Handle nightmareMobile.generateVideo() with the native wire payload.
   * Report phase progress and return an MP4 data URI plus metadata. Throw to
   * simulate a host error. The default returns a placeholder; it has no saved UI config.
   */
  nightmareMobileGenerateVideo?: (
    request: LaylaApiNightmareMobileGenerateVideo['data'],
    reportProgress: (progress: MockNightmareMobileProgress) => void,
  ) => MockNightmareMobileResult | Promise<MockNightmareMobileResult>;
  /**
   * Handle agents.run() with the native wire payload. Report progress and
   * return the run's result; throw to simulate a run the host could not start.
   * The default runs a one-tool agent that echoes `input` as its output.
   */
  runAgent?: (
    request: LaylaApiRunAgent['data'],
    reportProgress: (progress: MockRunAgentProgress) => void,
  ) => MockRunAgentResult | Promise<MockRunAgentResult>;
  /**
   * Handle `neodragon.generateVideo(imageDataBase64, prompt, options)` calls.
   * Return the generated MP4 data URI and metadata. Call `reportProgress` to
   * drive `on_neodragon_generate_video_progress` events before resolving.
   * When omitted, the mock reports four canned stages and returns a tiny
   * placeholder MP4.
   */
  neodragonGenerateVideo?: (
    request: LaylaApiNeodragonGenerateVideo['data'],
    reportProgress: (progress: MockNeodragonGenerateVideoProgress) => void,
  ) =>
    | MockNeodragonGenerateVideoResult
    | Promise<MockNeodragonGenerateVideoResult>;
  /**
   * Models returned by `acestep.getModels()`. Defaults include ready and
   * unavailable built-in bundles plus one complete imported bundle.
   */
  aceStepModels?: MockAceStepModel[];
  /**
   * Handle `db.executeSql(query, params)` calls. Return the query result the
   * mock should reply with (`rows`, `rowsAffected`, `insertId`). May be async,
   * so you can back it with an in-browser SQL engine (e.g. sql.js) for realistic
   * local testing. The browser mock has no real database, so when this is
   * omitted every query resolves to an empty result
   * (`{ rows: [], rowsAffected: 0, insertId: 0 }`).
   */
  executeSql?: (
    query: string,
    params: unknown[],
  ) => MockExecuteSqlResult | Promise<MockExecuteSqlResult>;
  /**
   * Handle `cloud.login()` calls. Return the access token the mock should reply
   * with, or `null` to simulate a user who declined the login. May be async, so
   * you can gate it behind a prompt of your own. When omitted, the mock replies
   * with a canned placeholder token.
   */
  cloudLogin?: () => MockCloudLoginResult | Promise<MockCloudLoginResult>;
  /**
   * Handle `contextual.sendOutOfBandMessage(message, options)` calls. Receives
   * the wire payload (`message`, and `image_base64` / `json_schema` when the
   * mini-app sent them) and returns the full reply text. May be async. Return
   * an empty string to simulate the host's empty-reply error. When omitted, the
   * mock replies with a placeholder value shaped by `json_schema` if one was
   * sent, or a canned sentence echoing the message otherwise.
   */
  outOfBandMessage?: (
    request: MockOutOfBandMessageRequest,
  ) => string | Promise<string>;
  /**
   * Handle
   * `acestep.generateMusic(prompt, onProgress, lyrics, duration, options)`
   * calls.
   * Return the final result the mock replies with (`audio_data_base64`, which
   * should include a data URI prefix, and an optional `message`). Call the
   * provided `reportProgress` to drive `on_ace_step_generate_progress` events
   * (each with `progress` 0..1, a `status` string, and `current`/`total` within
   * that phase) before resolving. May be async. When omitted, the mock streams
   * five canned progress ticks and returns a tiny placeholder WAV data URI.
   */
  aceStepGenerate?: (
    request: LaylaApiAceStepGenerate['data'],
    reportProgress: (progress: MockAceStepGenerateProgress) => void,
  ) => MockAceStepGenerateResult | Promise<MockAceStepGenerateResult>;
  /**
   * Handle `acestep.lm(request, options)` calls. Return the enriched
   * `requests` the mock replies with — one per batch variant. Call
   * `reportProgress` to drive `on_ace_step_generate_progress` events first (a
   * raw pass reports `progress: null`, so drive a bar from `current`/`total`).
   * May be async. When omitted, the mock echoes the request back with canned
   * lyrics and audio codes, once per `lm_batch_size`.
   */
  aceStepLm?: (
    request: LaylaApiAceStepLm['data'],
    reportProgress: (progress: MockAceStepGenerateProgress) => void,
  ) => MockAceStepLmResult | Promise<MockAceStepLmResult>;
  /**
   * Handle `acestep.synth(request, options)` calls. Return the rendered track
   * (`audio_data_base64` including its data URI prefix, the resolved `seed`,
   * `sample_rate`, `num_samples`, `duration_seconds` and the `request` as
   * rendered). Call `reportProgress` to drive progress events first. May be
   * async. When omitted, the mock returns a tiny placeholder WAV data URI.
   */
  aceStepSynth?: (
    request: LaylaApiAceStepSynth['data'],
    reportProgress: (progress: MockAceStepGenerateProgress) => void,
  ) => MockAceStepSynthResult | Promise<MockAceStepSynthResult>;
  /**
   * Handle `acestep.understand(source, options)` calls. Return the analysis
   * (`request` carrying the derived caption/lyrics/metadata, plus optional
   * `latents_base64`). Call `reportProgress` to drive progress events first.
   * May be async. When omitted, the mock returns a canned analysis, with
   * placeholder latents when `return_latents` was set.
   */
  aceStepUnderstand?: (
    request: LaylaApiAceStepUnderstand['data'],
    reportProgress: (progress: MockAceStepGenerateProgress) => void,
  ) => MockAceStepUnderstandResult | Promise<MockAceStepUnderstandResult>;
  /**
   * Handle `acestep.vaeEncode(audio, options)` and
   * `acestep.vaeDecode(latents, options)` calls — both arrive here, and
   * `direction` in the result reports which way the pass travelled. Call
   * `reportProgress` to drive progress events first. May be async. When
   * omitted, the mock picks the direction from whichever input was supplied
   * and returns placeholder latents or a placeholder WAV.
   */
  aceStepVae?: (
    request: LaylaApiAceStepVae['data'],
    reportProgress: (progress: MockAceStepGenerateProgress) => void,
  ) => MockAceStepVaeResult | Promise<MockAceStepVaeResult>;
  /**
   * What `classifier.decision.getStatus()` reports. Fields left out keep their
   * defaults: an available, on-device `mock` model taking 24 options and 1024
   * input tokens. With `available: false`, `classifier.decision.make()` fails as
   * the host does when no decision model is installed.
   */
  decisionModelStatus?: Partial<LaylaApiEvent_onGetDecisionModelStatusResponse['data']>;
  /**
   * Answer `classifier.decision.make(request)` calls. Receives the System One
   * request and returns its response (`model`, `answers` keyed like the
   * questions, `usage`). May be async. When omitted, the mock answers every
   * question undecided: `noul` 0.5, and even probabilities over each choice or
   * level, with the first choice and the middle score.
   * If the handler throws or rejects, the call fails with its message.
   */
  makeDecision?: (
    request: LaylaApiMakeDecision['data'],
  ) =>
    | LaylaApiEvent_onMakeDecisionResponse['data']
    | Promise<LaylaApiEvent_onMakeDecisionResponse['data']>;
  /**
   * Fully replace the built-in background-audio simulation. The factory is
   * called once with an {@link LaylaMockBackgroundAudioEmitter} and returns a
   * {@link LaylaMockBackgroundAudioController} whose methods receive each
   * fire-and-forget background-audio command (`start`, `stop`, `pause`,
   * `resume`, `skip`). Use it to back the player with a real audio source (e.g.
   * an `HTMLAudioElement`) and emit `status`, `trackChanged`, and `finished`
   * events yourself. When omitted, the mock simulates a ticking playhead that
   * auto-advances the queue.
   */
  backgroundAudio?: (
    emitter: LaylaMockBackgroundAudioEmitter,
  ) => LaylaMockBackgroundAudioController;
  /** Delay before the first event of a response (simulated latency). Default 150ms. */
  latencyMs?: number;
  /** Delay between streamed tokens. Default 40ms. */
  tokenDelayMs?: number;
  /** 0..1 probability that a request fails with on_error, for testing error paths. Default 0. */
  errorRate?: number;
  /** Log every web->RN command and RN->web event to the console. */
  debug?: boolean;
}

export interface LaylaMockHandle {
  /** Emit a background-audio track change for listener testing. */
  emitBackgroundAudioTrackChanged(
    data: LaylaApiEvent_onBackgroundAudioTrackChanged['data'],
  ): void;
  /** Emit a background-audio status update for listener testing. */
  emitBackgroundAudioStatus(
    data: LaylaApiEvent_onBackgroundAudioStatus['data'],
  ): void;
  /** Emit background-audio completion for listener testing. */
  emitBackgroundAudioFinished(): void;
  /** Emit a host-pushed message event for contextual listener testing. */
  emitChatContextNewMessage(
    data: LaylaApiEvent_onChatContextNewMessage['data'],
  ): void;
  /** Emit a host-pushed sentiment update for contextual listener testing. */
  emitChatContextSentimentUpdate(
    data: LaylaApiEvent_onChatContextSentimentUpdate['data'],
  ): void;
  /** Emit a host-pushed speaking-start event for contextual listener testing. */
  emitChatContextStartedSpeaking(): void;
  /** Emit a host-pushed speaking-finished event for contextual listener testing. */
  emitChatContextFinishedSpeaking(): void;
  /** Emit a host-pushed thinking-start event for contextual listener testing. */
  emitChatContextStartedThinking(): void;
  /** Emit a host-pushed recognised-speech event for STT listener testing. */
  emitSTTSpeechRecognized(
    data: LaylaApiEvent_onSTTSpeechRecognized['data'],
  ): void;
  /** Remove the fake bridge and restore whatever was there before. */
  uninstall(): void;
}

const delay = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * The function tools an OpenAI request body declared. Hosted tools (web search
 * and the like) have no local equivalent and are left out, mirroring what the
 * real host does with them.
 */
function readTools(value: unknown): MockChatTool[] {
  if (!Array.isArray(value)) return [];
  const tools: MockChatTool[] = [];
  for (const entry of value) {
    const tool = (entry ?? {}) as { type?: unknown; function?: unknown };
    if (tool.type !== 'function') continue;
    const fn = (tool.function ?? {}) as {
      name?: unknown;
      description?: unknown;
      parameters?: unknown;
    };
    if (typeof fn.name !== 'string' || fn.name.length === 0) continue;
    tools.push({
      name: fn.name,
      ...(typeof fn.description === 'string'
        ? { description: fn.description }
        : {}),
      ...(fn.parameters && typeof fn.parameters === 'object'
        ? { parameters: fn.parameters as Record<string, unknown> }
        : {}),
    });
  }
  return tools;
}

/**
 * Render a tool call the way the host does, for a `respond` hook answering a
 * request that declared tools.
 *
 * The host has one string to stream a reply through, so it collapses a
 * completion's tool calls into the message text as `<tool_call>` blocks and the
 * SDK reads them back into `message.tool_calls`. Returning the markup from
 * `respond` is therefore how a mock asks for a tool:
 *
 * ```ts
 * respond: (messages, request) => {
 *   const tool = request?.tools[0];
 *   if (!tool) return 'No tools were offered.';
 *   return `Looking that up. ${mockToolCall(tool.name, { city: 'Berlin' })}`;
 * }
 * ```
 *
 * Several calls in one reply are separated by a newline, as the host separates
 * them.
 */
export function mockToolCall(
  name: string,
  args: unknown = {},
  id = `call_mock_${Math.random().toString(36).slice(2, 10)}`,
): string {
  const argumentsJson =
    typeof args === 'string' ? args : JSON.stringify(args ?? {});
  return (
    `<tool_call>{"name":${JSON.stringify(name)},` +
    `"arguments":${argumentsJson},` +
    `"tool_call_id":${JSON.stringify(id)}}</tool_call>`
  );
}

/**
 * Flatten OpenAI-shaped request messages into Layla chat messages. Only the
 * fields the mock's `respond` hook can use survive: array content collapses to
 * its text parts, `developer` folds into `system`, and roles the protocol does
 * not know are skipped.
 */
function openAIMessagesToLayla(value: unknown): LaylaChatMessage[] {
  if (!Array.isArray(value)) return [];
  const messages: LaylaChatMessage[] = [];
  for (const entry of value) {
    const message = (entry ?? {}) as {
      role?: unknown;
      content?: unknown;
      name?: unknown;
    };
    const role = message.role === 'developer' ? 'system' : message.role;
    if (
      role !== 'system' &&
      role !== 'user' &&
      role !== 'assistant' &&
      role !== 'tool'
    ) {
      continue;
    }

    let content: string | null = null;
    if (typeof message.content === 'string') {
      content = message.content;
    } else if (Array.isArray(message.content)) {
      const text = message.content
        .filter(
          (part): part is { type: 'text'; text: string } =>
            !!part &&
            (part as { type?: unknown }).type === 'text' &&
            typeof (part as { text?: unknown }).text === 'string',
        )
        .map((part) => part.text)
        .join('\n');
      content = text.length > 0 ? text : null;
    }

    messages.push({
      role,
      content,
      ...(typeof message.name === 'string' ? { name: message.name } : {}),
    });
  }
  return messages;
}
const mockFileStoragePrefix = '@layla-network/sdk:mock:file:';

/** Placeholder Layla Cloud token the mock hands out when no handler is given. */
const mockCloudAccessToken = 'mock-layla-cloud-access-token';
const mockVoiceAudioDataUri =
  'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
const mockVoiceFilename = 'mock-voice.wav';
const mockVideoDataUri =
  'data:video/mp4;base64,AAAAHGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDE=';
// Ace-Step always renders at 48kHz. The mock invents a short fixed track length
// and a tiny latents blob so the raw passes have something to hand back.
const mockAceStepSampleRate = 48000;
const mockAceStepDurationSec = 30;
const mockAceStepLatentFrames = 4;
const mockAceStepAudioCodes = '3101,11837,2048,904';
const mockAceStepLatentsDataUri =
  'data:application/octet-stream;base64,AAAAAAAAAAAAAAAAAAAAAA==';
const MOCK_ACE_STEP_LYRICS = '[verse]\nMock lyrics for a mock song';
// The real host reports each track's true audio duration and ticks status
// roughly once per second. The mock invents a short fixed duration and ticks a
// little faster so a queue plays through quickly and the scrubber stays smooth.
const mockTrackDurationSec = 6;
const mockAudioTickMs = 250;

const mockFileStorageKey = (filename: string): string =>
  `${mockFileStoragePrefix}${filename}`;

/**
 * The simplest value a JSON Schema accepts, for the mock's default
 * out-of-band reply: `const`/first `enum` entry, else a type default, with
 * every required property of an object filled in. It only needs to be
 * plausible enough for a mini-app's validator; it is not a schema engine.
 */
function mockValueForSchema(schema: unknown): unknown {
  if (!schema || typeof schema !== 'object') return null;
  const s = schema as Record<string, unknown>;
  if ('const' in s) return s.const;
  if (Array.isArray(s.enum) && s.enum.length > 0) return s.enum[0];
  for (const key of ['anyOf', 'oneOf', 'allOf']) {
    const options = s[key];
    if (Array.isArray(options) && options.length > 0) {
      return mockValueForSchema(options[0]);
    }
  }
  const type = Array.isArray(s.type) ? s.type[0] : s.type;
  switch (type) {
    case 'object': {
      const properties =
        s.properties && typeof s.properties === 'object'
          ? (s.properties as Record<string, unknown>)
          : {};
      const required = Array.isArray(s.required) ? s.required : [];
      return Object.fromEntries(
        required
          .filter((name): name is string => typeof name === 'string')
          .map((name) => [name, mockValueForSchema(properties[name])]),
      );
    }
    case 'array':
      return [];
    case 'string':
      return 'mock';
    case 'number':
    case 'integer':
      return 0;
    case 'boolean':
      return false;
    default:
      return null;
  }
}

const storageErrorMessage = (error: unknown): string =>
  error instanceof Error
    ? error.message
    : 'Browser localStorage is not available.';

const writeStoredFile = (filename: string, contentBase64: string): void => {
  window.localStorage.setItem(mockFileStorageKey(filename), contentBase64);
};

const readStoredFile = (filename: string): string | undefined => {
  const contentBase64 = window.localStorage.getItem(mockFileStorageKey(filename));
  return contentBase64 === null ? undefined : contentBase64;
};

/** Best-effort removal; a missing or blocked localStorage has nothing to forget. */
const forgetStoredFile = (filename: string): void => {
  try {
    window.localStorage.removeItem(mockFileStorageKey(filename));
  } catch {
    // nothing stored
  }
};

const base64ToBytes = (contentBase64: string): Uint8Array<ArrayBuffer> => {
  const binary = window.atob(contentBase64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
};

const downloadFile = (
  filename: string,
  bytes: Uint8Array<ArrayBuffer>,
): void => {
  const blob = new Blob([bytes], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
};

/** Build a valid Character Card V2 with sensible mock defaults. */
export function makeMockCharacter(
  name: string,
  overrides: Partial<TavernCardV2['data']> = {},
): LaylaCharacter {
  return {
    id: `mock-${name.toLowerCase()}`,
    data: {
      spec: 'chara_card_v2',
      spec_version: '2.0',
      data: {
        name,
        description: `${name} is a mock character for local testing.`,
        personality: 'friendly, helpful',
        scenario: '',
        first_mes: `Hi, I'm ${name}.`,
        mes_example: '',
        creator_notes: 'Generated by layla mock.',
        system_prompt: '',
        post_history_instructions: '',
        alternate_greetings: [],
        tags: ['mock'],
        creator: 'layla-mock',
        character_version: '1.0',
        extensions: {},
        ...overrides,
      },
    }
  };
}

export function installLaylaMock(options: LaylaMockOptions = {}): LaylaMockHandle {
  if (typeof window === 'undefined') {
    throw new Error(
      'installLaylaMock needs a browser-like environment (window). ' +
      'In Node, run your test under jsdom or happy-dom.',
    );
  }

  const latencyMs = options.latencyMs ?? 150;
  const tokenDelayMs = options.tokenDelayMs ?? 40;
  const errorRate = options.errorRate ?? 0;
  const characters =
    options.characters ?? [makeMockCharacter('Aria'), makeMockCharacter('Kai')];
  const defaultChatHistory = characters
    .flatMap((character) => makeMockChatHistory(character.id))
    .map((entry, index) => ({ ...entry, id: index + 1 }));
  const defaultMemories = characters.flatMap((character, characterIndex) =>
    [0, 1].map((memoryIndex) => ({
      id: characterIndex * 2 + memoryIndex + 1,
      character_id: character.id,
      session_id: `mock-session-${characterIndex}`,
      rawText:
        memoryIndex === 0
          ? `${character.data.data.name} likes testing mini-app memory flows.`
          : `${character.data.data.name} keeps mock memories newest first.`,
      timestamp: Date.now() - (characterIndex * 2 + memoryIndex) * 60_000,
      summary:
        memoryIndex === 0
          ? 'Enjoys testing memory flows.'
          : 'Uses newest-first mock memories.',
      knowledgeGraphJSON: null,
    })),
  );
  const defaultPersona: LaylaPersona = {
    name: 'Mock User',
    description: 'A default mock persona for local browser development.',
  };
  const defaultPersonas: MockPersonaSource = Object.fromEntries(
    characters.map((character) => [
      character.id,
      {
        name: character.data.data.name,
        description:
          character.data.data.description ||
          character.data.data.personality ||
          `${character.data.data.name} is a mock persona.`,
      },
    ]),
  );
  const ttsVoices = options.ttsVoices ?? [
    {
      id: 'mock-voice-aria',
      type: 'mock',
      tags: ['female', 'warm', 'local-dev'],
      name: 'Mock Aria',
    },
    {
      id: 'mock-voice-kai',
      type: 'mock',
      tags: ['male', 'calm', 'local-dev'],
      name: 'Mock Kai',
    },
  ];
  const sttTranscript =
    options.sttTranscript === undefined
      ? 'Hello Layla, this is a mock speech transcript.'
      : options.sttTranscript;
  const imageGenerationModels = options.imageGenerationModels ?? [
    {
      id: 'mock-image-model-fast',
      name: 'Mock Turbo',
      description: 'A fast, low-step mock image model for local development.',
      capabilities: {
        ...MOCK_IMAGE_GEN_CAPABILITIES,
        negative_prompt: false,
        cfg: false,
        scheduler: false,
        img2img: false,
        size_range: null,
        size_presets: [{ width: 512, height: 512 }],
      },
      settings: {
        ...MOCK_IMAGE_GEN_SETTINGS,
        negative_prompt: null,
        steps: 4,
        cfg: null,
        scheduler: null,
        denoise_strength: null,
      },
    },
    {
      id: 'mock-image-model-quality',
      name: 'Mock Diffusion XL',
      description: 'A higher-quality mock image model for local development.',
      capabilities: { ...MOCK_IMAGE_GEN_CAPABILITIES },
      settings: { ...MOCK_IMAGE_GEN_SETTINGS },
    },
  ];
  const handleImageGenTag = createMockImageGenTagHandler(options.imageTagDictionaries);
  let imageGenTagQueue = Promise.resolve();
  const aceStepModels = options.aceStepModels ?? [
    { modelId: 'ace-step-v1.5-turbo', ready_for_use: true },
    { modelId: 'ace-step-v1.5-sft', ready_for_use: false },
    { modelId: 'mock-imported-ace-step', ready_for_use: true },
  ];

  const nightmareMobileModels = options.nightmareMobileModels ?? [
    { id: 'wan22_ti2v_turbo', name: 'Mock Wan 2.2 TI2V Turbo',
      description: 'Placeholder model for local development.', downloaded: true,
      start_image: 'optional', end_image: false,
      size_presets: [{ width: 1280, height: 704 }], size_multiple: 32,
      min_size: 320, max_size: 1280, max_area: 1280 * 704, trained_fps: 24,
      max_duration: 5, frame_options: [25, 49, 73, 97, 121], fps_options: [8, 12, 16, 24],
      max_frames: 121, control_frames: false, preview: true,
      settings: { negative_prompt: '', width: 1280, height: 704, frames: 121, fps: 24, seed: -1,
        denoise_strength: null, vace_strength: null, show_preview: false } },
    { id: 'wan22_i2v_a14b', name: 'Mock Wan 2.2 I2V A14B',
      description: 'An unavailable sample model.', downloaded: false,
      start_image: 'required', end_image: true,
      size_presets: [{ width: 1280, height: 720 }], size_multiple: 16,
      min_size: 320, max_size: 1280, max_area: 1280 * 720, trained_fps: 16,
      max_duration: 3, frame_options: [17, 33, 49], fps_options: [8, 12, 16, 24],
      max_frames: 49, control_frames: false, preview: null, settings: null },
  ] satisfies MockNightmareMobileModel[];

  // The single in-flight generation, mirroring the SDK's one-active-job model.
  let current: { cancelled: boolean } | null = null;
  // Out-of-band generations run beside chat streams, so they are tracked (and
  // cancelled) by the correlation id the SDK stamped on the request.
  const outOfBand = new Map<string, { cancelled: boolean }>();
  // The in-flight image generation. Its id is echoed on the cancel error so
  // that error fails only the image request.
  let currentImage: { cancelled: boolean; id?: string } | null = null;
  let currentSpeech: { cancelled: boolean } | null = null;
  let backgroundAudio: {
    queueAudioFiles: string[];
    currentIndex: number;
    playing: boolean;
    currentTime: number;
    duration: number;
  } | null = null;
  let backgroundAudioTimer: ReturnType<typeof setInterval> | null = null;

  const log = (...a: unknown[]) => {
    if (options.debug) console.log('[layla-mock]', ...a);
  };

  /** RN -> web: dispatch an event exactly the way the WebView host does. */
  const emit = (event: LaylaApiEvent & { id?: string }): void => {
    log('RN->web', event);
    window.dispatchEvent(new MessageEvent('message', { data: JSON.stringify(event) }));
  };

  const emitError = (message: string) =>
    emit({ event: 'on_error', data: { message } });

  const shouldError = () => errorRate > 0 && Math.random() < errorRate;

  const tokenize = (text: string): string[] =>
    text.match(/\S+\s*/g) ?? (text ? [text] : []);

  const defaultReply = (messages: LaylaChatMessage[]): string => {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    const said = lastUser?.content ?? '(nothing)';
    const image = lastUser?.image_base64
      ? ' You also attached an image.'
      : '';
    return (
      `This is a mock Layla response. You said: "${said}".${image} ` +
      `Tokens stream one at a time so you can exercise your streaming UI, ` +
      `cancellation, and the final-content promise.`
    );
  };

  async function* tokenSource(
    messages: LaylaChatMessage[],
    request: MockChatRequest | null,
  ): AsyncGenerator<string> {
    const produced = options.respond
      ? await options.respond(messages, request)
      : defaultReply(messages);

    if (typeof produced === 'string') {
      yield* tokenize(produced);
      return;
    }
    if (Array.isArray(produced)) {
      yield* produced;
      return;
    }
    if (produced && typeof produced === 'object') {
      if (Symbol.asyncIterator in produced) {
        yield* produced as AsyncIterable<string>;
        return;
      }
      if (Symbol.iterator in produced) {
        yield* produced as Iterable<string>;
      }
    }
  }

  /**
   * `send_message_v2` carries the raw OpenAI request body as a string, so the
   * mock unpacks it into the chat messages the `respond` hook is written
   * against — flattening OpenAI's content parts the same way the v1 payload
   * already arrives flattened.
   */
  function handleSendV2(raw: string): Promise<void> {
    let messages: LaylaChatMessage[] = [];
    let request: MockChatRequest | null = null;
    try {
      const body = JSON.parse(raw) as Record<string, unknown>;
      messages = openAIMessagesToLayla(body.messages);
      request = { body, tools: readTools(body.tools) };
    } catch {
      // Fall through with no messages; `respond` still gets to answer.
    }
    return handleSend(messages, request);
  }

  async function handleSend(
    messages: LaylaChatMessage[],
    request: MockChatRequest | null = null,
  ): Promise<void> {
    const gen = { cancelled: false };
    current = gen;
    try {
      await delay(latencyMs);
      if (gen.cancelled) return; // cancel ack already emitted

      if (shouldError()) {
        emitError('Simulated model error');
        return;
      }

      let snapshot = '';
      for await (const delta of tokenSource(messages, request)) {
        if (gen.cancelled) return;
        snapshot += delta;
        emit({ event: 'on_message', data: { msg: snapshot, delta } });
        await delay(tokenDelayMs);
        if (gen.cancelled) return;
      }
      emit({ event: 'on_message_end', data: { msg: snapshot } });
    } finally {
      if (current === gen) current = null;
    }
  }

  function handleCancel(id?: string): void {
    const oob = id === undefined ? undefined : outOfBand.get(id);
    if (oob) {
      // A cancelled out-of-band message ends in on_error, echoing the id so it
      // fails only that request and not a chat stream running beside it.
      if (!oob.cancelled) {
        oob.cancelled = true;
        queueMicrotask(() =>
          emit({
            event: 'on_error',
            data: { message: 'Out-of-band message cancelled' },
            id,
          } as LaylaApiEvent),
        );
      }
      return;
    }
    // Native contract: stop generating, then send the terminating on_message_end
    // that the SDK waits on before starting the next queued request. Emit it
    // asynchronously — a real RN bridge never delivers events synchronously
    // inside postMessage, and doing so here would re-enter the SDK's bridge.
    if (current && !current.cancelled) {
      current.cancelled = true;
      queueMicrotask(() => emit({ event: 'on_message_end', data: null }));
    }
    // Like the host, `cancel` also stops image generation, whichever request
    // it was sent for. A stopped image ends in on_error, as on the host.
    if (currentImage && !currentImage.cancelled) {
      currentImage.cancelled = true;
      const imageId = currentImage.id;
      queueMicrotask(() =>
        emit({
          event: 'on_error',
          data: { message: 'Generation cancelled' },
          id: imageId,
        } as LaylaApiEvent),
      );
    }
  }

  async function handleGetCharacters(data: { offset: number; limit: number }): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated characters error');
      return;
    }

    const { offset, limit } = data;
    emit({
      event: 'on_get_characters_response',
      data: characters.slice(offset, offset + limit),
    });
  }

  async function handleGetCharacterImage(data: { character_id: string }): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated character image error');
      return;
    }
    // This mock doesn't support images, but we have to return something valid.
    emit({
      event: 'on_get_character_image_response',
      data: {
        character_id: data.character_id,
        image_data_base64: 'https://picsum.photos/id/237/200/300',    // we return a url for mock, since we usually use this as the "src" of an <img> tag, it should work fine as a mock
      },
    });
  }

  const flattenChatHistorySource = (
    source: MockChatHistorySource,
  ): LaylaChatHistoryEntry[] =>
    Array.isArray(source) ? source : Object.values(source).flat();

  const chatHistory = flattenChatHistorySource(
    options.chatHistory ?? defaultChatHistory,
  ).map((entry) => ({ ...entry }));

  const flattenMemorySource = (
    source: MockMemorySource,
  ): LaylaMemory[] =>
    Array.isArray(source) ? source : Object.values(source).flat();

  const memories = flattenMemorySource(
    options.memories ?? defaultMemories,
  ).map((entry) => ({ ...entry }));
  const persona = { ...(options.persona ?? defaultPersona) };
  const personas: MockPersonaSource = {
    ...defaultPersonas,
    ...(options.personas ?? {}),
  };
  const scheduledChatMessages = (options.scheduledChatMessages ?? []).map(
    (entry) => ({ ...entry }),
  );
  const scheduledNotifications = (options.scheduledNotifications ?? []).map(
    (entry) => ({ ...entry }),
  );
  let nextScheduledNotificationId = 1;
  const inferenceEngines = options.inferenceEngines ?? [
    'mock-default',
    'mock-fast',
    'mock-quality',
  ];
  const executionContext: LaylaExecutionContext = options.executionContext ?? {
    app_version: 'mock',
    character: null,
    session_id: null,
  };
  let selectedInferenceEngine: string | null = null;

  const customBackgroundAudio: LaylaMockBackgroundAudioController | null =
    options.backgroundAudio
      ? options.backgroundAudio({
          emitStatus: (data) =>
            emit({ event: 'on_background_audio_status', data }),
          emitTrackChanged: (data) =>
            emit({ event: 'on_background_audio_track_changed', data }),
          emitFinished: () =>
            emit({ event: 'on_background_audio_finished', data: null }),
        })
      : null;

  async function getChatHistoryEntries(data: {
    session_id: string;
    offset: number;
    limit: number;
  }): Promise<LaylaChatHistoryEntry[]> {
    return chatHistory.filter(
      (entry) => entry.session_id === data.session_id,
    ).sort((a, b) => b.timestamp - a.timestamp);
  }

  function getChatSessions(characterId: string): MockChatSession[] {
    const bySession = new Map<string, LaylaChatHistoryEntry[]>();

    for (const entry of chatHistory) {
      const session = bySession.get(entry.session_id);
      if (session) session.push(entry);
      else bySession.set(entry.session_id, [entry]);
    }

    return [...bySession.entries()]
      .filter(([, entries]) =>
        entries.some((entry) => entry.character_id === characterId),
      )
      .map(([sessionId, entries]) => {
        const [latest] = [...entries].sort((a, b) => b.timestamp - a.timestamp);

        return {
          session_id: sessionId,
          last_message_timestamp: latest?.timestamp ?? 0,
          last_message_content: latest?.content ?? '',
        };
      })
      .sort((a, b) => b.last_message_timestamp - a.last_message_timestamp);
  }

  async function handleGetChatHistory(data: {
    session_id: string;
    offset: number;
    limit: number;
  }): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated chat history error');
      return;
    }

    const history = await getChatHistoryEntries(data);
    emit({
      event: 'on_get_chat_history_response',
      data: {
        session_id: data.session_id,
        messages: history.slice(data.offset, data.offset + data.limit),
      },
    });
  }

  async function handleSaveChatMessage(
    message: LaylaApiSaveChatMessage['data'],
  ): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated save chat message error');
      return;
    }

    const existingIndex =
      message.id > 0
        ? chatHistory.findIndex((entry) => entry.id === message.id)
        : -1;
    if (message.id > 0 && existingIndex < 0) {
      emitError(`Chat history entry ${message.id} does not exist`);
      return;
    }

    const saved: LaylaApiEvent_onSaveChatMessageResponse['data'] = {
      ...message,
      id: message.id > 0
        ? message.id
        : chatHistory.reduce((maxId, entry) => Math.max(maxId, entry.id), 0) + 1,
      timestamp: message.timestamp > 0 ? message.timestamp : Date.now(),
      content: message.message,
      role: message.character_id === 'user' ? 'user' : 'assistant',
    };
    const existing = chatHistory[existingIndex];
    const historyEntry: LaylaChatHistoryEntry = {
      id: saved.id,
      character_id: saved.character_id,
      session_id: saved.session_id,
      timestamp: saved.timestamp,
      content: saved.message,
      role: saved.role,
      ...(existing?.image_base64 !== undefined
        ? { image_base64: existing.image_base64 }
        : {}),
    };

    if (existingIndex >= 0) chatHistory[existingIndex] = historyEntry;
    else chatHistory.push(historyEntry);

    emit({
      event: 'on_save_chat_message_response',
      data: saved,
    });
  }

  async function handleGetImageGenerationModels(): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated image generation models error');
      return;
    }

    emit({
      event: 'on_get_image_generation_models_response',
      data: imageGenerationModels.map((model) => ({ ...model })),
    });
  }

  function enqueueImageGenTag(request: MockImageGenTagRequest, id?: string): void {
    imageGenTagQueue = imageGenTagQueue.then(async () => {
      await delay(latencyMs);
      if (!installed) return;
      if (shouldError()) throw new Error('Simulated image generation tag error');
      emit({ ...handleImageGenTag(request), id });
    }).catch((error: unknown) => {
      emit({ event: 'on_error', data: { message: error instanceof Error ? error.message : String(error) }, id });
    });
  }

  async function handleGenerateImage(
    data: LaylaApiGenerateImage['data'],
    id?: string,
  ): Promise<void> {
    // Requested settings override the model's; the mock does not check capabilities.
    const model = imageGenerationModels.find((m) => m.id === data.model_id) ?? imageGenerationModels[0];
    const settings: LaylaImageGenSettings = { ...(model?.settings ?? MOCK_IMAGE_GEN_SETTINGS) };
    for (const key of MOCK_IMAGE_GEN_SETTING_KEYS) {
      const value = data[key];
      if (value !== undefined && value !== null) Object.assign(settings, { [key]: value });
    }
    if (settings.seed === -1) settings.seed = Math.floor(Math.random() * 999999) + 1;

    const gen = { cancelled: false, id };
    currentImage = gen;
    try {
      await delay(latencyMs);
      if (gen.cancelled) return; // cancel error already emitted
      if (shouldError()) {
        emitError('Simulated image generation error');
        return;
      }

      // Simulate progress events
      const totalSteps = 5;
      for (let step = 1; step <= totalSteps; step++) {
        await delay(latencyMs);
        if (gen.cancelled) return;
        emit({
          event: 'on_generate_image_progress',
          data: {
            status: `Generating image... (${step}/${totalSteps})`,
            steps: step,
            total_steps: totalSteps,
            phase: 'sampling',
            phase_step: step,
            phase_total: totalSteps,
            preview: settings.show_preview ? MOCK_IMAGE_PREVIEW : null,
          },
        });
      }

      // Emit the final image response (using a placeholder image URL for the mock)
      emit({
        event: 'on_generate_image_response',
        data: {
          image_data_base64: 'https://picsum.photos/200/300', // Placeholder image URL for the mock
          model_id: model?.id ?? 'mock-image-model',
          settings,
        },
      });
    } finally {
      if (currentImage === gen) currentImage = null;
    }
  }

  async function handleNeodragonGenerateVideo(
    data: LaylaApiNeodragonGenerateVideo['data'],
  ): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated video generation error');
      return;
    }

    const reportProgress = (progress: MockNeodragonGenerateVideoProgress) =>
      emit({ event: 'on_neodragon_generate_video_progress', data: progress });

    if (options.neodragonGenerateVideo) {
      const result = await options.neodragonGenerateVideo(
        { ...data },
        reportProgress,
      );
      emit({ event: 'on_neodragon_generate_video_response', data: result });
      return;
    }

    const stages = ['loading', 'text', 'sampling', 'decoding'];
    for (let index = 0; index < stages.length; index++) {
      await delay(latencyMs);
      reportProgress({
        stage: stages[index],
        current: 1,
        total: 1,
        fraction: 1,
      });
    }

    const fps = data.fps ?? 24;
    const frameCount = 49;
    const upscale = data.upscale ?? true;
    emit({
      event: 'on_neodragon_generate_video_response',
      data: {
        video_data_base64: mockVideoDataUri,
        seed: data.seed ?? 1234,
        width: upscale ? 1024 : 512,
        height: upscale ? 640 : 320,
        frame_count: frameCount,
        fps,
        duration_ms: Math.round((frameCount / fps) * 1000),
        generation_time_ms: stages.length * latencyMs,
      },
    });
  }

  async function handleNightmareMobileGetModels(id?: string): Promise<void> {
    await delay(latencyMs);
    const event: LaylaApiEvent = shouldError()
      ? { event: 'on_error', data: { message: 'Simulated Nightmare Mobile models error' } }
      : { event: 'on_nightmaremobile_get_models_response', data: nightmareMobileModels };
    emit(id === undefined ? event : { ...event, id });
  }

  async function handleNightmareMobileGenerateVideo(
    data: LaylaApiNightmareMobileGenerateVideo['data'],
    id?: string,
  ): Promise<void> {
    const reply = (event: LaylaApiEvent) => emit(id === undefined ? event : { ...event, id });
    try {
      await delay(latencyMs);
      if (shouldError()) throw new Error('Simulated Nightmare Mobile generation error');
      const reportProgress = (progress: MockNightmareMobileProgress) =>
        reply({ event: 'on_nightmaremobile_generate_video_progress', data: progress });
      let result: MockNightmareMobileResult;
      if (options.nightmareMobileGenerateVideo) {
        result = await options.nightmareMobileGenerateVideo({ ...data }, reportProgress);
      } else {
        const model = nightmareMobileModels.find((entry) => entry.id === data.model_id);
        if (!model?.downloaded) throw new Error('Nightmare Mobile model is not downloaded');
        reportProgress({ stage: 'loading' });
        reportProgress({ stage: 'preparing' });
        await delay(latencyMs);
        // Requested settings override the saved ones; the mock does not apply the model's limits.
        const saved = model.settings;
        const showPreview = data.show_preview ?? saved?.show_preview ?? false;
        reportProgress({
          stage: 'sampling', pass: 1, total_passes: 1, step: 1, total_steps: 4,
          ...(showPreview ? { preview: MOCK_IMAGE_PREVIEW } : {}),
        });
        reportProgress({ stage: 'decoding' });
        const frameCount = data.frames ?? saved?.frames ?? model.frame_options[0] ?? 25;
        const fps = data.fps ?? saved?.fps ?? model.trained_fps;
        const width = data.width ?? saved?.width ?? model.size_presets[0]?.width ?? 1280;
        const height = data.height ?? saved?.height ?? model.size_presets[0]?.height ?? 704;
        const requestedSeed = data.seed ?? saved?.seed ?? -1;
        const seed = String(requestedSeed) === '-1' ? '1234' : String(requestedSeed);
        reportProgress({ stage: 'encoding', frame: frameCount, total_frames: frameCount });
        reportProgress({ stage: 'saving' });
        result = {
          model_id: data.model_id, video_data_base64: mockVideoDataUri,
          seed, width, height,
          frame_count: frameCount, fps, duration_ms: Math.round(frameCount / fps * 1000),
          generation_time_ms: 2 * latencyMs,
          settings: {
            negative_prompt: data.negative_prompt ?? saved?.negative_prompt ?? '',
            width, height, frames: frameCount, fps, seed,
            denoise_strength: data.denoise_strength ?? saved?.denoise_strength ?? null,
            vace_strength: data.vace_strength ?? saved?.vace_strength ?? null,
            show_preview: showPreview,
          },
        };
      }
      reply({ event: 'on_nightmaremobile_generate_video_response', data: result });
    } catch (error) {
      reply({ event: 'on_error', data: { message: error instanceof Error ? error.message : String(error) } });
    }
  }

  async function handleRunAgent(data: LaylaApiRunAgent['data'], id?: string): Promise<void> {
    const reply = (event: LaylaApiEvent) => emit(id === undefined ? event : { ...event, id });
    try {
      await delay(latencyMs);
      if (shouldError()) throw new Error('Simulated agent run error');
      const reportProgress = (progress: MockRunAgentProgress) =>
        reply({ event: 'on_run_agent_progress', data: progress });
      let result: MockRunAgentResult;
      if (options.runAgent) {
        result = await options.runAgent({ ...data }, reportProgress);
      } else {
        if ((data.agent_id === undefined) === (data.agent === undefined)) {
          throw new Error('Give exactly one of agent_id and agent');
        }
        const agentId = data.agent_id ?? String(data.agent?.id ?? 'mock-agent');
        const agentName = data.agent_id ?? String(data.agent?.name ?? 'Mock agent');
        const step = { run_id: 'mock-run', agent_id: agentId, agent_name: agentName, error: null };
        const tool = { tool_index: 0, tool_id: 'echo', tool_name: 'Echo' };
        reportProgress({ ...step, type: 'agent_started', tool_index: null, tool_id: null, tool_name: null, status: 'Starting' });
        reportProgress({ ...step, ...tool, type: 'tool_started', status: 'Running Echo' });
        await delay(latencyMs);
        reportProgress({ ...step, ...tool, type: 'tool_finished', status: 'Finished Echo' });
        result = { ...step, output: data.input ?? '', img_path: null };
      }
      reply({ event: 'on_run_agent_response', data: result });
    } catch (error) {
      reply({ event: 'on_error', data: { message: error instanceof Error ? error.message : String(error) } });
    }
  }

  async function handleAceStepGetModels(): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated Ace-Step models error');
      return;
    }

    emit({
      event: 'on_ace_step_get_models_response',
      data: aceStepModels.map((model) => ({ ...model })),
    });
  }

  async function handleAceStepGenerate(
    data: LaylaApiAceStepGenerate['data'],
  ): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated music generation error');
      return;
    }

    if (options.aceStepGenerate) {
      const result = await options.aceStepGenerate(
        { ...data },
        (progress) =>
          emit({ event: 'on_ace_step_generate_progress', data: progress }),
      );
      emit({ event: 'on_ace_step_generate_response', data: result });
      return;
    }

    // Simulate progress events
    const totalSteps = 5;
    for (let step = 1; step <= totalSteps; step++) {
      await delay(latencyMs);
      emit({
        event: 'on_ace_step_generate_progress',
        data: {
          progress: step / totalSteps,
          status: 'Generating music',
          current: step,
          total: totalSteps,
        },
      });
    }

    // Emit the final music response (using a tiny placeholder WAV for the mock)
    emit({
      event: 'on_ace_step_generate_response',
      data: {
        audio_data_base64: mockVoiceAudioDataUri,
      },
    });
  }

  /**
   * Stream a few canned ticks for one raw Ace-Step pass. A raw pass has no
   * defined share of a larger whole, so `progress` stays null and only
   * `current`/`total` move — exactly what the real host does.
   */
  async function emitAceStepPassProgress(status: string): Promise<void> {
    const total = 3;
    for (let current = 1; current <= total; current++) {
      await delay(latencyMs);
      emit({
        event: 'on_ace_step_generate_progress',
        data: { progress: null, status, current, total },
      });
    }
  }

  const reportAceStepProgress = (progress: MockAceStepGenerateProgress) =>
    emit({ event: 'on_ace_step_generate_progress', data: progress });

  async function handleAceStepLm(
    data: LaylaApiAceStepLm['data'],
  ): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated Ace-Step LM error');
      return;
    }

    if (options.aceStepLm) {
      const result = await options.aceStepLm(data, reportAceStepProgress);
      emit({ event: 'on_ace_step_lm_response', data: result });
      return;
    }

    await emitAceStepPassProgress('Enriching prompt');

    const request = data.request ?? {};
    const batch = Math.max(1, Math.min(9, request.lm_batch_size ?? 1));
    const requests: MockAceStepRequest[] = [];
    for (let i = 0; i < batch; i++) {
      requests.push({
        ...request,
        lyrics: request.lyrics ?? MOCK_ACE_STEP_LYRICS,
        audio_codes: request.audio_codes ?? mockAceStepAudioCodes,
        bpm: request.bpm ?? 120,
        keyscale: request.keyscale ?? 'C major',
        timesignature: request.timesignature ?? '4/4',
        duration: request.duration ?? mockAceStepDurationSec,
        seed:
          request.seed !== undefined && request.seed >= 0
            ? request.seed
            : 1234 + i,
      });
    }

    emit({ event: 'on_ace_step_lm_response', data: { requests } });
  }

  async function handleAceStepSynth(
    data: LaylaApiAceStepSynth['data'],
  ): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated Ace-Step synth error');
      return;
    }

    if (options.aceStepSynth) {
      const result = await options.aceStepSynth(data, reportAceStepProgress);
      emit({ event: 'on_ace_step_synth_response', data: result });
      return;
    }

    await emitAceStepPassProgress('Rendering audio');

    const request = data.request ?? {};
    const seed =
      request.seed !== undefined && request.seed >= 0 ? request.seed : 4321;
    const durationSeconds = request.duration ?? mockAceStepDurationSec;

    emit({
      event: 'on_ace_step_synth_response',
      data: {
        audio_data_base64: mockVoiceAudioDataUri,
        seed,
        sample_rate: mockAceStepSampleRate,
        num_samples: Math.round(durationSeconds * mockAceStepSampleRate),
        duration_seconds: durationSeconds,
        request: { ...request, seed },
      },
    });
  }

  async function handleAceStepUnderstand(
    data: LaylaApiAceStepUnderstand['data'],
  ): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated Ace-Step understand error');
      return;
    }

    if (options.aceStepUnderstand) {
      const result = await options.aceStepUnderstand(
        data,
        reportAceStepProgress,
      );
      emit({ event: 'on_ace_step_understand_response', data: result });
      return;
    }

    await emitAceStepPassProgress('Analyzing audio');

    // Latents come back only when asked for, and never when the caller supplied
    // them — the bytes would be the ones just passed in.
    const withLatents =
      Boolean(data.return_latents) && !data.src_latents_base64;

    emit({
      event: 'on_ace_step_understand_response',
      data: {
        request: {
          ...(data.request ?? {}),
          caption: 'mock lo-fi hip-hop, warm vinyl crackle, mellow piano',
          lyrics: '[instrumental]',
          audio_codes: mockAceStepAudioCodes,
          bpm: 84,
          keyscale: 'F minor',
          timesignature: '4/4',
          duration: mockAceStepDurationSec,
        },
        latents_base64: withLatents ? mockAceStepLatentsDataUri : null,
        latent_frames: withLatents ? mockAceStepLatentFrames : 0,
        duration_seconds: mockAceStepDurationSec,
      },
    });
  }

  async function handleAceStepVae(
    data: LaylaApiAceStepVae['data'],
  ): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated Ace-Step VAE error');
      return;
    }

    if (options.aceStepVae) {
      const result = await options.aceStepVae(data, reportAceStepProgress);
      emit({ event: 'on_ace_step_vae_response', data: result });
      return;
    }

    // The direction follows whichever input was supplied, like the real host.
    const decode = !data.audio_data_base64 && Boolean(data.latents_base64);
    await emitAceStepPassProgress(decode ? 'Decoding audio' : 'Encoding audio');

    emit({
      event: 'on_ace_step_vae_response',
      data: {
        direction: decode ? 'decode' : 'encode',
        latents_base64: decode ? null : mockAceStepLatentsDataUri,
        audio_data_base64: decode ? mockVoiceAudioDataUri : null,
        sample_rate: mockAceStepSampleRate,
        duration_seconds: mockAceStepDurationSec,
        latent_frames: decode ? null : mockAceStepLatentFrames,
        num_samples: decode
          ? Math.round(mockAceStepDurationSec * mockAceStepSampleRate)
          : null,
      },
    });
  }

  async function handleUpdateCharacter(data: {
    character_id: string;
    character_data: TavernCardV2;
  }): Promise<void> {
    void data.character_data;
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated character update error');
      return;
    }

    emit({
      event: 'on_update_character_response',
      data: {
        character_id: data.character_id,
      },
    });
  }

  const decisionModelStatus: LaylaApiEvent_onGetDecisionModelStatusResponse['data'] = {
    available: true,
    provider: 'mock',
    local: true,
    max_options: 24,
    max_input_tokens: 1024,
    ...options.decisionModelStatus,
  };

  async function handleGetDecisionModelStatus(): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated decision model status error');
      return;
    }
    emit({ event: 'on_get_decision_model_status_response', data: { ...decisionModelStatus } });
  }

  /** The mock's own answer to a question: undecided, evenly spread over its options. */
  function undecidedAnswer(
    question: LaylaApiMakeDecision['data']['questions'][string],
  ): LaylaDecisionAnswer {
    const text = (value: unknown) =>
      value === null || value === undefined
        ? ''
        : typeof value === 'string'
          ? value
          : JSON.stringify(value);
    if (question.type === 'noul') return { type: 'noul', noul: 0.5 };
    if (question.type === 'choice') {
      const names = Array.isArray(question.criteria)
        ? question.criteria
        : Object.keys(question.criteria ?? {});
      return {
        type: 'choice',
        choice: names[0] ?? '',
        confidence: 0,
        probabilities: Object.fromEntries(names.map((name) => [name, 1 / names.length])),
      };
    }
    const levels = (question.criteria ?? []).map(text);
    return {
      type: 'score',
      score: (levels.length - 1) / 2,
      confidence: 0,
      legend: Object.fromEntries(levels.map((level, i) => [String(i), level])),
      probabilities: Object.fromEntries(levels.map((_, i) => [String(i), 1 / levels.length])),
    };
  }

  async function handleMakeDecision(data: LaylaApiMakeDecision['data']): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated decision error');
      return;
    }
    if (!decisionModelStatus.available) {
      emitError('Error processing Layla API message: the decision model is not installed');
      return;
    }
    const questions = data?.questions ?? {};
    if (Object.keys(questions).length === 0) {
      emitError('Error processing Layla API message: make_decision needs at least one question');
      return;
    }
    let response: LaylaApiEvent_onMakeDecisionResponse['data'];
    try {
      response = options.makeDecision
        ? await options.makeDecision(data)
        : {
            model: decisionModelStatus.provider,
            answers: Object.fromEntries(
              Object.entries(questions).map(([name, question]) => [name, undecidedAnswer(question)]),
            ),
            usage: { input_tokens: 0, output_tokens: 0 },
          };
    } catch (error) {
      // A handler that throws fails the request, as the host does, instead of leaving it pending.
      emitError(error instanceof Error ? error.message : String(error));
      return;
    }
    emit({ event: 'on_make_decision_response', data: response });
  }

  async function handleGetSentiment(_: { text: string }): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated sentiment analysis error');
      return;
    }
    
    // This mock doesn't do real sentiment analysis, we return random values for demonstration purposes.
    emit({
      event: 'on_get_sentiment_response',
      data: {
        sentiment_values: {
          admiration: Math.random(),
          amusement: Math.random(),
          anger: Math.random(),
          annoyance: Math.random(),
          approval: Math.random(),
          caring: Math.random(),
          confusion: Math.random(),
          curiosity: Math.random(),
          desire: Math.random(),
          disappointment: Math.random(),
          disapproval: Math.random(),
          disgust: Math.random(),
          embarrassment: Math.random(),
          excitement: Math.random(),
          fear: Math.random(),
          gratitude: Math.random(),
          grief: Math.random(),
          joy: Math.random(),
          love: Math.random(),
          nervousness: Math.random(),
          optimism: Math.random(),
          pride: Math.random(),
          realization: Math.random(),
          relief: Math.random(),
          remorse: Math.random(),
          sadness: Math.random(),
          surprise: Math.random(),
          neutral: Math.random(),
        },
      },
    });
  }

  async function handleGetChatSessions(data: {
    character_id: string;
    offset: number;
    limit: number;
  }): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated chat sessions error');
      return;
    }

    const sessions = getChatSessions(data.character_id);

    emit({
      event: 'on_get_chat_sessions_response',
      data: {
        character_id: data.character_id,
        sessions: sessions.slice(data.offset, data.offset + data.limit),
      },
    });
  }

  // Files too large for localStorage (and parts of a split save, while they
  // are assembled) live here until the page reloads. Checked before
  // localStorage by every file handler.
  const memoryFiles = new Map<string, Uint8Array<ArrayBuffer>>();

  const currentFileBytes = (
    filename: string,
  ): Uint8Array<ArrayBuffer> | null => {
    const inMemory = memoryFiles.get(filename);
    if (inMemory) return inMemory;
    const stored = readStoredFile(filename);
    return stored === undefined ? null : base64ToBytes(stored);
  };

  async function handleSaveFile(data: {
    filename: string;
    content_base64: string;
    share: boolean;
    append?: boolean;
  }): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated file save error');
      return;
    }

    const append = data.append === true;
    if (options.saveFile) {
      const result = await options.saveFile({
        filename: data.filename,
        contentBase64: data.content_base64,
        share: data.share,
        append,
      });
      emit({ event: 'on_save_file_response', data: result });
      return;
    }

    try {
      const part = base64ToBytes(data.content_base64);
      const previous = append ? currentFileBytes(data.filename) : null;
      let bytes = part;
      if (previous) {
        bytes = new Uint8Array(previous.length + part.length);
        bytes.set(previous);
        bytes.set(part, previous.length);
      }

      let message: string;
      if (data.share) {
        downloadFile(data.filename, bytes);
        // A shared file was never kept by the mock; drop the assembled parts.
        if (append) {
          memoryFiles.delete(data.filename);
          forgetStoredFile(data.filename);
        }
        message =
          'Downloaded by the browser mock; share sheets are not available in browsers.';
      } else {
        try {
          writeStoredFile(data.filename, bytesToBase64(bytes));
          memoryFiles.delete(data.filename);
          message = 'Saved to browser localStorage.';
        } catch {
          memoryFiles.set(data.filename, bytes);
          forgetStoredFile(data.filename);
          message =
            'Too large for browser localStorage; the mock keeps it in memory until the page reloads.';
        }
      }

      emit({
        event: 'on_save_file_response',
        data: {
          filename: data.filename,
          success: true,
          message,
          size: bytes.length,
        },
      });
    } catch (error) {
      emit({
        event: 'on_save_file_response',
        data: {
          filename: data.filename,
          success: false,
          message:
            error instanceof Error ? error.message : 'Unable to save file.',
        },
      });
    }
  }

  const toDataUri = (contentBase64: string): string =>
    contentBase64.startsWith('data:')
      ? contentBase64
      : `data:application/octet-stream;base64,${contentBase64}`;

  async function handleReadFile(data: {
    filename: string;
  }): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated file read error');
      return;
    }

    if (options.readFile) {
      const result = await options.readFile({ filename: data.filename });
      emit({ event: 'on_read_file_response', data: result });
      return;
    }

    let contentBase64: string | undefined;
    let message: string | undefined;

    const inMemory = memoryFiles.get(data.filename);
    try {
      contentBase64 = inMemory
        ? bytesToBase64(inMemory)
        : readStoredFile(data.filename);
    } catch (error) {
      message = storageErrorMessage(error);
    }

    emit({
      event: 'on_read_file_response',
      data: {
        filename: data.filename,
        content_base64:
          contentBase64 === undefined ? null : toDataUri(contentBase64),
        ...(contentBase64 === undefined
          ? { message: message ?? 'File not found in browser localStorage.' }
          : {}),
      },
    });
  }

  const normalizeDirPath = (path: string): string =>
    path.replace(/^[./]+/, '').replace(/\/+$/, '');

  // The browser mock has no real filesystem: files live flat in localStorage
  // keyed by their full path. We derive a virtual directory tree from those
  // keys so `list_dir` can report immediate children (files and directories).
  function storedFilePaths(): string[] {
    const paths = new Set(memoryFiles.keys());
    for (let index = 0; index < window.localStorage.length; index++) {
      const key = window.localStorage.key(index);
      if (key && key.startsWith(mockFileStoragePrefix)) {
        paths.add(key.slice(mockFileStoragePrefix.length));
      }
    }
    return [...paths];
  }

  async function handleListDir(data: { path: string }): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated list directory error');
      return;
    }

    if (options.listDir) {
      const result = await options.listDir({ path: data.path });
      emit({ event: 'on_list_dir_response', data: result });
      return;
    }

    const prefix = normalizeDirPath(data.path);
    const base = prefix === '' ? '' : `${prefix}/`;
    const seen = new Map<string, boolean>();

    for (const filePath of storedFilePaths()) {
      if (base !== '' && !filePath.startsWith(base)) continue;
      const remainder = filePath.slice(base.length);
      if (remainder === '') continue;
      const slash = remainder.indexOf('/');
      if (slash === -1) {
        seen.set(`${base}${remainder}`, false);
      } else {
        seen.set(`${base}${remainder.slice(0, slash)}`, true);
      }
    }

    emit({
      event: 'on_list_dir_response',
      data: Array.from(seen, ([path, is_dir]) => ({ path, is_dir })),
    });
  }

  async function handleDeleteFileOrDir(data: { path: string }): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated delete error');
      return;
    }

    if (options.deleteFileOrDir) {
      try {
        await options.deleteFileOrDir({ path: data.path });
        emit({ event: 'on_delete_file_or_dir_response', data: null });
      } catch (error) {
        emitError(
          error instanceof Error
            ? error.message
            : 'Unable to delete file or directory.',
        );
      }
      return;
    }

    const target = normalizeDirPath(data.path);
    try {
      for (const filePath of storedFilePaths()) {
        if (filePath === target || filePath.startsWith(`${target}/`)) {
          memoryFiles.delete(filePath);
          window.localStorage.removeItem(mockFileStorageKey(filePath));
        }
      }
      emit({ event: 'on_delete_file_or_dir_response', data: null });
    } catch (error) {
      emitError(storageErrorMessage(error));
    }
  }

  async function handleUnloadModel(): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated unload error');
      return;
    }

    try {
      await options.unloadModel?.();
      emit({ event: 'on_unload_model_response', data: null });
    } catch (error) {
      emitError(
        error instanceof Error ? error.message : 'Unable to unload the models.',
      );
    }
  }

  async function handleGetMemories(data: {
    character_id: string;
    offset: number;
    limit: number;
    min_timestamp?: number;
    max_timestamp?: number;
  }): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated memories error');
      return;
    }

    const filtered = memories
      .filter((memory) => memory.character_id === data.character_id)
      .filter((memory) =>
        data.min_timestamp === undefined
          ? true
          : memory.timestamp > data.min_timestamp,
      )
      .filter((memory) =>
        data.max_timestamp === undefined
          ? true
          : memory.timestamp < data.max_timestamp,
      )
      .sort((a, b) => b.timestamp - a.timestamp);

    emit({
      event: 'on_get_memories_response',
      data: {
        character_id: data.character_id,
        memories: filtered.slice(data.offset, data.offset + data.limit),
      },
    });
  }

  async function handleGetTopMemories(data: {
    character_id: string;
    limit: number;
  }): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated top memories error');
      return;
    }

    const topMemories = memories
      .filter((memory) => memory.character_id === data.character_id)
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, data.limit);

    emit({
      event: 'on_get_top_memories_response',
      data: {
        character_id: data.character_id,
        memories: topMemories,
      },
    });
  }

  async function handleCreateOrUpdateMemories(
    requestedMemories: LaylaMemory[],
  ): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated create or update memories error');
      return;
    }

    const saved = requestedMemories.map((memory) => {
      const existingIndex =
        memory.id > 0
          ? memories.findIndex((entry) => entry.id === memory.id)
          : -1;
      const savedMemory =
        memory.id > 0
          ? { ...memory }
          : {
              ...memory,
              id:
                memories.reduce(
                  (maxId, entry) => Math.max(maxId, entry.id),
                  0,
                ) + 1,
            };

      if (existingIndex >= 0) memories[existingIndex] = savedMemory;
      else memories.push(savedMemory);

      return savedMemory;
    });

    emit({
      event: 'on_create_or_update_memories_response',
      data: {
        character_id: saved[0]?.character_id ?? '',
        memories: saved,
      },
    });
  }

  async function handleDeleteMemories(data: { ids: number[] }): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated delete memories error');
      return;
    }

    const ids = data?.ids;
    if (!Array.isArray(ids) || !ids.every((id) => Number.isInteger(id) && id > 0)) {
      emitError(
        'delete_memories expects `ids` to be an array of positive integer memory ids',
      );
      return;
    }

    const deleted: number[] = [];
    for (const id of new Set(ids)) {
      const index = memories.findIndex((entry) => entry.id === id);
      if (index < 0) continue;
      memories.splice(index, 1);
      deleted.push(id);
    }

    emit({ event: 'on_delete_memories_response', data: { ids: deleted } });
  }

  async function handleGetPersona(data: {
    character_id: string | null;
  }): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated persona error');
      return;
    }

    emit({
      event: 'on_get_persona_response',
      data: {
        character_id: data.character_id,
        persona:
          data.character_id === null
            ? persona
            : personas[data.character_id] ?? persona,
      },
    });
  }

  async function handleScheduledChatMessage(
    message: LaylaScheduledChatMessage,
  ): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated scheduled chat message error');
      return;
    }

    const existingIndex =
      message.id > 0
        ? scheduledChatMessages.findIndex((entry) => entry.id === message.id)
        : -1;
    const scheduled =
      message.id > 0
        ? { ...message }
        : {
            ...message,
            id:
              scheduledChatMessages.reduce(
                (maxId, entry) => Math.max(maxId, entry.id),
                0,
              ) + 1,
          };

    if (existingIndex >= 0) scheduledChatMessages[existingIndex] = scheduled;
    else scheduledChatMessages.push(scheduled);

    emit({
      event: 'on_scheduled_chat_message',
      data: scheduled,
    });
  }

  async function handleGetScheduledChatMessages(): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated get scheduled chat messages error');
      return;
    }

    emit({
      event: 'on_get_scheduled_chat_messages_response',
      data: {
        scheduled_messages: [...scheduledChatMessages].sort(
          (a, b) => a.timestamp - b.timestamp,
        ),
      },
    });
  }

  async function handleCancelScheduledChatMessage(data: {
    id: number;
  }): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated cancel scheduled chat message error');
      return;
    }

    const existingIndex = scheduledChatMessages.findIndex(
      (entry) => entry.id === data.id,
    );
    const success = existingIndex >= 0;
    if (success) scheduledChatMessages.splice(existingIndex, 1);

    emit({
      event: 'on_cancel_scheduled_chat_message',
      data: {
        id: data.id,
        success,
        ...(success
          ? {}
          : { message: 'Scheduled chat message not found in the browser mock.' }),
      },
    });
  }

  async function handleScheduleNotification(data: {
    icon: string | null;
    message: string;
    timestamp: number;
  }): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated schedule notification error');
      return;
    }

    let id: string;
    do {
      id = `mock-notification-${nextScheduledNotificationId++}`;
    } while (scheduledNotifications.some((entry) => entry.id === id));

    const scheduled: LaylaScheduledNotification = { id, ...data };
    scheduledNotifications.push(scheduled);
    emit({ event: 'on_schedule_notification_response', data: scheduled });
  }

  async function handleGetScheduledNotifications(): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated get scheduled notifications error');
      return;
    }

    emit({
      event: 'on_get_scheduled_notifications_response',
      data: {
        scheduled_notifications: [...scheduledNotifications].sort(
          (a, b) => a.timestamp - b.timestamp,
        ),
      },
    });
  }

  async function handleCancelScheduledNotification(data: {
    id: string;
  }): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated cancel scheduled notification error');
      return;
    }

    const existingIndex = scheduledNotifications.findIndex(
      (entry) => entry.id === data.id,
    );
    if (existingIndex < 0) {
      emitError('Scheduled notification not found in the browser mock.');
      return;
    }

    scheduledNotifications.splice(existingIndex, 1);
    emit({
      event: 'on_cancel_scheduled_notification_response',
      data: { id: data.id },
    });
  }

  async function handleGetTTSVoices(): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated TTS voices error');
      return;
    }

    emit({
      event: 'on_get_tts_voices_response',
      data: {
        voices: ttsVoices.map((voice) => ({ ...voice })),
      },
    });
  }

  async function handleGetInferenceEngines(): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated inference engines error');
      return;
    }

    emit({
      event: 'on_get_inference_engines_response',
      data: {
        engines: [...inferenceEngines],
      },
    });
  }

  async function handleSetInferenceEngine(data: {
    engineName: string | null;
  }): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated set inference engine error');
      return;
    }

    const success =
      data.engineName === null || inferenceEngines.includes(data.engineName);
    selectedInferenceEngine = success ? data.engineName : null;

    emit({
      event: 'on_set_inference_engine_response',
      data: {
        success,
        engineName: selectedInferenceEngine,
      },
    });
  }

  async function handleGetExecutionContext(): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated execution context error');
      return;
    }

    emit({
      event: 'on_get_execution_context_response',
      data: executionContext,
    });
  }

  async function handleGenerateVoice(data: {
    ttsVoiceId: string | null;
    text: string;
  }): Promise<void> {
    void data;
    const speech = { cancelled: false };
    currentSpeech = speech;
    try {
      await delay(latencyMs);
      if (speech.cancelled) return;
      if (shouldError()) {
        emitError('Simulated TTS generation error');
        return;
      }

      emit({
        event: 'on_finished_speaking',
        data: null,
      });
    } finally {
      if (currentSpeech === speech) currentSpeech = null;
    }
  }

  async function handleGenerateVoiceToFile(data: {
    ttsVoiceId: string | null;
    text: string;
    save: boolean;
  }): Promise<void> {
    void data.ttsVoiceId;
    void data.text;
    await delay(latencyMs);

    if (shouldError()) {
      emit({
        event: 'on_generate_voice_to_file_response',
        data: {
          success: false,
          audio_data_base64: null,
          filename: null,
          message: 'Simulated TTS file generation error',
        },
      });
      return;
    }

    if (data.save) {
      try {
        writeStoredFile(mockVoiceFilename, mockVoiceAudioDataUri);
        emit({
          event: 'on_generate_voice_to_file_response',
          data: {
            success: true,
            audio_data_base64: null,
            filename: mockVoiceFilename,
          },
        });
      } catch (error) {
        emit({
          event: 'on_generate_voice_to_file_response',
          data: {
            success: false,
            audio_data_base64: null,
            filename: null,
            message: storageErrorMessage(error),
          },
        });
      }
      return;
    }

    emit({
      event: 'on_generate_voice_to_file_response',
      data: {
        success: true,
        audio_data_base64: mockVoiceAudioDataUri,
        filename: null,
      },
    });
  }

  function handleStopSpeaking(): void {
    if (currentSpeech) currentSpeech.cancelled = true;

    queueMicrotask(() =>
      emit({
        event: 'on_finished_speaking',
        data: null,
      }),
    );
  }

  async function handleSTTStartListening(): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated STT start listening error');
      return;
    }

    emit({ event: 'on_stt_listening_started', data: null });

    // Simulate the host recognising a phrase shortly after listening starts, so
    // consumers can exercise their `stt.on('speechRecognized', ...)` handler
    // without wiring the manual emitter. Disabled when `sttTranscript` is null.
    if (sttTranscript === null) return;
    window.setTimeout(() => {
      if (!installed) return;
      emit({
        event: 'on_stt_recognised_speech',
        data: { transcript: sttTranscript },
      });
    }, latencyMs);
  }

  async function handleSTTStopListening(): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated STT stop listening error');
      return;
    }

    emit({ event: 'on_stt_listening_stopped', data: null });
  }

  async function handleExecuteSql(data: {
    query: string;
    params?: unknown[];
  }): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated SQL execution error');
      return;
    }

    // The browser mock has no real sqlite. Delegate to the caller-supplied
    // handler when present; otherwise reply with an empty successful result.
    const result: MockExecuteSqlResult = options.executeSql
      ? await options.executeSql(data.query, data.params ?? [])
      : { rows: [], rowsAffected: 0, insertId: 0 };

    emit({
      event: 'on_execute_sql_response',
      data: result,
    });
  }

  async function handleCloudLogin(): Promise<void> {
    await delay(latencyMs);
    if (shouldError()) {
      emitError('Simulated Layla Cloud login error');
      return;
    }

    // There is no Layla Cloud account outside the app, so the mock hands back a
    // placeholder token unless the caller supplied its own answer.
    const accessToken: MockCloudLoginResult = options.cloudLogin
      ? await options.cloudLogin()
      : mockCloudAccessToken;

    emit({
      event: 'on_layla_cloud_login',
      data: { access_token: accessToken },
    });
  }

  async function handleSendOutOfBandMessage(
    data: MockOutOfBandMessageRequest,
    id?: string,
  ): Promise<void> {
    const gen = { cancelled: false };
    if (id !== undefined) outOfBand.set(id, gen);
    // Echo the request id, as the real host does, so replies and errors reach
    // exactly this request even while a chat stream is in flight.
    const reply = (event: LaylaApiEvent) =>
      emit((id === undefined ? event : { ...event, id }) as LaylaApiEvent);
    try {
      await delay(latencyMs);
      if (gen.cancelled) return; // cancel error already emitted

      if (shouldError()) {
        reply({
          event: 'on_error',
          data: { message: 'Simulated out-of-band message error' },
        });
        return;
      }

      const msg = options.outOfBandMessage
        ? await options.outOfBandMessage(data)
        : data.json_schema
          ? JSON.stringify(mockValueForSchema(data.json_schema))
          : `This is a mock out-of-band reply. You asked: "${data.message}".`;
      if (gen.cancelled) return;

      if (!msg) {
        reply({
          event: 'on_error',
          data: { message: 'Out-of-band message produced an empty reply' },
        });
        return;
      }
      reply({ event: 'on_send_out_of_band_message_response', data: { msg } });
    } finally {
      if (id !== undefined) outOfBand.delete(id);
    }
  }

  function emitBackgroundAudioStatus(): void {
    if (!backgroundAudio) return;
    emit({
      event: 'on_background_audio_status',
      data: {
        playing: backgroundAudio.playing,
        currentIndex: backgroundAudio.currentIndex,
        currentTime: backgroundAudio.currentTime,
        duration: backgroundAudio.duration,
        isLoaded: true,
      },
    });
  }

  function stopBackgroundTicking(): void {
    if (backgroundAudioTimer !== null) {
      clearInterval(backgroundAudioTimer);
      backgroundAudioTimer = null;
    }
  }

  /**
   * Drive the simulated playhead: advance currentTime, emit a status update each
   * tick, auto-advance to the next track when one ends (emitting
   * track_changed), and emit finished when the queue runs out — mirroring how
   * the real host owns queue progression.
   */
  function startBackgroundTicking(): void {
    stopBackgroundTicking();
    backgroundAudioTimer = setInterval(() => {
      if (!backgroundAudio || !backgroundAudio.playing) return;

      backgroundAudio.currentTime += mockAudioTickMs / 1000;
      if (backgroundAudio.currentTime < backgroundAudio.duration) {
        emitBackgroundAudioStatus();
        return;
      }

      const previousIndex = backgroundAudio.currentIndex;
      const nextIndex = previousIndex + 1;
      if (nextIndex < backgroundAudio.queueAudioFiles.length) {
        backgroundAudio.currentIndex = nextIndex;
        backgroundAudio.currentTime = 0;
        emit({
          event: 'on_background_audio_track_changed',
          data: { currentIndex: nextIndex, previousIndex },
        });
        emitBackgroundAudioStatus();
      } else {
        stopBackgroundTicking();
        backgroundAudio = null;
        emit({ event: 'on_background_audio_finished', data: null });
      }
    }, mockAudioTickMs);
  }

  function handleStartBackgroundAudioPlayer(
    data: MockStartBackgroundAudioRequest,
  ): void {
    if (customBackgroundAudio) {
      customBackgroundAudio.start(data);
      return;
    }

    if (data.queueAudioFiles.length === 0) {
      stopBackgroundTicking();
      backgroundAudio = null;
      return;
    }

    backgroundAudio = {
      queueAudioFiles: [...data.queueAudioFiles],
      currentIndex: 0,
      playing: true,
      currentTime: 0,
      duration: mockTrackDurationSec,
    };
    queueMicrotask(() => {
      emitBackgroundAudioStatus();
      startBackgroundTicking();
    });
  }

  function handleStartBackgroundAudioPlayerV2(
    tracks: LaylaApiStartBackgroundAudioPlayerV2['data'],
  ): void {
    if (customBackgroundAudio?.startV2) {
      customBackgroundAudio.startV2(tracks);
      return;
    }

    const { file: _file, ...metadata } = tracks[0] ?? {};
    handleStartBackgroundAudioPlayer({
      queueAudioFiles: tracks.map(track => track.file),
      ...(tracks.length > 0 ? { metadata } : {}),
    });
  }

  function handleStopBackgroundAudioPlayer(): void {
    if (customBackgroundAudio) {
      customBackgroundAudio.stop();
      return;
    }
    stopBackgroundTicking();
    backgroundAudio = null;
  }

  function handlePauseBackgroundAudioPlayer(): void {
    if (customBackgroundAudio) {
      customBackgroundAudio.pause();
      return;
    }
    if (!backgroundAudio) return;
    backgroundAudio.playing = false;
    stopBackgroundTicking();
    queueMicrotask(emitBackgroundAudioStatus);
  }

  function handleResumeBackgroundAudioPlayer(): void {
    if (customBackgroundAudio) {
      customBackgroundAudio.resume();
      return;
    }
    if (!backgroundAudio) return;
    backgroundAudio.playing = true;
    queueMicrotask(() => {
      emitBackgroundAudioStatus();
      startBackgroundTicking();
    });
  }

  function handleSkipBackgroundAudioTrack(data: { index?: number }): void {
    if (customBackgroundAudio) {
      customBackgroundAudio.skip(data);
      return;
    }
    if (!backgroundAudio) return;

    const previousIndex = backgroundAudio.currentIndex;
    const requestedIndex =
      data.index === undefined ? previousIndex + 1 : Math.trunc(data.index);
    if (
      data.index === undefined &&
      requestedIndex >= backgroundAudio.queueAudioFiles.length
    ) {
      return;
    }
    const currentIndex = Number.isFinite(requestedIndex)
      ? Math.max(
          0,
          Math.min(backgroundAudio.queueAudioFiles.length - 1, requestedIndex),
        )
      : previousIndex;
    if (currentIndex === previousIndex) return;

    backgroundAudio.currentIndex = currentIndex;
    backgroundAudio.currentTime = 0;
    queueMicrotask(() => {
      emit({
        event: 'on_background_audio_track_changed',
        data: { currentIndex, previousIndex },
      });
      emitBackgroundAudioStatus();
    });
  }

  const fakeBridge = {
    postMessage(raw: string): void {
      let msg: LaylaApiRequest;
      try {
        msg = JSON.parse(raw);
      } catch {
        return; // not ours
      }
      log('web->RN', msg);
      switch (msg.cmd) {
        case 'send_message':
          void handleSend(msg.data);
          break;
        case 'send_message_v2':
          void handleSendV2(msg.data);
          break;
        case 'cancel':
          handleCancel((msg as { id?: string }).id);
          break;
        case 'get_characters':
          void handleGetCharacters(msg.data);
          break;
        case 'get_character_image':
          void handleGetCharacterImage(msg.data);
          break;
        case 'get_chat_history':
          void handleGetChatHistory(msg.data);
          break;
        case 'generate_image':
          void handleGenerateImage(msg.data, (msg as { id?: string }).id);
          break;
        case 'neodragon_generate_video':
          void handleNeodragonGenerateVideo(msg.data);
          break;
        case 'nightmaremobile_get_models':
          void handleNightmareMobileGetModels((msg as { id?: string }).id);
          break;
        case 'nightmaremobile_generate_video':
          void handleNightmareMobileGenerateVideo(msg.data, (msg as { id?: string }).id);
          break;
        case 'run_agent':
          void handleRunAgent(msg.data, (msg as { id?: string }).id);
          break;
        case 'get_image_generation_models':
          void handleGetImageGenerationModels();
          break;
        case 'image_gen_tag_get_dictionaries':
        case 'image_gen_tag_get_tags':
        case 'image_gen_tag_get_tag':
        case 'image_gen_tag_upsert_tag':
        case 'image_gen_tag_delete_tag':
        case 'image_gen_tag_search_tags':
        case 'image_gen_tag_suggest_tags':
          enqueueImageGenTag(msg, (msg as { id?: string }).id);
          break;
        case 'ace_step_get_models':
          void handleAceStepGetModels();
          break;
        case 'ace_step_generate':
          void handleAceStepGenerate(msg.data);
          break;
        case 'ace_step_lm':
          void handleAceStepLm(msg.data);
          break;
        case 'ace_step_synth':
          void handleAceStepSynth(msg.data);
          break;
        case 'ace_step_understand':
          void handleAceStepUnderstand(msg.data);
          break;
        case 'ace_step_vae':
          void handleAceStepVae(msg.data);
          break;
        case 'update_character':
          void handleUpdateCharacter(msg.data);
          break;
        case 'get_sentiment':
          void handleGetSentiment(msg.data);
          break;
        case 'get_decision_model_status':
          void handleGetDecisionModelStatus();
          break;
        case 'make_decision':
          void handleMakeDecision(msg.data);
          break;
        case 'get_chat_sessions':
          void handleGetChatSessions(msg.data);
          break;
        case 'save_chat_message':
          void handleSaveChatMessage(msg.data);
          break;
        case 'save_file':
          void handleSaveFile(msg.data);
          break;
        case 'read_file':
          void handleReadFile(msg.data);
          break;
        case 'list_dir':
          void handleListDir(msg.data);
          break;
        case 'delete_file_or_dir':
          void handleDeleteFileOrDir(msg.data);
          break;
        case 'unload_model':
          void handleUnloadModel();
          break;
        case 'get_memories':
          void handleGetMemories(msg.data);
          break;
        case 'get_top_memories':
          void handleGetTopMemories(msg.data);
          break;
        case 'create_or_update_memories':
          void handleCreateOrUpdateMemories(msg.data);
          break;
        case 'delete_memories':
          void handleDeleteMemories(msg.data);
          break;
        case 'get_persona':
          void handleGetPersona(msg.data);
          break;
        case 'scheduled_chat_message':
          void handleScheduledChatMessage(msg.data);
          break;
        case 'get_scheduled_chat_messages':
          void handleGetScheduledChatMessages();
          break;
        case 'cancel_scheduled_chat_message':
          void handleCancelScheduledChatMessage(msg.data);
          break;
        case 'schedule_notification':
          void handleScheduleNotification(msg.data);
          break;
        case 'get_scheduled_notifications':
          void handleGetScheduledNotifications();
          break;
        case 'cancel_scheduled_notification':
          void handleCancelScheduledNotification(msg.data);
          break;
        case 'get_tts_voices':
          void handleGetTTSVoices();
          break;
        case 'generate_voice':
          void handleGenerateVoice(msg.data);
          break;
        case 'generate_voice_to_file':
          void handleGenerateVoiceToFile(msg.data);
          break;
        case 'stop_speaking':
          handleStopSpeaking();
          break;
        case 'start_background_audio_player':
          handleStartBackgroundAudioPlayer(msg.data);
          break;
        case 'start_background_audio_player_v2':
          handleStartBackgroundAudioPlayerV2(msg.data);
          break;
        case 'stop_background_audio_player':
          handleStopBackgroundAudioPlayer();
          break;
        case 'pause_background_audio_player':
          handlePauseBackgroundAudioPlayer();
          break;
        case 'resume_background_audio_player':
          handleResumeBackgroundAudioPlayer();
          break;
        case 'skip_background_audio_track':
          handleSkipBackgroundAudioTrack(msg.data);
          break;
        case 'get_inference_engines':
          void handleGetInferenceEngines();
          break;
        case 'set_inference_engine':
          void handleSetInferenceEngine(msg.data);
          break;
        case 'get_execution_context':
          void handleGetExecutionContext();
          break;
        case 'stt_start_listening':
          void handleSTTStartListening();
          break;
        case 'stt_stop_listening':
          void handleSTTStopListening();
          break;
        case 'execute_sql':
          void handleExecuteSql(msg.data);
          break;
        case 'layla_cloud_login':
          void handleCloudLogin();
          break;
        case 'send_out_of_band_message':
          void handleSendOutOfBandMessage(
            msg.data,
            (msg as { id?: string }).id,
          );
          break;
        default:
          break;
      }
    },
  };

  const previous = window.ReactNativeWebView;
  if (previous) {
    log('warning: replacing an existing window.ReactNativeWebView');
  }
  window.ReactNativeWebView = fakeBridge;
  log('installed');

  let installed = true;
  return {
    emitBackgroundAudioTrackChanged(data) {
      if (!installed) return;
      emit({ event: 'on_background_audio_track_changed', data });
    },
    emitBackgroundAudioStatus(data) {
      if (!installed) return;
      emit({ event: 'on_background_audio_status', data });
    },
    emitBackgroundAudioFinished() {
      if (!installed) return;
      stopBackgroundTicking();
      backgroundAudio = null;
      const event: LaylaApiEvent_onBackgroundAudioFinished = {
        event: 'on_background_audio_finished',
        data: null,
      };
      emit(event);
    },
    emitChatContextNewMessage(data) {
      if (!installed) return;
      emit({ event: 'on_chat_context_new_message', data });
    },
    emitChatContextSentimentUpdate(data) {
      if (!installed) return;
      emit({ event: 'on_chat_context_sentiment_update', data });
    },
    emitChatContextStartedSpeaking() {
      if (!installed) return;
      const event: LaylaApiEvent_onChatContextStartedSpeaking = {
        event: 'on_chat_context_started_speaking',
        data: null,
      };
      emit(event);
    },
    emitChatContextFinishedSpeaking() {
      if (!installed) return;
      const event: LaylaApiEvent_onChatContextFinishedSpeaking = {
        event: 'on_finished_speaking',
        data: null,
      };
      emit(event);
    },
    emitChatContextStartedThinking() {
      if (!installed) return;
      const event: LaylaApiEvent_onChatContextStartedThinking = {
        event: 'on_chat_context_started_thinking',
        data: null,
      };
      emit(event);
    },
    emitSTTSpeechRecognized(data) {
      if (!installed) return;
      emit({ event: 'on_stt_recognised_speech', data });
    },
    uninstall() {
      if (!installed) return;
      installed = false;
      if (current) current.cancelled = true;
      if (currentImage) currentImage.cancelled = true;
      if (currentSpeech) currentSpeech.cancelled = true;
      if (customBackgroundAudio) {
        try {
          customBackgroundAudio.stop();
        } catch (error) {
          log('custom background audio stop() threw during uninstall', error);
        }
      }
      stopBackgroundTicking();
      backgroundAudio = null;
      if (previous) window.ReactNativeWebView = previous;
      else delete window.ReactNativeWebView;
      log('uninstalled');
    },
  };
}

export default installLaylaMock;
