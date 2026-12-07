/**
 * index.ts
 * --------
 * Public barrel. This is the only entry point consumers import from. Internal
 * plumbing (bridge, deferred, one-shot internals) is intentionally not exported.
 *
 *   import { LaylaSDK } from 'layla-sdk';          // named
 *   import LaylaSDK from 'layla-sdk';              // default
 *   import type { TavernCardV2 } from 'layla-sdk'; // types
 *
 * The dev-only mock host lives at './mock' and is not re-exported here, so it
 * never gets pulled into production bundles unless explicitly imported.
 */

// Native wire contract (types only).
export type {
  LaylaChatRole,
  LaylaChatMessage,
  LaylaChatHistoryEntry,
  LaylaScheduledChatMessage,
  LaylaScheduledNotification,
  LaylaMemory,
  LaylaPersona,
  LaylaTTSVoice,
  LaylaExecutionContext,
  LaylaImageGenTagDictionaryData,
  LaylaImageGenTag,
  LaylaImageGenTagPage,
  LaylaImageGenTagSuggestion,
  LaylaImageGenScheduler,
  LaylaImageGenSettings,
  LaylaImageGenCapabilities,
  LaylaNightmareMobileSettings,
  LaylaCharacter,
  TavernCardV2,
  TavernCharacterBook,
  SentimentValues,
  LaylaDecisionText,
  LaylaDecisionQuestion,
  LaylaDecisionAnswer,

  // command types
  LaylaApiSendMessage,
  LaylaApiGetCharacters,
  LaylaApiGetCharacterImage,
  LaylaApiGenerateImage,
  LaylaApiNeodragonGenerateVideo,
  LaylaApiNightmareMobileGetModels,
  LaylaApiNightmareMobileGenerateVideo,
  LaylaApiGetImageGenerationModels,
  LaylaApiImageGenTagGetDictionaries,
  LaylaApiImageGenTagGetTags,
  LaylaApiImageGenTagGetTag,
  LaylaApiImageGenTagUpsertTag,
  LaylaApiImageGenTagDeleteTag,
  LaylaApiImageGenTagSearchTags,
  LaylaApiImageGenTagSuggestTags,
  LaylaApiUpdateCharacter,
  LaylaApiGetChatHistory,
  LaylaApiGetSentiment,
  LaylaApiGetDecisionModelStatus,
  LaylaApiMakeDecision,
  LaylaApiGetChatSessions,
  LaylaApiSaveChatMessage,
  LaylaApiScheduledChatMessage,
  LaylaApiGetScheduledChatMessages,
  LaylaApiCancelScheduledChatMessage,
  LaylaApiScheduleNotification,
  LaylaApiGetScheduledNotifications,
  LaylaApiCancelScheduledNotification,
  LaylaApiSaveFile,
  LaylaApiReadFile,
  LaylaApiGetMemories,
  LaylaApiGetTopMemories,
  LaylaApiCreateOrUpdateMemories,
  LaylaApiDeleteMemories,
  LaylaApiGetPersona,
  LaylaApiGetTTSVoices,
  LaylaApiGenerateVoice,
  LaylaApiGenerateVoiceToFile,
  LaylaApiStopSpeaking,
  LaylaApiGetInferenceEngines,
  LaylaApiSetInferenceEngine,
  LaylaApiGetExecutionContext,
  LaylaApiStartBackgroundAudioPlayer,
  LaylaApiStartBackgroundAudioPlayerV2,
  LaylaApiStopBackgroundAudioPlayer,
  LaylaApiPauseBackgroundAudioPlayer,
  LaylaApiResumeBackgroundAudioPlayer,
  LaylaApiSkipBackgroundAudioTrack,
  LaylaApiSTTStartListening,
  LaylaApiSTTStopListening,
  LaylaApiExecuteSql,
  LaylaApiRunAgent,
  LaylaApiAceStepGetModels,
  LaylaApiAceStepGenerate,
  LaylaApiAceStepRequest,
  LaylaApiAceStepLm,
  LaylaApiAceStepSynth,
  LaylaApiAceStepUnderstand,
  LaylaApiAceStepVae,
  LaylaApiListDir,
  LaylaApiDeleteFileOrDir,
  LaylaApiUnloadModel,
  LaylaApiCloudLogin,
  LaylaApiSendOutOfBandMessage,
  LaylaApiCancel,

  // event types
  LaylaApiEvent_onMsgEnd,
  LaylaApiEvent_onError,
  LaylaApiEvent_onGetCharactersResponse,
  LaylaApiEvent_onGetCharacterImageResponse,
  LaylaApiEvent_onGenerateImageResponse,
  LaylaApiEvent_onNeodragonGenerateVideoResponse,
  LaylaApiEvent_onNightmareMobileGetModelsResponse,
  LaylaApiEvent_onNightmareMobileGenerateVideoResponse,
  LaylaApiEvent_onGetImageGenerationModelsResponse,
  LaylaApiEvent_onImageGenTagGetDictionariesResponse,
  LaylaApiEvent_onImageGenTagGetTagsResponse,
  LaylaApiEvent_onImageGenTagGetTagResponse,
  LaylaApiEvent_onImageGenTagUpsertTagResponse,
  LaylaApiEvent_onImageGenTagDeleteTagResponse,
  LaylaApiEvent_onImageGenTagSearchTagsResponse,
  LaylaApiEvent_onImageGenTagSuggestTagsResponse,
  LaylaApiEvent_onUpdateCharacterResponse,
  LaylaApiEvent_onGetChatHistoryResponse,
  LaylaApiEvent_onGetChatSessionsResponse,
  LaylaApiEvent_onSaveChatMessageResponse,
  LaylaApiEvent_onScheduledChatMessage,
  LaylaApiEvent_onGetScheduledChatMessagesResponse,
  LaylaApiEvent_onCancelScheduledChatMessage,
  LaylaApiEvent_onScheduleNotificationResponse,
  LaylaApiEvent_onGetScheduledNotificationsResponse,
  LaylaApiEvent_onCancelScheduledNotificationResponse,
  LaylaApiEvent_onGetSentimentResponse,
  LaylaApiEvent_onGetDecisionModelStatusResponse,
  LaylaApiEvent_onMakeDecisionResponse,
  LaylaApiEvent_onSaveFileResponse,
  LaylaApiEvent_onReadFileResponse,
  LaylaApiEvent_onGetMemoriesResponse,
  LaylaApiEvent_onGetTopMemoriesResponse,
  LaylaApiEvent_onCreateOrUpdateMemoriesResponse,
  LaylaApiEvent_onDeleteMemoriesResponse,
  LaylaApiEvent_onGetPersonaResponse,
  LaylaApiEvent_onGetTTSVoicesResponse,
  LaylaApiEvent_onGetInferenceEnginesResponse,
  LaylaApiEvent_onSetInferenceEngineResponse,
  LaylaApiEvent_onFinishedSpeaking,
  LaylaApiEvent_onGenerateVoiceToFileResponse,
  LaylaApiEvent_onGetExecutionContextResponse,
  LaylaApiEvent_onChatContextNewMessage,
  LaylaApiEvent_onChatContextSentimentUpdate,
  LaylaApiEvent_onChatContextStartedSpeaking,
  LaylaApiEvent_onChatContextFinishedSpeaking,
  LaylaApiEvent_onChatContextStartedThinking,
  LaylaApiEvent_onBackgroundAudioTrackChanged,
  LaylaApiEvent_onBackgroundAudioStatus,
  LaylaApiEvent_onBackgroundAudioFinished,
  LaylaApiEvent_onSTTListeningStarted,
  LaylaApiEvent_onSTTSpeechRecognized,
  LaylaApiEvent_onSTTListeningStopped,
  LaylaApiEvent_onExecuteSqlResponse,
  LaylaApiEvent_onRunAgentResponse,
  LaylaApiAceStepGetModelsResponse,
  LaylaApiEvent_onAceStepGenerateResponse,
  LaylaApiEvent_onAceStepLmResponse,
  LaylaApiEvent_onAceStepSynthResponse,
  LaylaApiEvent_onAceStepUnderstandResponse,
  LaylaApiEvent_onAceStepVaeResponse,
  LaylaApiEvent_onListDirResponse,
  LaylaApiEvent_onDeleteFileOrDirResponse,
  LaylaApiEvent_onUnloadModelResponse,
  LaylaApiEvent_onCloudLogin,
  LaylaApiEvent_onSendOutOfBandMessageResponse,
} from './protocol';
export { SENTIMENT_THRESHOLDS } from './protocol';

// Combined wire-contract unions (base protocol + TypeScript-side streaming events).
export type { LaylaApiRequest, LaylaApiEvent } from './interface';
export type {
  LaylaApiEvent_onMsg,
  LaylaApiEvent_onGenerateImageProgress,
  LaylaApiEvent_onNeodragonGenerateVideoProgress,
  LaylaApiEvent_onNightmareMobileGenerateVideoProgress,
  LaylaApiEvent_onAceStepGenerateProgress,
  LaylaApiEvent_onRunAgentProgress,
} from './typescript-protocol';

// Errors.
export {
  LaylaError,
  LaylaAbortError,
  LaylaBridgeUnavailableError,
} from './errors';

// Shared request options.
export type { RequestOptions } from './internal/one-shot';

// Chat resource surface.
export { ChatCompletionStream } from './resources/chat';
export type {
  SaveChatMessageParams,
  SaveChatMessageResult,
  ChatCompletion,
  ChatCompletionChoice,
  ChatCompletionChunk,
  ChatCompletionChunkChoice,
  ChatCompletionChunkDelta,
  ChatCompletionContentPart,
  ChatCompletionContentPartImage,
  ChatCompletionContentPartText,
  ChatCompletionCreateParamsBase,
  ChatCompletionCreateParamsNonStreaming,
  ChatCompletionCreateParamsStreaming,
  ChatCompletionFinishReason,
  ChatCompletionMessage,
  ChatCompletionMessageParam,
  ChatCompletionMessageToolCall,
  ChatCompletionToolCallDelta,
} from './resources/chat';

// Image resource surface.
export { Images } from './resources/images';
export type {
  GenerateImageOptions,
  GenerateImageProgressDetails,
  GenerateImageProgressListener,
  GeneratedImageInfo,
  LaylaImageGenerationModel,
  ImageGenTagListOptions,
  ImageGenTagSearchOptions,
  ImageGenTagSearchResult,
  ImageGenTagSuggestOptions,
} from './resources/images';

// NeoDragon video generation resource surface.
export { NeoDragon } from './resources/neodragon';
export type {
  NeoDragonCrop,
  NeoDragonGenerateVideoOptions,
  NeoDragonGenerateVideoResult,
  NeoDragonProgress,
  NeoDragonProgressListener,
} from './resources/neodragon';

// Nightmare Mobile WAN video generation resource surface.
export { NightmareMobile } from './resources/nightmare-mobile';
export type {
  NightmareMobileModel,
  NightmareMobileGenerateVideoOptions,
  NightmareMobileGenerateVideoResult,
  NightmareMobileProgress,
  NightmareMobileProgressListener,
} from './resources/nightmare-mobile';

// Ace-Step music generation resource surface.
export { AceStep } from './resources/acestep';
export type {
  AceStepRequest,
  AceStepModel,
  AceStepProgress,
  AceStepProgressListener,
  AceStepGenerateOptions,
  AceStepPassOptions,
  AceStepLmOptions,
  AceStepSynthOptions,
  AceStepSynthResult,
  AceStepUnderstandOptions,
  AceStepUnderstandResult,
  AceStepUnderstandSource,
  AceStepVaeOptions,
  AceStepVaeResult,
} from './resources/acestep';

// Utility resource surface.
export { Utils, SAVE_FILE_PART_BYTES } from './resources/utils';
export type {
  ReadFileResult,
  SaveFileContent,
  SaveFileOptions,
  SaveFileResult,
  ListDirResult,
  DeleteFileOrDirResult,
  ScheduleNotificationParams,
  ScheduleNotificationResult,
  GetScheduledNotificationsResult,
  CancelScheduledNotificationResult,
} from './resources/utils';

// Decision model surface (`layla.classifier.decision`).
export { Decision } from './resources/decision';
export type {
  LaylaDecisionAnswerFor,
  LaylaDecisionModelStatus,
  LaylaDecisionRequest,
  LaylaDecisionResponse,
} from './resources/decision';

// Memory resource surface.
export { Memories } from './resources/memories';
export type { MemoryListOptions } from './resources/memories';

// Persona resource surface.
export { Personas } from './resources/personas';

// Text-to-speech resource surface.
export { TTS } from './resources/tts';
export type { GenerateVoiceToFileResult } from './resources/tts';

// Speech-to-text resource surface.
export { STT } from './resources/stt';
export type {
  STTSpeechRecognized,
  STTSpeechRecognizedListener,
} from './resources/stt';

// Background audio player surface.
export { BackgroundAudio } from './resources/background-audio';
export type {
  BackgroundAudioMetadata,
  BackgroundAudioTrack,
  BackgroundAudioTrackChanged,
  BackgroundAudioTrackChangedListener,
  BackgroundAudioStatus,
  BackgroundAudioStatusListener,
  BackgroundAudioFinished,
  BackgroundAudioFinishedListener,
} from './resources/background-audio';

// Database resource surface.
export { DB } from './resources/db';
export type { ExecuteSqlResult } from './resources/db';

// Layla Cloud resource surface.
export { Cloud } from './resources/cloud';
export type { CloudLoginResult } from './resources/cloud';

// Agents surface.
export { Agents } from './resources/agents';
export type {
  AgentDefinition,
  AgentRunProgress,
  AgentRunProgressListener,
  AgentRunResult,
  RunAgentOptions,
} from './resources/agents';

// Contextual mini-app surface.
export { Contextual } from './resources/contextual';
export type {
  ChatContextFinishedSpeaking,
  ChatContextFinishedSpeakingListener,
  ChatContextNewMessage,
  ChatContextNewMessageListener,
  ChatContextSentimentUpdate,
  ChatContextSentimentUpdateListener,
  ChatContextStartedSpeaking,
  ChatContextStartedSpeakingListener,
  ChatContextStartedThinking,
  ChatContextStartedThinkingListener,
  SendOutOfBandMessageOptions,
} from './resources/contextual';

// Client.
export { LaylaSDK, Layla } from './client';
export type { LaylaSDKOptions } from './client';
export { default } from './client';

// Mock host (dev-only).
export { installLaylaMock, makeMockCharacter, mockToolCall } from './mock';
export type { MockChatRequest, MockChatTool } from './mock';
