# SDK API

Install the Layla SDK from npm:

```bash
npm install @layla-network/sdk
```

Import the SDK from the package root:

```ts
import LaylaSDK, {
  Layla,
  LaylaAbortError,
  LaylaBridgeUnavailableError,
  LaylaError,
  installLaylaMock,
  makeMockCharacter,
  type ChatCompletionMessageParam,
  type ChatCompletionContentPart,
  type ChatCompletionContentPartText,
  type ChatCompletionContentPartImage,
  type LaylaChatMessage,
  type LaylaChatHistoryEntry,
  type SaveChatMessageParams,
  type SaveChatMessageResult,
  type LaylaScheduledChatMessage,
  type LaylaScheduledNotification,
  type LaylaMemory,
  type LaylaPersona,
  type LaylaTTSVoice,
  type GenerateImageOptions,
  type GenerateVoiceToFileResult,
  type BackgroundAudioTrack,
  type BackgroundAudioMetadata, // deprecated: shared metadata for string queues
  type BackgroundAudioStatusListener,
  type BackgroundAudioTrackChangedListener,
  type BackgroundAudioFinishedListener,
  type LaylaExecutionContext,
  type ChatContextFinishedSpeaking,
  type ChatContextFinishedSpeakingListener,
  type ChatContextNewMessage,
  type ChatContextNewMessageListener,
  type ChatContextSentimentUpdate,
  type ChatContextSentimentUpdateListener,
  type ChatContextStartedSpeaking,
  type ChatContextStartedSpeakingListener,
  type ChatContextStartedThinking,
  type ChatContextStartedThinkingListener,
  type SendOutOfBandMessageOptions,
  type LaylaApiSaveChatMessage,
  type LaylaApiScheduledChatMessage,
  type LaylaApiGetScheduledChatMessages,
  type LaylaApiCancelScheduledChatMessage,
  type LaylaApiScheduleNotification,
  type LaylaApiGetScheduledNotifications,
  type LaylaApiCancelScheduledNotification,
  type LaylaApiSaveFile,
  type LaylaApiReadFile,
  type LaylaApiGetMemories,
  type LaylaApiGetTopMemories,
  type LaylaApiCreateOrUpdateMemories,
  type LaylaApiDeleteMemories,
  type LaylaApiGetPersona,
  type LaylaApiGetTTSVoices,
  type LaylaApiGenerateVoice,
  type LaylaApiGenerateVoiceToFile,
  type LaylaApiStopSpeaking,
  type LaylaApiNeodragonGenerateVideo,
  type LaylaApiStartBackgroundAudioPlayerV2,
  type LaylaApiStartBackgroundAudioPlayer, // deprecated legacy request
  type LaylaApiStopBackgroundAudioPlayer,
  type LaylaApiPauseBackgroundAudioPlayer,
  type LaylaApiResumeBackgroundAudioPlayer,
  type LaylaApiSkipBackgroundAudioTrack,
  type LaylaApiGetInferenceEngines,
  type LaylaApiSetInferenceEngine,
  type LaylaApiGetExecutionContext,
  type LaylaApiSendOutOfBandMessage,
  type LaylaApiEvent_onGetChatSessionsResponse,
  type LaylaApiEvent_onSaveChatMessageResponse,
  type LaylaApiEvent_onScheduledChatMessage,
  type LaylaApiEvent_onGetScheduledChatMessagesResponse,
  type LaylaApiEvent_onCancelScheduledChatMessage,
  type LaylaApiEvent_onScheduleNotificationResponse,
  type LaylaApiEvent_onGetScheduledNotificationsResponse,
  type LaylaApiEvent_onCancelScheduledNotificationResponse,
  type LaylaApiEvent_onGetMemoriesResponse,
  type LaylaApiEvent_onGetTopMemoriesResponse,
  type LaylaApiEvent_onCreateOrUpdateMemoriesResponse,
  type LaylaApiEvent_onDeleteMemoriesResponse,
  type LaylaApiEvent_onGetPersonaResponse,
  type LaylaApiEvent_onGetTTSVoicesResponse,
  type LaylaApiEvent_onGetInferenceEnginesResponse,
  type LaylaApiEvent_onSetInferenceEngineResponse,
  type LaylaApiEvent_onGetExecutionContextResponse,
  type LaylaApiEvent_onChatContextFinishedSpeaking,
  type LaylaApiEvent_onChatContextNewMessage,
  type LaylaApiEvent_onChatContextSentimentUpdate,
  type LaylaApiEvent_onChatContextStartedSpeaking,
  type LaylaApiEvent_onChatContextStartedThinking,
  type LaylaApiEvent_onSendOutOfBandMessageResponse,
  type LaylaApiEvent_onFinishedSpeaking,
  type LaylaApiEvent_onGenerateVoiceToFileResponse,
  type LaylaApiEvent_onNeodragonGenerateVideoResponse,
  type LaylaApiEvent_onNeodragonGenerateVideoProgress,
  type LaylaApiEvent_onBackgroundAudioTrackChanged,
  type LaylaApiEvent_onBackgroundAudioStatus,
  type LaylaApiEvent_onBackgroundAudioFinished,
  type LaylaApiEvent_onSaveFileResponse,
  type LaylaApiEvent_onReadFileResponse,
  type LaylaApiCloudLogin,
  type LaylaApiEvent_onCloudLogin,
  type LaylaCharacter,
  type NeoDragonCrop,
  type NeoDragonGenerateVideoOptions,
  type NeoDragonGenerateVideoResult,
  type NeoDragonProgress,
  type NeoDragonProgressListener,
  type NightmareMobileModel,
  type NightmareMobileGenerateVideoOptions,
  type NightmareMobileGenerateVideoResult,
  type NightmareMobileProgress,
  type NightmareMobileProgressListener,
  type AceStepModel,
  type AceStepRequest,
  type AceStepProgress,
  type AceStepProgressListener,
  type AceStepGenerateOptions,
  type AceStepLmOptions,
  type AceStepSynthOptions,
  type AceStepSynthResult,
  type AceStepUnderstandOptions,
  type AceStepUnderstandResult,
  type AceStepUnderstandSource,
  type AceStepVaeOptions,
  type AceStepVaeResult,
  type CloudLoginResult,
  type AgentDefinition,
  type AgentRunProgress,
  type AgentRunResult,
  type RunAgentOptions,
  type MemoryListOptions,
  type ReadFileResult,
  type SaveFileResult,
  type ScheduleNotificationParams,
  type ScheduleNotificationResult,
  type GetScheduledNotificationsResult,
  type CancelScheduledNotificationResult,
  type SentimentValues,
  type LaylaDecisionModelStatus,
  type LaylaDecisionRequest,
  type LaylaDecisionResponse,
  type LaylaDecisionQuestion,
  type LaylaDecisionAnswer,
  type TavernCardV2,
} from '@layla-network/sdk';
```

`LaylaSDK`, `Layla`, and the default export are aliases for the same client class. Most apps should create one client and reuse it.

```ts
const layla = new LaylaSDK();
```

The SDK must run inside the Layla WebView for real host calls. It does not use an API key, base URL, or HTTP endpoint. Instead, it wraps the WebView bridge between the mini-app and the Layla React Native host.

## `new LaylaSDK(options?)`

Creates the SDK client.

```ts
import { LaylaSDK } from '@layla-network/sdk';

const layla = new LaylaSDK();
```

The constructor accepts an optional `LaylaSDKOptions` object.

```ts
const layla = new LaylaSDK({
  model: 'layla',
});
```

`model` is reserved for compatibility and future use. The Layla host chooses the actual model.

## `layla.contextual.getExecutionContext(options?)`

Returns the context in which the host launched the mini-app. A contextual
mini-app receives the current character and chat session. The context always
includes `app_version`, the version of the Layla app hosting the mini-app. For
a standalone top-level mini-app, `character` and `session_id` are both `null`.

```ts
const context = await layla.contextual.getExecutionContext();

console.log(context.app_version);
console.log(context.character?.data.data.name);
console.log(context.session_id);
```

The character and session fields may each be `null` when that part of the
context is not active. Detect standalone mode by checking both fields. Pass an
abort signal as the first argument:

```ts
const context = await layla.contextual.getExecutionContext({
  signal: controller.signal,
});
```

## `layla.contextual.on('chatContextNewMessage', listener)`

Listens for messages that the host adds to the surrounding character chat.
This pushed event is available only when the mini-app is running in a character
chat context. Its payload includes the message, character ID, session ID, and
timestamp.

```ts
import type { ChatContextNewMessageListener } from '@layla-network/sdk';

const onNewMessage: ChatContextNewMessageListener = ({
  message,
  character_id,
  session_id,
  timestamp,
}) => {
  console.log(message.role, message.content);
  console.log(character_id, session_id, timestamp);
};

layla.contextual.on('chatContextNewMessage', onNewMessage);

// Remove the exact listener when the UI is disposed.
layla.contextual.off('chatContextNewMessage', onNewMessage);
```

## Other contextual chat events

Contextual mini-apps can also react to the surrounding character's sentiment,
speech, and thinking state:

```ts
import type {
  ChatContextFinishedSpeakingListener,
  ChatContextSentimentUpdateListener,
  ChatContextStartedSpeakingListener,
  ChatContextStartedThinkingListener,
} from '@layla-network/sdk';

const onSentimentUpdate: ChatContextSentimentUpdateListener = ({ sentiment }) => {
  setExpression(sentiment);
};
const onStartedSpeaking: ChatContextStartedSpeakingListener = () => {
  setSpeaking(true);
};
const onFinishedSpeaking: ChatContextFinishedSpeakingListener = () => {
  setSpeaking(false);
};
const onStartedThinking: ChatContextStartedThinkingListener = () => {
  setThinking(true);
};

layla.contextual.on('chatContextSentimentUpdate', onSentimentUpdate);
layla.contextual.on('chatContextStartedSpeaking', onStartedSpeaking);
layla.contextual.on('chatContextFinishedSpeaking', onFinishedSpeaking);
layla.contextual.on('chatContextStartedThinking', onStartedThinking);

layla.contextual.off('chatContextSentimentUpdate', onSentimentUpdate);
layla.contextual.off('chatContextStartedSpeaking', onStartedSpeaking);
layla.contextual.off('chatContextFinishedSpeaking', onFinishedSpeaking);
layla.contextual.off('chatContextStartedThinking', onStartedThinking);
```

`chatContextSentimentUpdate` receives `{ sentiment }`, where `sentiment` is a
key of `SentimentValues`. The speaking and thinking lifecycle listeners receive
`null`; listeners that do not need it can declare no parameters, as above.

The host uses the shared wire event `on_finished_speaking` for both contextual
speech completion and TTS playback completion. Consequently,
`chatContextFinishedSpeaking` can also fire when a TTS request finishes; use the
event as a speech-finished signal rather than as a uniquely identifiable source.

## `layla.contextual.sendOutOfBandMessage(message, options?)`

Sends an "out-of-band" message, as the user, to the current chat service and
resolves with the full reply text once it has finished generating. The reply is
generated against the conversation built up by `layla.chat.completions`
requests (or an empty one if no chat has been sent yet), but neither the
message nor its reply is added to that conversation's history.

Use it for quick judgement calls about the ongoing conversation — the kind of
side question a mini-app asks to decide what to do next, not something the user
should see in the chat:

```ts
const reply = await layla.contextual.sendOutOfBandMessage(
  'Should the character send a picture now? Answer yes or no.',
);

if (reply.trim().toLowerCase().startsWith('yes')) {
  await sendPicture();
}
```

Nothing is streamed: no `on_message` events are emitted, so there is no
`ChatCompletionStream` and the promise is the only result. The resolved string
has any reasoning and tool calls stripped.

Options:

| Option | Type | Description |
| --- | --- | --- |
| `imageBase64` | `string` | An image to send with the message, base64-encoded including its data URI prefix. |
| `jsonSchema` | `Record<string, unknown>` | A JSON Schema the reply should conform to — the schema object itself. Best-effort; see below. |
| `signal` | `AbortSignal` | Abort the request. |

`jsonSchema` is best-effort: inference engines that support constrained
decoding enforce it, and the rest silently ignore it. Always describe the
expected format in `message` too, and validate the reply before relying on it:

```ts
const reply = await layla.contextual.sendOutOfBandMessage(
  'Should the character send a picture now? Reply only with JSON like ' +
    '{"send": true, "reason": "..."}.',
  {
    jsonSchema: {
      type: 'object',
      properties: {
        send: { type: 'boolean' },
        reason: { type: 'string' },
      },
      required: ['send'],
    },
  },
);

let decision: { send: boolean } | null = null;
try {
  const parsed = JSON.parse(reply);
  if (typeof parsed?.send === 'boolean') decision = parsed;
} catch {
  // The engine ignored the schema and answered in prose.
}
```

Attach an image with `imageBase64`:

```ts
const caption = await layla.contextual.sendOutOfBandMessage(
  'Describe this picture in one short sentence.',
  { imageBase64: 'data:image/png;base64,...' },
);
```

The promise rejects with `LaylaError` when generation fails or produces an empty
reply, and with `LaylaAbortError` when the signal aborts. Aborting an in-flight
request posts a `cancel` stamped with that request's correlation id, so the host
stops this generation and not a chat stream running beside it.

## `layla.chat.completions.create(...)`

Creates a chat completion. Use this when you only need the final assistant message.

```ts
import {
  LaylaSDK,
  type ChatCompletionMessageParam,
} from '@layla-network/sdk';

const layla = new LaylaSDK();

const messages: ChatCompletionMessageParam[] = [
  { role: 'system', content: 'You are concise and helpful.' },
  { role: 'user', content: 'Give me one chess tip.' },
];

const completion = await layla.chat.completions.create({
  messages,
});

const text = completion.choices[0]?.message.content ?? '';
```

You may pass `model` for OpenAI-shaped compatibility.

```ts
await layla.chat.completions.create({
  model: 'layla',
  messages,
});
```

### Image input

Image messages use the
[OpenAI Chat Completions content-part shape](https://developers.openai.com/api/reference/resources/chat).
Put text in a `text` part and the image in an `image_url` part. The
`image_url.url` value must be a base64 data URL, including its media type and
`;base64,` prefix:

```ts
const completion = await layla.chat.completions.create({
  messages: [
    {
      role: 'user',
      content: [
        { type: 'text', text: 'What is in this image?' },
        {
          type: 'image_url',
          image_url: {
            url: `data:image/jpeg;base64,${base64Image}`,
            detail: 'auto',
          },
        },
      ],
    },
  ],
});
```

Before posting `send_message`, the SDK joins any `text` parts into the Layla
message's `content` field and moves the data URL into the native protocol's
`image_base64` field.

### What reaches the model

The SDK accepts OpenAI's full request surface, and takes one of two routes to
the host depending on the Layla app version it finds itself in. It picks the
route itself, on the first completion of a session, from the `app_version` in
`layla.contextual.getExecutionContext()`; call sites are identical either way.

**Layla v7.5.0-alpha and above, with `@layla-network/sdk` 7.5.0 and above.** The
request body is forwarded to the host untranslated. `tools`, `tool_choice`,
`tool`-role messages, an assistant turn's `tool_calls`, multi-part content and
multiple images all survive, and the host interprets them. This is the path
that supports [tool calling](#tool-calling).

**Older hosts.** The request is translated into Layla's narrower native
protocol, which ignores rather than rejects what it cannot carry. The native
protocol supports one image per message, so extra `image_url` parts are
ignored. Layla's protocol requires base64 data, so remote image URLs are
ignored. `input_audio` and `file` parts, assistant `refusal` parts, and
`tool`/`function` messages are ignored, as are `tools` and the sampling fields.
`detail` is accepted but not sent, because the Layla protocol has no
corresponding field. Every ignored message or content part is reported with a
`console.warn`, so nothing disappears silently.

Sampling and the inference endpoint always come from the user's own inference
settings, not from the request, on both paths.

## Tool calling

**Requires Layla v7.5.0-alpha or newer and `@layla-network/sdk` 7.5.0 or
newer.** On an older host `tools` is dropped before the request leaves the SDK,
the model never sees the tools, and replies come back as ordinary text. A
mini-app that depends on tools should check the host version before offering
the feature:

```ts
const { app_version } = await layla.contextual.getExecutionContext();
```

Tools are declared with OpenAI's shape, and the mini-app runs the loop: Layla
returns the calls the model asked for and expects the results back as `tool`
messages on the next request.

```ts
import type { ChatCompletionMessageParam } from '@layla-network/sdk';

const tools = [
  {
    type: 'function' as const,
    function: {
      name: 'get_weather',
      description: 'Current weather for a city.',
      parameters: {
        type: 'object',
        properties: { city: { type: 'string' } },
        required: ['city'],
      },
    },
  },
];

const messages: ChatCompletionMessageParam[] = [
  { role: 'user', content: 'What is the weather in Berlin?' },
];

const completion = await layla.chat.completions.create({ messages, tools });
const reply = completion.choices[0];

if (reply.finish_reason === 'tool_calls') {
  // The assistant turn goes back exactly as the SDK handed it over.
  messages.push({
    role: 'assistant',
    content: reply.message.content,
    tool_calls: reply.message.tool_calls,
  });

  for (const call of reply.message.tool_calls ?? []) {
    const args = JSON.parse(call.function.arguments);
    const result = await runTool(call.function.name, args);

    messages.push({
      role: 'tool',
      tool_call_id: call.id,
      content: JSON.stringify(result),
    });
  }

  const answer = await layla.chat.completions.create({ messages, tools });
}
```

A reply that asked for tools has `finish_reason: 'tool_calls'` and a
`message.tool_calls` array; one that did not has `finish_reason: 'stop'` and no
`tool_calls` field. Each call is a `ChatCompletionMessageToolCall`:

| Field | Meaning |
| --- | --- |
| `id` | Quote this back as the `tool_call_id` of the `tool` message answering the call. `''` when the model behind the host issued no id, which nothing can be paired to. |
| `type` | Always `'function'`. |
| `function.name` | The tool the model asked for. It is whatever the model wrote, so check it against your own tools before dispatching. |
| `function.arguments` | Raw JSON text, exactly as the model wrote it. |

`function.arguments` is a string, not an object -- the same contract as
OpenAI's. A model can produce invalid JSON or invent parameters that are not in
your schema, so wrap the `JSON.parse` and validate the result before acting on
it.

### Streaming tool calls

Each call arrives once, whole, as a `tool_calls` delta on the chunk stream and
as a `toolCall` event. The host writes a call's id last, so nothing before the
call is complete is something a consumer could run:

```ts
const stream = layla.chat.completions.stream({ messages, tools });

stream.on('content', (_delta, snapshot) => setAssistantText(snapshot));
stream.on('toolCall', (call) => showPendingTool(call.function.name));

const completion = await stream.finalChatCompletion();
const calls = completion.choices[0]?.message.tool_calls ?? [];
```

Reading the chunks directly works too, with the usual accumulate-by-`index`
OpenAI code -- Layla just never splits a call across several deltas:

```ts
for await (const chunk of stream) {
  for (const call of chunk.choices[0]?.delta.tool_calls ?? []) {
    console.log(call.index, call.function?.name, call.function?.arguments);
  }
}
```

### How tool calls travel

The host has one string to stream a reply through, so it collapses a
completion's tool calls into the message text as
`<tool_call>{"name":...,"arguments":...,"tool_call_id":...}</tool_call>`, one
block per call. The SDK reads those blocks back out into `tool_calls`, exactly
as it lifts `<think>` blocks into `reasoning`. Two consequences worth knowing:

- `message.content` holds the prose only. The markup never reaches the UI, and
  a reply that was nothing but tool calls has `content: ''` -- not `null`, as
  OpenAI would return.
- A generation cancelled part-way through a call is reported with whatever the
  call carried, so `function.arguments` can be truncated JSON. A call cancelled
  before its name finished is dropped with a `console.warn`.

## `layla.chat.completions.stream(...)`

Starts a streaming chat completion and returns a `ChatCompletionStream` immediately. Use this for UI that updates while Layla is generating.

```ts
const stream = layla.chat.completions.stream({
  messages: [
    { role: 'user', content: 'Tell me a short story.' },
  ],
});

stream.on('content', (_delta, snapshot) => {
  setAssistantText(snapshot);
});

stream.on('end', () => {
  setBusy(false);
});

stream.on('error', (error) => {
  showError(error.message);
  setBusy(false);
});

const finalText = await stream.finalContent();
```

You can also stream with async iteration:

```ts
const stream = layla.chat.completions.stream({ messages });

for await (const chunk of stream) {
  const choice = chunk.choices[0];
  const content = choice?.delta.content ?? '';
  const reasoning = choice?.delta.reasoning ?? '';

  appendToAssistantMessage(content);
  appendToReasoningPanel(reasoning);
}
```

Breaking out of the `for await` loop aborts the stream.

When the Layla host wraps generated text in `<think>` and `</think>` tags, the
SDK removes those tags from the visible assistant content. Text inside the tags
is streamed as `choices[0].delta.reasoning` and returned on the final
`choices[0].message.reasoning`; text outside the tags remains in
`choices[0].delta.content` and `choices[0].message.content`.

## `layla.chat.completions.create({ stream: true, ... })`

Returns a streaming completion using the OpenAI-style `stream: true` option.

```ts
const stream = await layla.chat.completions.create({
  messages,
  stream: true,
});

stream.on('content', (_delta, snapshot) => {
  setAssistantText(snapshot);
});
```

## `layla.chat.getInferenceEngines(options?)`

Fetches the inference engines available for subsequent chat completions.

```ts
const engines = await layla.chat.getInferenceEngines();

for (const engineName of engines) {
  console.log(engineName);
}
```

Pass an abort signal as the first argument:

```ts
const engines = await layla.chat.getInferenceEngines({
  signal: controller.signal,
});
```

## `layla.chat.setInferenceEngine(engineName, options?)`

Selects the inference engine used for subsequent chat completions. Use a name
returned by `getInferenceEngines()`, or pass `null` to reset to the host's
default engine.

```ts
const engines = await layla.chat.getInferenceEngines();
const result = await layla.chat.setInferenceEngine(engines[0] ?? null);

if (!result.success) {
  throw new Error('The requested inference engine is unavailable.');
}

console.log(result.engineName); // selected name, or null for the default
```

The host returns `success: false` and resets to its default engine when the
requested name is not found.

Pass an abort signal as the second argument:

```ts
await layla.chat.setInferenceEngine('local-engine', {
  signal: controller.signal,
});
```

## `ChatCompletionStream`

The stream object supports event listeners, async iteration, final result helpers, and abort.

```ts
const stream = layla.chat.completions.stream({ messages });

const logContent = (delta: string, snapshot: string) => {
  console.log(delta, snapshot);
};

stream.on('chunk', (chunk) => {
  console.log(chunk.choices[0]?.delta.content ?? '');
  console.log(chunk.choices[0]?.delta.reasoning ?? '');
});

stream.on('content', logContent);

stream.on('reasoning', (delta, snapshot) => {
  console.log(delta, snapshot);
});

stream.off('content', logContent);

const fullText = await stream.finalContent();
const completion = await stream.finalChatCompletion();
```

Abort an active stream from a stop button:

```ts
const stream = layla.chat.completions.stream({ messages });

stopButton.onclick = () => {
  stream.abort();
};
```

## `layla.characters.list(offset?, range?, options?)`

Lists available Layla characters. `offset` defaults to `0`, and `range` defaults to `10`.

```ts
const characters = await layla.characters.list();

for (const character of characters) {
  console.log(character.id, character.data.data.name);
}
```

Request a specific page:

```ts
const pageSize = 10;
const page = 2;

const characters = await layla.characters.list(page * pageSize, pageSize);
```

Pass an abort signal as the third argument:

```ts
const controller = new AbortController();

const characters = await layla.characters.list(0, 10, {
  signal: controller.signal,
});
```

## `layla.characters.getImage(characterId, options?)`

Gets a character portrait. The returned value is a ready-to-use image source string, or `null` if no image is available.

```ts
const characters = await layla.characters.list(0, 1);
const character = characters[0];

const imageSrc = await layla.characters.getImage(character.id);

if (imageSrc) {
  imageElement.src = imageSrc;
}
```

## `layla.chat.getChatSessions(characterId, offset?, range?, options?)`

Fetches a character's chat sessions. Results come back as an object containing the `character_id` and a `sessions` array in reverse chronological order.

```ts
const { sessions } = await layla.chat.getChatSessions(character.id);

for (const session of sessions) {
  console.log(
    session.session_id,
    session.last_message_timestamp,
    session.last_message_content,
  );
}
```

Use `offset` and `range` when you need to page through a longer session list. Pass an abort signal as the fourth argument.

```ts
const sessionsPage = await layla.chat.getChatSessions(character.id, 10, 10, {
  signal: controller.signal,
});
```

## `layla.chat.getChatHistory(sessionId, offset?, range?, options?)`

Fetches the newest chat messages for a specific chat session. Results come back as a paged array of `LaylaChatHistoryEntry` items in reverse chronological order.

```ts
const { sessions } = await layla.chat.getChatSessions(character.id, 0, 1);
const sessionId = sessions[0]?.session_id;
const history = sessionId
  ? await layla.chat.getChatHistory(sessionId)
  : [];

for (const entry of history) {
  console.log(entry.role, entry.content);
}
```

Use `offset` and `range` when you need to page through a longer transcript. Pass an abort signal as the fourth argument.

```ts
const historyPage = await layla.chat.getChatHistory(sessionId, 20, 10, {
  signal: controller.signal,
});
```

## `layla.chat.saveChatMessage(message, options?)`

Creates or updates a message in chat history and returns the saved
`SaveChatMessageResult`. The input is `SaveChatMessageParams`, an alias of
`LaylaApiSaveChatMessage['data']`; the result is an alias of
`LaylaApiEvent_onSaveChatMessageResponse['data']`. Both are exported from the
package root.

| Required field | Meaning |
| --- | --- |
| `id: number` | Non-positive to create; existing positive ID to overwrite. |
| `session_id: string` | Session the entry belongs to. |
| `character_id: string` | `'user'` for a user entry; the character's ID otherwise. |
| `display_message: string` | Text displayed in the chat history. |
| `message: string` | Text sent to the LLM; may differ from the displayed text. |
| `timestamp: number` | Unix milliseconds; non-positive values use the host's current time. |

An update overwrites every field, so it can move an entry to a different session,
change its speaker, or re-date it. Updating an ID that does not exist rejects with
`LaylaError` from the host's `on_error`. An existing image is retained; new entries
have no image. If the session does not exist, only a character entry creates it.
The save input does not accept `role`, `name`, or `image_base64`.

```ts
const saved: SaveChatMessageResult = await layla.chat.saveChatMessage({
  id: 0,
  display_message: 'Remember this message.',
  message: 'Remember this message. Context for the LLM: ...',
  character_id: 'user',
  session_id: sessionId,
  timestamp: Date.now(),
});

console.log(saved.id);
```

The result contains the entry as stored, including its assigned `id` and resolved
`timestamp`, both text fields, `session_id`, and `character_id`.
`getChatHistory()` returns `LaylaChatHistoryEntry[]`.

The browser mock supports creates, overwrites, missing-ID errors, resolved
timestamps, and image preservation in its in-memory history. It returns both
texts in save responses; history reads expose the model text through `content`.

Pass an abort signal as the second argument:

```ts
const saved = await layla.chat.saveChatMessage(message, {
  signal: controller.signal,
});
```

## `layla.chat.scheduleChatMessage(message, options?)`

Creates a scheduled chat message and returns the saved
`LaylaScheduledChatMessage`. Pass `id: 0` (or another non-positive value) to
create a scheduled message; the host returns the assigned id.

```ts
const scheduled = await layla.chat.scheduleChatMessage({
  id: 0,
  character_id: character.id,
  session_id: sessionId ?? null,
  timestamp: Date.now() + 60 * 60 * 1000,
  message: 'Check in about the plan in one hour.',
});

console.log(scheduled.id);
```

Pass an abort signal as the second argument:

```ts
const scheduled = await layla.chat.scheduleChatMessage(message, {
  signal: controller.signal,
});
```

## `layla.chat.getScheduledChatMessages(options?)`

Fetches all scheduled chat messages known to the host. The host protocol does
not paginate or filter this response, so filter locally when you only need
messages for one character or session.

```ts
const scheduledMessages = await layla.chat.getScheduledChatMessages();
const forCharacter = scheduledMessages.filter(
  (entry) => entry.character_id === character.id,
);
```

Pass an abort signal as the first argument:

```ts
const scheduledMessages = await layla.chat.getScheduledChatMessages({
  signal: controller.signal,
});
```

## `layla.chat.cancelScheduledChatMessage(id, options?)`

Cancels a scheduled chat message by id. The response contains the requested
`id`, a `success` boolean, and an optional `message` from the host.

```ts
const result = await layla.chat.cancelScheduledChatMessage(scheduled.id);

if (!result.success) {
  throw new Error(result.message ?? 'Unable to cancel scheduled message');
}
```

Pass an abort signal as the second argument:

```ts
const result = await layla.chat.cancelScheduledChatMessage(scheduled.id, {
  signal: controller.signal,
});
```

## `layla.memories.list(characterId, offset?, range?, options?)`

Fetches the newest memories for a specific character. Results come back as a paged array of `LaylaMemory` items in reverse chronological order. Each memory includes the `session_id` of the chat session it belongs to.

```ts
const memories = await layla.memories.list(character.id);

for (const memory of memories) {
  console.log(memory.rawText, memory.summary);
}
```

Use `offset` and `range` when you need to page through a longer memory list. Pass `minTimestamp`, `maxTimestamp`, or an abort signal in the fourth argument.

```ts
const recentMemories = await layla.memories.list(character.id, 0, 20, {
  minTimestamp: Date.now() - 7 * 24 * 60 * 60 * 1000,
  signal: controller.signal,
});
```

## `layla.memories.getTopMemories(characterId, limit?, options?)`

Fetches the top memories for a specific character. The host determines the
ranking heuristic, and results come back as `LaylaMemory` items in reverse
chronological order.

```ts
const topMemories = await layla.memories.getTopMemories(character.id, 5);

for (const memory of topMemories) {
  console.log(memory.summary ?? memory.rawText);
}
```

Pass an abort signal as the third argument:

```ts
const topMemories = await layla.memories.getTopMemories(character.id, 5, {
  signal: controller.signal,
});
```

## `layla.memories.createOrUpdate(memories, options?)`

Creates or updates memories and returns the saved `LaylaMemory` entries. Pass `id: 0` (or another non-positive value) to create a memory. Pass an existing positive `id` to update it.

```ts
const savedMemories = await layla.memories.createOrUpdate([
  {
    id: 0,
    character_id: character.id,
    session_id: sessionId,
    rawText: 'Alex prefers concise answers.',
    timestamp: Date.now(),
    summary: 'Prefers concise answers.',
    knowledgeGraphJSON: null,
  },
]);

console.log(savedMemories[0]?.id);
```

Pass an abort signal as the second argument:

```ts
const savedMemories = await layla.memories.createOrUpdate(memories, {
  signal: controller.signal,
});
```

## `layla.memories.delete(ids, options?)`

Deletes memories by id, together with their long-term memory embeddings, so
they no longer come back from `list`, `getTopMemories` or the character's
long-term memory recall. Resolves with the ids that matched a memory and were
deleted, in request order with duplicates removed. Ids that match no memory are
left out of the result rather than rejected, so deleting a memory twice is not
an error. Rejects when `ids` is not an array of positive integers, on abort, or
on a Layla build that predates the `delete_memories` command.

```ts
const memories = await layla.memories.list(character.id);
const stale = memories.filter((memory) => memory.timestamp < cutoff);

const deletedIds = await layla.memories.delete(stale.map((memory) => memory.id));

await layla.memories.delete([memoryId], { signal: controller.signal });
```

Wire contract: the SDK sends `{ cmd: 'delete_memories', data: { ids } }` and the
host answers with `{ event: 'on_delete_memories_response', data: { ids } }`
listing the deleted ids, or `on_error`.

## `layla.personas.get(characterId?, options?)`

Fetches the default persona when `characterId` is omitted or `null`. Pass a
character id to ask the host for that character-specific persona.

```ts
const defaultPersona = await layla.personas.get();

console.log(defaultPersona.name, defaultPersona.description);
```

```ts
const characterPersona = await layla.personas.get(character.id, {
  signal: controller.signal,
});
```

The returned `LaylaPersona` contains:

- `name`
- `description`

## `layla.tts.getVoices(options?)`

Fetches the TTS voices installed in Layla.

```ts
const voices = await layla.tts.getVoices();

for (const voice of voices) {
  console.log(voice.id, voice.name, voice.tags);
}
```

Pass an abort signal as the first argument:

```ts
const voices = await layla.tts.getVoices({
  signal: controller.signal,
});
```

Each `LaylaTTSVoice` contains:

- `id`
- `type`
- `tags`
- `name`

## `layla.tts.generateVoice(ttsVoiceId: string | null, text, options?)`

Generates and plays voice audio on the host device using the selected TTS
voice. The promise resolves after the host emits `on_finished_speaking`, which
means playback has completed. Pass `null` as `ttsVoiceId` to use Layla's global
default TTS voice:

```ts
await layla.tts.generateVoice(
  null,
  'I will use your default Layla voice.',
);
```

Pass a voice ID to use a specific installed voice:

```ts
const [voice] = await layla.tts.getVoices();

if (voice) {
  await layla.tts.generateVoice(
    voice.id,
    'I will say this out loud through Layla.',
  );
}
```

Pass an abort signal as the third argument:

```ts
await layla.tts.generateVoice(voice.id, 'Stop me if the UI changes.', {
  signal: controller.signal,
});
```

Aborting an in-progress `generateVoice(...)` call sends `stop_speaking` to the
host.

## `layla.tts.generateVoiceToFile(ttsVoiceId, text, save?, options?)`

Generates voice audio without playing it. Pass a voice ID or `null` to use
Layla's global default TTS voice. With the default `save: false`, the result's
`audio_data_base64` contains a ready-to-use audio data URI:

```ts
const result: GenerateVoiceToFileResult =
  await layla.tts.generateVoiceToFile(
    null,
    'Generate this line without playing it.',
  );

if (result.success && result.audio_data_base64) {
  audioElement.src = result.audio_data_base64;
}
```

Pass `true` as the third argument to ask the host to save the generated audio
inside the mini-app's private files. The result then contains `filename`
instead of audio data:

```ts
const result = await layla.tts.generateVoiceToFile(
  voice.id,
  'Save this generated line.',
  true,
  { signal: controller.signal },
);

if (!result.success || !result.filename) {
  throw new Error(result.message ?? 'Voice generation failed');
}
```

`GenerateVoiceToFileResult` contains `success`, `audio_data_base64`,
`filename`, and an optional `message`. The audio data includes its data URI
prefix. A saved filename includes its extension.

## `layla.tts.stopSpeaking(options?)`

Stops any in-progress TTS playback on the host device. The promise resolves
after the host emits `on_finished_speaking`, which is also the event used when
normal playback completes.

```ts
stopButton.onclick = () => {
  void layla.tts.stopSpeaking();
};
```

Pass an abort signal as the first argument if the UI no longer needs to wait for
the stop acknowledgement:

```ts
await layla.tts.stopSpeaking({
  signal: controller.signal,
});
```

## Speech-to-text

Microphone speech input uses the `layla.stt` surface. It has three parts: a
`startListening()` request that asks the host to begin capturing microphone
audio, a `speechRecognized` event that delivers transcripts asynchronously as
the host's speech-to-text service recognises them, and a `stopListening()`
request that releases the microphone.

### `layla.stt.startListening(options?)`

Asks the host to start listening on the device microphone. The promise resolves
once the host emits `on_stt_listening_started`, confirming the recogniser
started successfully, or rejects on error/abort. It takes no arguments other
than the shared request options.

```ts
await layla.stt.startListening();
```

Pass an abort signal to stop waiting for the start acknowledgement:

```ts
await layla.stt.startListening({ signal: controller.signal });
```

### `layla.stt.stopListening(options?)`

Asks the host to stop listening and release the microphone. The promise resolves
once the host emits `on_stt_listening_stopped`, or rejects on error/abort. This
stops the host recogniser; it does not remove your `speechRecognized`
subscription — use `off('speechRecognized', ...)` for that.

```ts
await layla.stt.stopListening();
```

### `layla.stt.on('speechRecognized', listener)`

Recognised speech is not returned by `startListening()`; it arrives through the
`speechRecognized` event. Subscribe before (or right after) starting so no
transcript is missed. Each event carries a `transcript` string.

```ts
const onSpeech: STTSpeechRecognizedListener = ({ transcript }) => {
  console.log('Heard:', transcript);
};

layla.stt.on('speechRecognized', onSpeech);

await layla.stt.startListening();

// Later, when the mini-app no longer needs microphone input:
layla.stt.off('speechRecognized', onSpeech);
```

The resource attaches its window `message` listener only while it has
subscribers and detaches it once the last listener is removed with `off(...)`.

## Background audio player

Background music and long-form audio use the separate
`layla.backgroundAudio` surface. Its control methods are fire-and-forget in the
host protocol: each returned promise resolves when the command has been posted
to the WebView bridge, not when playback reaches a particular state.

Start a queue with `start(tracks: BackgroundAudioTrack[]): Promise<void>`.
Starting again replaces the current queue. Each track has a required `file`
(a local path relative to the mini-app root or a remote audio URL) and its own
optional metadata:

```ts
const tracks: BackgroundAudioTrack[] = [
  {
    file: 'audio/intro.mp3',
    title: 'Intro',
    artist: 'Layla Mini-App',
    albumTitle: 'Stories',
    artworkUrl: 'https://example.com/artwork.jpg',
  },
  { file: 'https://example.com/audio/episode.mp3', title: 'Episode 1' },
];
await layla.backgroundAudio.start(tracks);
```

`artworkUrl`, when provided, must be a remote HTTPS URL. Metadata may be shown
on the lock screen or in the media notification for the current track.

Both overloads use the same SDK method name, `start`. Non-empty object arrays
send `start_background_audio_player_v2` with the tracks as the request data;
the host must support that command. Dispatch is based on input shape, not host
version. Do not mix strings and track objects or pass a second metadata
argument with track objects.

The legacy `start(queueAudioFiles: string[], metadata?: BackgroundAudioMetadata):
Promise<void>` overload is deprecated but still works unchanged:

```ts
// Deprecated: shared metadata for the whole queue.
await layla.backgroundAudio.start(['intro.mp3', 'chapter-1.mp3'], {
  title: 'A quiet journey',
  artist: 'Layla Mini-App',
});
```

It sends the original `start_background_audio_player` command with
`{ queueAudioFiles, metadata? }`. `BackgroundAudioMetadata` and
`LaylaApiStartBackgroundAudioPlayer` remain exported and are deprecated;
prefer `BackgroundAudioTrack` and `LaylaApiStartBackgroundAudioPlayerV2`.
An empty array (`start([])`, including a typed empty track array) also uses
the original command because its element shape cannot be distinguished.

Control playback with:

```ts
await layla.backgroundAudio.pause();
await layla.backgroundAudio.resume();
await layla.backgroundAudio.skip();   // next track
await layla.backgroundAudio.skip(0);  // zero-based queue index
await layla.backgroundAudio.stop();   // clears and releases the player
```

`pause()` retains the queue and playback position. `stop()` clears the queue,
so playback must be restarted with `start(...)`.

Listen for track changes, periodic status, and queue completion:

```ts
const onTrackChanged: BackgroundAudioTrackChangedListener = ({
  currentIndex,
  previousIndex,
}) => console.log(previousIndex, currentIndex);

const onStatus: BackgroundAudioStatusListener = (status) => {
  console.log(status.playing, status.currentTime, status.duration);
};

const onFinished: BackgroundAudioFinishedListener = () => {
  console.log('The queue finished and the player was released.');
};

layla.backgroundAudio.on('trackChanged', onTrackChanged);
layla.backgroundAudio.on('status', onStatus);
layla.backgroundAudio.on('finished', onFinished);

layla.backgroundAudio.off('trackChanged', onTrackChanged);
layla.backgroundAudio.off('status', onStatus);
layla.backgroundAudio.off('finished', onFinished);
```

Status contains `playing`, `currentIndex`, `currentTime`, `duration`, and
`isLoaded`. The host normally emits status about once per second while active,
but may throttle or suspend it while the app is backgrounded. Do not use status
events to drive queue logic.

## Database

The `layla.db` surface runs SQL against a private sqlite database. Each mini-app
gets its own database; it is not shared with the Layla app or with other
mini-apps, so it is the place to persist structured mini-app state such as
settings, saved records, or caches.

### `layla.db.executeSql(query, params?, options?)`

Asks the host to run a single SQL statement. The promise resolves once the host
emits `on_execute_sql_response`, or rejects on error/abort. Use `?` placeholders
in `query` and pass their values in `params` so the host binds them safely
rather than interpolating untrusted values into the SQL string.

```ts
await layla.db.executeSql(
  'CREATE TABLE IF NOT EXISTS notes (id INTEGER PRIMARY KEY, body TEXT)',
);

const insert = await layla.db.executeSql(
  'INSERT INTO notes (body) VALUES (?)',
  ['Remember to water the plants.'],
);
console.log(insert.insertId, insert.rowsAffected);

const read: ExecuteSqlResult = await layla.db.executeSql(
  'SELECT id, body FROM notes WHERE body LIKE ?',
  ['%plants%'],
);
for (const row of read.rows) {
  console.log(row.id, row.body);
}
```

The result is an `ExecuteSqlResult` with:

- `rows` — rows returned by a read, each a column-to-value map. Empty for writes.
- `rowsAffected` — number of rows changed by an INSERT/UPDATE/DELETE.
- `insertId` — row id of the last inserted row (0 when not applicable).

Pass an abort signal to stop waiting for the response:

```ts
await layla.db.executeSql('SELECT 1', undefined, { signal: controller.signal });
```

## Layla Cloud

The `layla.cloud` surface bridges a mini-app to the Layla Cloud account signed
in on the device. It hands back an access token; the mini-app calls Layla Cloud
HTTP APIs with it directly using ordinary `fetch`. The SDK does not proxy those
requests and never stores the token.

### `layla.cloud.login(options?)`

Asks the host for the signed-in Layla Cloud account's access token, prompting
the user to log in when there is no session yet. The promise resolves once the
host emits `on_layla_cloud_login`, or rejects on error/abort.

It resolves with the access token, or with `null` when the user declined to log
in. `null` is a normal outcome, not an error: treat it as "no cloud features
this session" and keep the mini-app usable without them.

```ts
const accessToken: CloudLoginResult = await layla.cloud.login();

if (accessToken === null) {
  showMessage('Sign in to Layla Cloud to sync your data.');
  return;
}

const response = await fetch('https://api.layla-network.ai/some/endpoint', {
  headers: { Authorization: `Bearer ${accessToken}` },
});
```

The host owns the whole sign-in flow, so the call stays pending for as long as
the user takes over an interactive login — show a waiting state rather than a
short timeout. Do not persist the token: ask again when a request comes back
unauthorized, since the host may have refreshed or dropped the session in the
meantime.

Pass an abort signal to stop waiting for the response:

```ts
await layla.cloud.login({ signal: controller.signal });
```

Aborting stops the mini-app waiting; it does not close a login the host has
already put in front of the user.

## Agents

The `layla.agents` surface runs Layla's agents on the host. The agent uses the
host's tools, browser and files; the mini-app sends the request and waits for
the result.

### `layla.agents.run(agent, options?)`

```ts
run(
  agent: string | AgentDefinition,
  options?: RunAgentOptions,
): Promise<AgentRunResult>;

type AgentDefinition = Record<string, unknown>;

interface RunAgentOptions extends RequestOptions {
  /** The text the agent's first tool reads as its input. */
  input?: string;
  /** Arguments of the agent's tools, by name, as a model would supply them. */
  params?: Record<string, unknown>;
  onProgress?: (progress: AgentRunProgress) => void;
}
```

Pass a string to run an agent saved in Layla (or a built-in agent) by id, or an
object to run a whole agent definition: the JSON the Agents app exports for an
agent, parsed. An empty id or a value that is neither rejects with `LaylaError`
without contacting the host. The agent's triggers play no part: this call is
what runs it.

```ts
const run: AgentRunResult = await layla.agents.run('my-summariser', {
  input: articleText,
  params: { length: 'short' },
  onProgress: (progress: AgentRunProgress) => console.log(progress.type, progress.status),
});

if (run.error) {
  showError(`${run.agent_name} failed: ${run.error}`);
} else {
  showResult(run.output);
}
```

`params` are the arguments of the agent's tools, by name, as a model would
supply them in a tool call. An agent that lets the AI choose a tool's inputs
must be given them, since there is no model to ask; without them that run
rejects.

The promise resolves with the run's result once the host emits
`on_run_agent_response`. A run whose tool failed still resolves, with `error`
set and `output` holding what the failing step reported. It rejects with
`LaylaError` when the host emits `on_error`: the agent could not be started,
needs a model, was refused by the user or stopped on the host, or the host
cannot run agents from where the mini-app is running (a background `task.js`,
for example). Older Layla builds reject the unknown command. Layla may ask the
user to allow each run before it starts, so the call can stay pending until
they answer.

Progress arrives as `on_run_agent_progress` events: one `agent_started`, then
`tool_started`, any number of `tool_progress`, and `tool_finished` for each tool
in the agent's pipeline. `tool_index` is the tool's 0-based position (`null` for
`agent_started`), `status` is always readable text, and `error` is set only on
a `tool_finished` that reports a failure. A throwing `onProgress` does not stop
the run.

Runs queue and go one at a time. Aborting rejects with `LaylaAbortError` at
once, but there is no command to stop a single run on the host: it continues
until it ends or the mini-app closes, and the next queued run waits for it.

```ts
await layla.agents.run('my-summariser', { input, signal: controller.signal });
```

Wire contract: the SDK sends `{ cmd: 'run_agent', data: { agent_id } }` (or
`{ agent }` for a definition), plus `input` and `params` when given. The host
answers with `on_run_agent_progress` events and then
`{ event: 'on_run_agent_response', data: AgentRunResult }`, or `on_error`.

## `layla.classifier.getSentiment(text, options?)`

Scores a piece of text with Layla's sentiment classifier and returns `SentimentValues`, keyed by emotion category.

```ts
const sentiment = await layla.classifier.getSentiment(
  'I am thrilled to start this new project.',
);

console.log(sentiment);
```

## `layla.classifier.decision.getStatus(options?)`

Resolves with `LaylaDecisionModelStatus`: whether a decision model can answer
now (`available`), which one (`provider`), whether it runs on the device
(`local`), and its limits (`max_options` per question, `max_input_tokens` of
question and state together).

## `layla.classifier.decision.make(request, options?)`

Decision models are small, fast on-device models that answer questions about a
text with a probability for every option, in a fraction of a second, without
generating text. Use them for quick checks that would otherwise cost a full LLM
call: should the character send a picture, is this worth remembering, which
character should reply, which tool does the user want.

`layla.classifier.decision.make(request)` takes TypeSafe's System One request
(`POST /v1/systemone`, served by Jev, Kev, THX-01 and Laya) unchanged and
resolves with its response, so code written for any of them works here. Check
`getStatus()` first: `make()` rejects when no decision model is installed.

```ts
const status = await layla.classifier.decision.getStatus();
// { available, provider, local, max_options, max_input_tokens }

if (status.available) {
  const { answers } = await layla.classifier.decision.make({
    state: 'Alex: send me a selfie?\nLayla: *snaps a photo and sends it*',
    questions: {
      picture: {
        type: 'choice',
        instructions: 'What should Layla do now?',
        criteria: {
          send_picture: 'send or show Alex a photo, selfie or image',
          keep_talking: 'just keep talking, no picture',
        },
      },
      upset: { type: 'noul', instructions: 'Is Alex upset?' },
      mood: {
        type: 'score',
        instructions: 'How is Alex feeling?',
        criteria: ['very negative', 'negative', 'neutral', 'positive', 'very positive'],
      },
    },
  });

  answers.picture.choice; // 'send_picture'
  answers.picture.probabilities; // { send_picture: 0.99, keep_talking: 0.01 }
  answers.upset.noul; // probability of yes, 0..1
  answers.mood.score; // expected level, 0-based and fractional
}
```

Question types, as in System One:

- `noul`: is the statement true? Optional `criteria: { true, false }` says what
  each means. The answer is `{ noul }`, the probability of yes.
- `choice`: which option fits? `criteria` maps each option name to what it means
  (`null` for the name alone); a plain list of names also works. The answer has
  `choice`, `confidence` and `probabilities` by name.
- `score`: where on an ordered scale? `criteria` lists the levels, lowest first.
  The answer has `score` (the expected level), `confidence`, `legend` and
  `probabilities`, both keyed by level index (`"0"`, `"1"`, ...).

`state`, `instructions` and descriptions may be strings or JSON. `model` is
accepted and ignored: the host answers with its own model, named in the
response's `model`. Image (`box`) questions are not supported. A request may ask
up to 16 questions; each question may have up to `max_options` options.

Phrasing that works:

- Keep the state to what the question needs, usually the last exchange as
  `Name: text` lines. The model reads at most `max_input_tokens` of question and
  state together and drops the rest of the state from its end.
- Say what each option means. A described choice beats a bare yes/no.
- Describe every score level, lowest first.
- Do not ask it to compare numbers or do arithmetic; work those out in code.

`make` is generic over the questions, so each answer is typed by its
question's `type` (`LaylaDecisionAnswerFor`). It rejects with a `LaylaError`
when no decision model is installed or a question is malformed, and with
`LaylaAbortError` when aborted.

## `layla.characters.update(character, options?)`

Updates a Layla character and resolves with the updated character id. If the host creates a new character, the returned id may differ from the id you passed in.

```ts
const updatedId = await layla.characters.update({
  id: character.id,
  data: {
    ...character.data,
    data: {
      ...character.data.data,
      description: 'A careful strategist with a dry sense of humor.',
    },
  },
});
```

To include images when updating a character, store base64-encoded image URIs in `character.data.data.extensions`. Include the data URI prefix, such as `data:image/png;base64,`. Each field sets only its own image:

| Extension | Sets |
| --- | --- |
| `image` | The character's portrait |
| `background_image` | The character's background |
| `chat_background_image` | The chat background |

An image you leave out keeps the character's stored one. Where a character has no background or chat background, Layla shows the portrait, so a new character only needs `image`.

```ts
const updatedId = await layla.characters.update({
  id: 'new-character',
  data: {
    spec: 'chara_card_v2',
    spec_version: '2.0',
    data: {
      name: 'Mira',
      description: 'A warm sci-fi guide.',
      personality: 'curious, kind',
      scenario: '',
      first_mes: "Hi, I'm Mira.",
      mes_example: '',
      creator_notes: '',
      system_prompt: '',
      post_history_instructions: '',
      alternate_greetings: [],
      tags: ['sci-fi'],
      creator: 'My Mini-App',
      character_version: '1.0',
      extensions: {
        image: imageSrc,
      },
    },
  },
});
```

## `layla.images.getImageGenerationModels(options?)`

Returns the image generation models that are immediately available on the host. Models that are not downloaded are omitted. Each entry has an `id`, `name`, and `description`. Pass a model's `id` as the `modelId` argument to `generateImage(...)` to generate with that specific model.

Current hosts also include, on each entry:

- `capabilities` (`LaylaImageGenCapabilities`): which `generateImage` settings the model honours — `negative_prompt` (with `negative_prompt_needs_cfg`: the negative prompt only takes effect with `cfg` above 1), `cfg`, `steps`, `scheduler`, `img2img` (base image, `denoiseStrength` and `mask`), `reference_images`, `use_gpu`, `preview`, `transparent_output`, `size_range` (`{ min, max, step }` or `null`) and `size_presets` (`{ width, height }[]`; empty when the size cannot be set).
- `settings` (`LaylaImageGenSettings`): the settings saved for the model in Layla, used for any setting a request omits. Settings the model ignores are `null`; `seed` is `-1` for random.

Both are absent on older Layla builds.

```ts
const models = await layla.images.getImageGenerationModels();

for (const model of models) {
  console.log(model.id, model.name, model.description);
}
```

## `layla.images.generateImage(prompt, onProgress, img2img_base64?, modelId?, options?)`

Generates an image from a prompt. Progress updates are reported through the callback. The returned value is a ready-to-use image source string, or `null` if the host does not return an image.

```ts
const imageSrc = await layla.images.generateImage(
  'A cozy pixel-art study with warm lamplight',
  (status, step, totalSteps) => {
    setProgress({
      status,
      step,
      totalSteps,
    });
  },
);

if (imageSrc) {
  previewImage.src = imageSrc;
}
```

Pass `img2img_base64` when the host should use an existing image as the image-to-image base. Include the data URI prefix, such as `data:image/png;base64,`.

```ts
const imageSrc = await layla.images.generateImage(
  'Restyle this portrait as soft watercolor',
  onProgress,
  sourceImageBase64,
);
```

Pass `modelId` to generate with a specific image model — one of the `id`s returned by `getImageGenerationModels()`. When omitted, the host uses its default image model.

```ts
const [model] = await layla.images.getImageGenerationModels();

const imageSrc = await layla.images.generateImage(
  'A cozy pixel-art study with warm lamplight',
  onProgress,
  undefined,
  model?.id,
);
```

The fifth argument is a `GenerateImageOptions` object (exported from the package
root). It extends `RequestOptions` with `referenceImages?: string[]`, forwarded
unchanged as the wire field `reference_images`. Existing calls and `{ signal }`
options remain compatible.

Each reference must be a base64 image data URI, such as
`data:image/png;base64,...` or `data:image/jpeg;base64,...`. Raw base64 and remote
URLs are not accepted. References supply native edit conditioning; they are
separate from, and can be combined with, the third argument's img2img base image.
The order of references is preserved.

```ts
const options: GenerateImageOptions = {
  referenceImages: [portraitDataUri, styleDataUri],
  signal: new AbortController().signal,
};

try {
  const imageSrc = await layla.images.generateImage(
    'Paint the referenced subject using the style of the second image',
    onProgress,
    undefined, // optional img2img base image
    referenceModelId,
    options,
  );
  if (imageSrc) previewImage.src = imageSrc;
} catch (error) {
  if (error instanceof LaylaError) {
    showError(error.message);
  } else {
    throw error;
  }
}
```

Reference images require a Layla host implementing
`generate_image.reference_images` and a compatible image model. On such hosts,
a non-empty array with an unsupported model rejects with `LaylaError`; omitted
or empty references preserve ordinary generation. Invalid reference data URIs
also reject with the host's error message. Older hosts may ignore the field, so
use a compatible host when the result depends on reference conditioning.
On older Layla builds `getImageGenerationModels()` has no `capabilities`:
availability alone does not imply reference image support. Current builds
report it as `capabilities.reference_images`.

### Generation settings

The other `GenerateImageOptions` fields override the model's saved settings:

| Option | Wire field | Values |
| --- | --- | --- |
| `negativePrompt` | `negative_prompt` | string |
| `width`, `height` | `width`, `height` | positive integers within `size_range` (rounded to its `step`), or one of `size_presets`; an omitted side keeps its saved value |
| `steps` | `steps` | positive integer |
| `cfg` | `cfg` | finite number, 0 or above |
| `seed` | `seed` | `-1` for random, otherwise a positive integer |
| `scheduler` | `scheduler` | `LaylaImageGenScheduler`: `dpm`, `dpm_karras`, `dpm_sde`, `dpm_sde_karras`, `euler`, `euler_karras`, `euler_a`, `euler_a_karras`, `lcm` |
| `denoiseStrength` | `denoise_strength` | 0 through 1 |
| `mask` | `mask_base64` | inpaint mask as a base64 image data URI (white is repainted); requires the img2img base image |
| `useGpu` | `use_gpu` | boolean |
| `showPreview` | `show_preview` | boolean; previews arrive in `onProgress`'s `details.preview` |
| `upscale` | `upscale` | `true` upscales with the upscaler saved for the model, or the first downloaded one (ignored when none is downloaded); `false` skips upscaling |

An omitted or `null` option keeps the saved setting. A model's `settings` use
the wire (snake_case) names; mapped onto these options they are always
accepted, `null` values included. An invalid value, or a setting the model
does not honour, is ignored rather than rejected: the saved setting is used and
generation goes ahead. A size side outside `size_range` keeps its saved value;
without a range, a width and height that are not a listed pair keep the saved
size. Compare the `settings` passed to `onGenerated` with your request to see
what was ignored.

`onProgress` receives a fourth `details` argument
(`GenerateImageProgressDetails`): `phase` (`'preparing' | 'sampling' |
'upscaling' | 'refining' | 'decoding'` or `null`), `phaseStep`, `phaseTotal`,
and `preview` (a data URI or `null`). Existing three-argument callbacks keep
working.

`onGenerated(info)` is called just before the promise resolves with
`{ modelId, settings }`: the model used and its settings, with a random seed
resolved, so a result can be reproduced by passing `info.settings.seed` back.

```ts
const [model] = await layla.images.getImageGenerationModels();

const imageSrc = await layla.images.generateImage(
  'A lighthouse at dusk',
  (status, step, totalSteps, details) => {
    setProgress({ status, step, totalSteps, phase: details.phase });
    if (details.preview) previewImage.src = details.preview;
  },
  undefined,
  model.id,
  {
    width: 1024,
    height: 768,
    seed: -1,
    showPreview: model.capabilities?.preview ? true : undefined,
    onGenerated: ({ settings }) => saveSeed(settings.seed),
  },
);
```

Older Layla builds ignore every generation setting, omit `capabilities` and
`settings` from the model list, never call `onGenerated`, and report
`details` as `{ phase: null, phaseStep: 0, phaseTotal: 0, preview: null }`.
Check that `model.capabilities` exists before relying on a setting.

The browser mock lists capabilities and settings for its sample models, applies
requested settings in the `settings` it reports, and sends a placeholder preview
when `showPreview` is on. It does not drop unsupported or invalid settings the
way the host does.

The browser mock accepts references and returns its usual placeholder image;
it does not emulate reference conditioning or model capability checks. Use a
compatible Layla host to verify those behaviors.

Use an abort signal when the UI can cancel image generation. `img2img_base64` and `modelId` come before the options argument, so pass `undefined` for the ones you are not using:

```ts
const controller = new AbortController();

const imagePromise = layla.images.generateImage(
  prompt,
  onProgress,
  undefined,
  undefined,
  { signal: controller.signal },
);

controller.abort();

try {
  await imagePromise;
} catch (error) {
  if (error instanceof LaylaAbortError) {
    return;
  }

  throw error;
}
```

## Image generation tag dictionaries on `layla.images`

These text-only APIs require a host implementing the `image_gen_tag_*`
commands. Managed dictionaries are shared with Layla's tag manager. Discover
those filenames first, or create a raw dictionary CSV by upserting its first tag.

| Method | Resolves with |
| --- | --- |
| `getTagDictionaries(options?)` | `LaylaImageGenTagDictionaryData[]`: objects with `dictionary_filename` |
| `getTags(dictionaryFilename, options?)` | `LaylaImageGenTagPage` |
| `getTag(dictionaryFilename, english, options?)` | `LaylaImageGenTag \| null` |
| `upsertTag(dictionaryFilename, tag, replacing?, options?)` | The persisted `LaylaImageGenTag` |
| `deleteTag(dictionaryFilename, english, options?)` | `boolean`: false when already absent |
| `searchTags(dictionaryFilename, query, options?)` | `ImageGenTagSearchResult` |
| `suggestTags(dictionaryFilename, query, options?)` | `LaylaImageGenTagSuggestion[]`: picker-ranked autocomplete |

All methods are on `layla.images`, and each dictionary operation requires a
filename independently. A filename such as `my-dictionary/tags.csv` is relative
to the host's app-data tags folder (`IMG_GEN_TAGS_PATH`), rather than the
mini-app's private file directory. The host rejects absolute paths, URIs,
backslashes, NULs, and empty, `.` or `..` path segments. Available managed
dictionaries are returned in the tag library's order (most recently updated
first). An empty list is valid. Other existing relative main CSV paths can also
be supplied directly to the operations.

`LaylaImageGenTag` contains:

```ts
{ english: string; category: number; post_count: number; aliases: string[] }
```

`category` and `post_count` are nonnegative integers. `english` is the canonical
name and must be non-empty. This API edits main CSV fields; managed dictionary
translations are preserved during updates and moved on renames, and removed
when a tag is deleted. Names are unique within each dictionary.

`getTags` accepts `ImageGenTagListOptions`: `{ offset?, limit?, category?, signal? }`.
Offset defaults to 0 and limit to 50; both must be nonnegative integers.
Omit category or pass null for all categories. `limit: 0` returns no entries but
still reports the total, and offsets beyond the end produce an empty page.
Listing follows dictionary file order. A `LaylaImageGenTagPage` contains
`{ dictionary_filename, tags, total, offset, limit }`; total counts filtered
matches before pagination.

`searchTags` requires non-empty query text and accepts `ImageGenTagSearchOptions`,
which adds `mode?: 'prefix' | 'name'` to the list options. The default is `'name'`
(substring matching). Search covers canonical English names and aliases, ignores
case, and normalizes spaces and dashes to underscores. Exact canonical names
come first, then matches in file order. `ImageGenTagSearchResult` adds `query` and
the resolved `mode` to the page. These searches do not search translations.

For prompt autocomplete, prefer `suggestTags(filename, currentTagToken, options?)`.
It calls the exact `ImgGenTagService.suggest()` implementation used by the native
prompt picker, after `prepareSearch()` builds its index in short slices. This
supports fuzzy subsequence matching, aliases, typo-correction fallback and
popularity ranking. Queries containing non-ASCII letters select translation
search, when the managed dictionary has a translations CSV. The API supplies no
embedding names, so it does not produce pinned embedding suggestions.

`ImageGenTagSuggestOptions` accepts `limit?: number` (default 40, matching the
picker) and `signal?: AbortSignal`. Limit must be a nonnegative integer. An empty
or whitespace-only query and limit 0 both return `[]`. Suggestions are bounded,
with no offset, category filter, search mode, or total count. Each
`LaylaImageGenTagSuggestion` has:

```ts
{
  replacement_tag: string; // canonical tag to insert
  primary_text: string; // display name
  secondary_text?: string; // matching alias or translation, when present
  match_type: 'fuzzy' | 'alias' | 'translation' | 'correction' | 'embedding';
  category: number;
  post_count: number;
  score: number; // relevance, not a probability
}
```

The SDK preserves the engine's relevance order and metadata. It extracts the
`suggestions` array from `on_image_gen_tag_suggest_tags_response`; that wire
response also includes `dictionary_filename`, `query`, and the resolved `limit`.
`image_gen_tag_suggest_tags` takes those same three fields (limit is optional).

```ts
const suggestions = await layla.images.suggestTags(filename, 'blu hr', { limit: 40 });
for (const suggestion of suggestions) {
  console.log(suggestion.primary_text, suggestion.secondary_text, suggestion.score);
  // Insert suggestion.replacement_tag when the user selects it.
}
```

Pass only the tag being edited, rather than the whole comma-separated prompt.
Debounce interactive calls by 150 ms, matching the picker; SDK calls are not
debounced automatically. The first request or a dictionary switch still loads
the CSVs and builds the index. Warm calls reuse the service/index, with no
full-dictionary state scan to check the filename. Edits invalidate the index;
the next suggestion rebuilds it. This endpoint requires a host implementing
`image_gen_tag_suggest_tags`. `searchTags` retains its paginated name/prefix
contract and is intended for dictionary browsing.

```ts
import type { LaylaImageGenTag, ImageGenTagSearchResult } from '@layla-network/sdk';

const [dictionary] = await layla.images.getTagDictionaries();
if (dictionary) {
  const filename = dictionary.dictionary_filename;
  const page = await layla.images.getTags(filename, { offset: 0, limit: 25, category: 0 });
  const matches: ImageGenTagSearchResult = await layla.images.searchTags(
    filename, 'blue', { mode: 'prefix', limit: 10 },
  );
  const entry: LaylaImageGenTag = {
    english: 'custom_tag', category: 0, post_count: 0, aliases: ['custom_alias'],
  };
  const created = await layla.images.upsertTag(filename, entry);
  const renamed = await layla.images.upsertTag(
    filename, { ...created, english: 'renamed_tag' }, created.english,
  );
  const stored = await layla.images.getTag(filename, renamed.english);
  const deleted = await layla.images.deleteTag(filename, renamed.english);
}
```

Omitting `replacing` or passing null creates a tag; passing an exact existing
name replaces its fields in place and can rename it. New tags appear first in
file order. Duplicate names and missing replacement targets reject with
`LaylaError`. Lookups return null only for absent tags in an existing dictionary;
missing dictionaries, invalid paths and failed saves reject with `LaylaError`,
except that creating a new tag with `upsertTag` creates a missing main CSV and
parent folders. The dictionary starts empty in memory and is saved only after
the tag validates; invalid tags leave no file behind. A non-null `replacing`
still requires an existing dictionary and target tag. Existing unreadable or
malformed files reject and are not overwritten as empty dictionaries.
Auto-created raw CSVs can be used by filename with every tag operation, but
`getTagDictionaries()` lists only dictionaries registered in the host tag manager.
Mutations resolve after persistence. The host may reuse a cached service for
the same filename and reloads when the filename changes.

Every method accepts a `signal` in its final options argument. Aborting stops
waiting locally; it does not roll back a host edit already in progress. For
upserts, pass null as `replacing` when supplying options for creation:
`upsertTag(filename, tag, null, { signal })`.

For browser development, seed `installLaylaMock({ imageTagDictionaries: {
  'demo/tags.csv': [{ english: 'blue_hair', category: 0, post_count: 100, aliases: [] }],
} })`. The default is `mock/tags.csv` with two sample tags; pass `{}` for an
empty library. The mock clones the seed, supports every tag operation, and keeps
edits across dictionary switches until uninstall. It writes no real CSV files
and does not persist these dictionaries in localStorage.

Browser mock suggestions approximate fuzzy name/alias matching and popularity
ranking on the seeded dictionaries. They are bounded and reflect mock edits,
but do not reproduce the native translation or typo-correction engine.

The tag DTOs, seven request types and seven response types are exported from the
package root alongside the Images options/result types above. Exact
declarations are in `references/types.d.ts`, generated when the skill is packaged.

## `layla.neodragon.generateVideo(imageDataBase64, prompt, options?)`

Generates an MP4 video from a still image with NeoDragon. The source image must
be a base64 data URI, including its media prefix. The returned
`video_data_base64` is also a complete data URI and can be assigned directly to
a `<video>` element.

```ts
const result = await layla.neodragon.generateVideo(
  sourceImageDataUri,
  'A slow camera push-in while the leaves move in a gentle breeze',
  {
    onProgress: ({ stage, current, total, fraction }) => {
      setProgress({ stage, current, total, fraction });
    },
  },
);

videoElement.src = result.video_data_base64;
console.log(result.seed, result.width, result.height, result.duration_ms);
```

`NeoDragonGenerateVideoOptions` accepts:

- `seed?: number` — omit for a random seed. Zero is valid and reproducible.
- `upscale?: boolean` — defaults to `true` for 1024x640 output; pass `false`
  for NeoDragon's native 512x320 output.
- `fps?: number` — MP4 playback rate from 1 through 60; defaults to 24.
- `cinematicPrompt?: boolean` — whether the host appends NeoDragon's cinematic
  prompt modifier; defaults to `true`.
- `crop?: { x, y, width, height }` — a normalized source-image region applied
  before NeoDragon's 16:10 center crop.
- `onProgress?: (progress) => void` — receives engine-stage milestones.
- `signal?: AbortSignal` — rejects locally with `LaylaAbortError` when aborted.

Progress contains `stage` (for example `loading`, `text`, `sampling`, or
`decoding`), `current`, `total`, and `fraction`. `fraction` is the current
stage's `current / total`, clamped to 0..1; it is not a wall-clock estimate.
A throwing progress listener is ignored so it cannot terminate generation.

The resolved `NeoDragonGenerateVideoResult` contains the MP4 data URI, resolved seed,
output width and height, frame count, FPS, playback duration in milliseconds,
and generation time in milliseconds:

```ts
type NeoDragonGenerateVideoResult = {
  video_data_base64: string;
  seed: number;
  width: number;
  height: number;
  frame_count: number;
  fps: number;
  duration_ms: number;
  generation_time_ms: number;
};
```

Video generations are serialized with each other so progress remains
unambiguous on hosts that do not echo request IDs. Aborting closes the SDK
promise but does not cancel NeoDragon on the host because the protocol has no
video-cancel command; the next queued video starts after the host sends the
terminal response. The Layla host must implement `neodragon_generate_video`, so
keep host and SDK versions synchronized for this API.

## `layla.nightmareMobile.getModels(options?)`

Lists the Nightmare Mobile WAN model catalog, including undownloaded models.
Returns `NightmareMobileModel[]`. Models follow the host's build/content
visibility settings. Check `downloaded` before offering a model for generation;
it is false while downloading or unpacking, as well as when missing.

```ts
const models = await layla.nightmareMobile.getModels();
for (const model of models) {
  console.log(model.id, model.name, model.downloaded);
}
```

Each model has `id`, `name`, `description`, `downloaded`, `start_image`
(`'none' | 'optional' | 'required'`), `end_image`, `size_presets` (width/height
pairs), `size_multiple`, `min_size`, `max_size`, `max_area`, `trained_fps`,
`max_duration`, `frame_options`, and `fps_options`. Current hosts add
`max_frames`, `control_frames` (whether `vaceStrength` applies), `preview`
(whether `showPreview` works; `null` until downloaded) and `settings`
(`LaylaNightmareMobileSettings`, the settings saved in Nightmare Mobile, used
for omitted options; `null` until downloaded). `generateVideo` applies these
limits to requested options, ignoring ones that do not fit.
Listing takes optional `RequestOptions` and runs independently of generation.

## `layla.nightmareMobile.generateVideo(modelId, prompt, options?)`

Generates a WAN MP4 with a downloaded model. The host starts from the model's
settings saved in Nightmare Mobile on every request and applies the supplied
options for that run only; API runs never change the saved settings. Omitted
values, including saved start/end images, preview, LoRAs, and sampling settings,
come from the saved settings. The generated clip also remains in the host's
Nightmare Mobile history.

```ts
const models = await layla.nightmareMobile.getModels();
const model = models.find(({ downloaded }) => downloaded);
if (!model) throw new Error('Download a Nightmare Mobile model in Layla first');

const result = await layla.nightmareMobile.generateVideo(
  model.id,
  'Waves roll onto the beach, fixed camera',
  {
    width: 640, height: 352, frames: 49, fps: 24,
    seed: '18446744073709551615',
    onProgress: (progress) => setVideoProgress(progress),
  },
);
videoElement.src = result.video_data_base64;
```

`NightmareMobileGenerateVideoOptions` extends `RequestOptions`:

| Option | Meaning / wire field |
| --- | --- |
| `negativePrompt?: string \| null` | `negative_prompt`; empty string clears the saved negative prompt for this run |
| `width?: number \| null`, `height?: number \| null` | Integers from `min_size` through `max_size`, rounded to `size_multiple`. One side alone is fitted with the saved other side within `max_area`; two sides over `max_area` keep the saved size |
| `frames?: number \| null` | 1 through `max_frames`, rounded to the 4n + 1 frames Wan generates; independent of fps |
| `fps?: number \| null` | Playback rate, 1 through 60; independent of frames |
| `seed?: number \| string \| null` | `-1` for random, otherwise an unsigned 64-bit integer; use decimal strings for large values |
| `imageDataBase64?: string` | `image_data_base64`, a base64 image data URI including its prefix; ignored by text-only models (`start_image: 'none'`) |
| `endImageDataBase64?: string` | `end_image_data_base64`, a base64 image data URI including its prefix; ignored without `end_image` |
| `denoiseStrength?: number \| null` | `denoise_strength`, 0 through 1; ignored by text-only models |
| `vaceStrength?: number \| null` | `vace_strength`, control strength 0 or above; models with `control_frames` only |
| `showPreview?: boolean \| null` | `show_preview`; models with `preview` only. Sampling progress then carries preview frames; previews slow sampling down |
| `onProgress?: NightmareMobileProgressListener` | Receives phase updates while generation runs |
| `signal?: AbortSignal` | Reject the local request with `LaylaAbortError` |

There are no duration or aspect-ratio request options; use `frames`/`fps` and
`width`/`height`. LoRA, sampler, step count, CFG, and sigma controls are not
exposed by this API. An omitted or `null` option uses the saved value, and so
does an option that is invalid, outside the model's limits, or that the model
cannot use: the host ignores it rather than rejecting, as it does unknown
fields. A model's listed `settings`, mapped onto these options, always apply.
Still rejected with `LaylaError`: an unknown, hidden or uninstalled model, an
empty prompt, and malformed image data URIs. Older Layla builds pass options to
the engine unchecked and reject `null` values and `vaceStrength`/`showPreview`.

The result is `NightmareMobileGenerateVideoResult`: `model_id`,
`video_data_base64` (including `data:video/mp4;base64,`), `seed` (a decimal string),
`width`, `height`, `frame_count`, `fps`, `duration_ms`, `generation_time_ms`,
and on current hosts `settings` (`LaylaNightmareMobileSettings`), the settings
the run used with the seed resolved. Compare it with the request to see which
options were ignored. Keep the string seed intact to preserve 64-bit precision.

`NightmareMobileProgress` has a `stage` (`loading`, `preparing`, `sampling`,
`decoding`, `encoding`, or `saving`). Sampling includes `pass`, `total_passes`,
`step`, `total_steps`; encoding includes `frame`, `total_frames`. Steps restart
per expert pass, and other stages are indeterminate. There is no overall
fraction. With `showPreview`, a sampling event carries `preview`, the newest
preview frame as a data URI, whenever a new one is ready. Progress is TypeScript-only;
the terminal model and video responses are in the base protocol.

Generations serialize in one lane; model listing is independent. Aborting an
active request rejects locally and suppresses later progress, but does not stop
native generation because there is no video-cancel command. That lane stays
occupied until the host sends the terminal response/error. An aborted queued
request is removed before it is posted. Host errors reject with `LaylaError`.

Requires a host implementing `nightmaremobile_get_models` and
`nightmaremobile_generate_video`; keep the SDK and Layla host versions aligned.

## `layla.acestep.getModels(options?)`

Returns every Ace-Step model bundle known to the host. Built-in bundles appear
in catalog order even when their files are missing or incomplete, followed by
complete user-imported bundles sorted by model ID.

```ts
const models = await layla.acestep.getModels();

for (const model of models) {
  console.log(model.modelId, model.ready_for_use);
}

const readyModel = models.find(({ ready_for_use }) => ready_for_use);
if (!readyModel) throw new Error('No Ace-Step model is ready');
```

Each `AceStepModel` has a stable `modelId`, which is also the bundle's folder
name in host storage, and a `ready_for_use` boolean. Readiness is checked on disk
for each call. It does not select or load the model, trigger a download, or
guarantee that the device has enough memory to run it. The method accepts the
shared `{ signal }` request option.

## `layla.acestep.generateMusic(prompt, onProgress, lyrics?, duration?, options?)`

Generates music with the on-device Ace-Step model. This is the one-call pipeline: the host runs the LM pass and the synth pass back to back. The returned value is a ready-to-use audio source string (a base64 data URI), or `null` if the host does not return audio.

Progress updates are reported through the callback, which receives `progress` (a number between 0 and 1 across the whole request), a `status` string naming the current phase, and `current`/`total` giving the position inside that phase. `current`/`total` restart whenever `status` changes, and a `total` of `1` or less marks a phase with no meaningful fraction. Drive a single progress bar from `progress`; use `status` and `current`/`total` for the detail line.

```ts
const audioSrc = await layla.acestep.generateMusic(
  'A dreamy lo-fi hip-hop beat with warm vinyl crackle',
  (progress, status) => {
    setProgress({
      progress,
      status,
    });
  },
);

if (audioSrc) {
  audioElement.src = audioSrc;
}
```

Pass `lyrics` to steer the vocals of the generated track.

```ts
const audioSrc = await layla.acestep.generateMusic(
  'An upbeat indie-pop anthem',
  onProgress,
  'We are running through the city lights tonight',
);
```

Pass `duration` (in seconds) to control the length of the generated music. When omitted, the host uses its default length. `lyrics` and `duration` come before the options argument, so pass `undefined` for the ones you are not using:

```ts
const audioSrc = await layla.acestep.generateMusic(
  'A calm ambient soundscape',
  onProgress,
  undefined, // lyrics
  60, // duration in seconds
);
```

Pass `modelId` in the options object to select a model for this request. Use an
ID returned by `getModels()` whose `ready_for_use` value is `true`. Omit
`modelId` or pass `null` to use the user's selected Ace-Step model. Explicit IDs
are forwarded unchanged to the backend without SDK validation.

```ts
const models = await layla.acestep.getModels();
const model = models.find(({ ready_for_use }) => ready_for_use);
if (!model) throw new Error('No Ace-Step model is ready');

const audioSrc = await layla.acestep.generateMusic(
  'A calm ambient soundscape',
  onProgress,
  undefined,
  60,
  { modelId: model?.modelId },
);
```

Use an abort signal when the UI can cancel music generation:

```ts
const controller = new AbortController();

const musicPromise = layla.acestep.generateMusic(
  prompt,
  onProgress,
  undefined,
  undefined,
  { signal: controller.signal },
);

controller.abort();

try {
  await musicPromise;
} catch (error) {
  if (error instanceof LaylaAbortError) {
    return;
  }

  throw error;
}
```

## Raw Ace-Step passes

`generateMusic` hides the pipeline. The raw commands expose each stage on its
own, for mini-apps that need the intermediate artefacts: the enriched metadata
and lyrics before anything is rendered, an analysis of an existing track, or
latents to reuse.

Every raw pass takes an options object that extends `RequestOptions`, so
`signal`, `modelId`, and an `onProgress` listener go in the same place. Keep the
same explicit `modelId` across related passes. The host forwards IDs to the
backend without validating that, for example, an LM result from one bundle is
compatible with a synth request sent to another:

```ts
const readyModel = (await layla.acestep.getModels()).find(
  ({ ready_for_use }) => ready_for_use,
);
if (!readyModel) throw new Error('No Ace-Step model is ready');

const requests = await layla.acestep.lm(
  { caption: 'dreamy lo-fi hip-hop', lm_batch_size: 3 },
  {
    modelId: readyModel?.modelId,
    onProgress: ({ status, current, total }) =>
      setProgress({ status, current, total }),
    signal: controller.signal,
  },
);
```

All Ace-Step generation/pass commands share one bridge lane, so calls queue
behind each other rather than asking the host to run two heavy passes at once.
`getModels()` is a lightweight independent request.

### `AceStepRequest`

One request object carries the style prompt and every knob the model exposes.
Field names match the wire protocol, and unknown fields are passed through
untouched — which is what lets an enriched request come back from `lm()` or
`understand()` and go straight into `synth()`.

| Field | Meaning |
| --- | --- |
| `caption` | Style / genre / mood prompt. Required by `lm()` and `synth()`. |
| `lyrics` | Lyrics to sing. |
| `audio_codes` | Python-compatible code string (`"3101,11837,..."`); empty means text2music. |
| `bpm`, `keyscale`, `timesignature`, `vocal_language` | Musical metadata. |
| `duration` | Target track length in seconds. |
| `seed` | Fixed seed; `-1` or unset for a random one. |
| `lm_mode` | LM pass mode: `'generate'` (default), `'inspire'`, `'format'`. |
| `lm_batch_size` | Enriched variants the LM pass produces (1..9). |
| `lm_temperature`, `lm_cfg_scale`, `lm_top_p`, `lm_top_k`, `lm_negative_prompt`, `lm_seed` | LM sampling. |
| `use_cot_caption` | Chain-of-thought captioning on the LM pass. |
| `inference_steps` | DiT steps (turbo ~8, sft ~50). `0`/unset auto-detects. |
| `guidance_scale`, `shift` | DiT guidance. |
| `solver` | DiT solver: `'euler'`, `'sde'`, `'dpm3m'`, `'stork4'`. |
| `output_format` | `'mp3'`, `'wav16'`, `'wav24'`, `'wav32'`. A bare `'wav'` is rejected. |
| `mp3_bitrate`, `peak_clip` | Output container settings. |

Every field is optional. Unset fields fall back to the model's own defaults, so
set only what you want to override.

### `layla.acestep.lm(request, options?)`

Runs the LM pass on its own — the first half of `generateMusic`. Enriches one
request into metadata and lyrics (plus `audio_codes` in the default `'generate'`
mode) without rendering any audio. `request.caption` is required.

Resolves with one enriched request per batch variant (`lm_batch_size`, default
1). Each is a full `AceStepRequest` that can be handed straight to `synth()`, so
a mini-app can show several takes and let the user pick one to render.

```ts
const [take] = await layla.acestep.lm({
  caption: 'A dreamy lo-fi hip-hop beat with warm vinyl crackle',
  duration: 60,
});

console.log(take.lyrics, take.bpm, take.keyscale);
```

`options` accepts `modelId`, `onProgress`, `signal`, and `useGpu` (accepted for symmetry —
the LM pass always runs on the CPU).

### `layla.acestep.synth(request, options?)`

Runs the synth pass on its own — the second half of `generateMusic`. Runs
Text-Encoder, DiT and VAE and resolves with the rendered track inline:

```ts
const result = await layla.acestep.synth(take, {
  modelId: readyModel?.modelId,
  useGpu: true,
  onProgress: ({ status, current, total }) => setProgress({ status, current, total }),
});

audioElement.src = result.audio_data_base64;
console.log(result.seed, result.duration_seconds, result.sample_rate); // 48000
```

The result carries `audio_data_base64` (including its data URI prefix), the
resolved `seed` so the same run can be reproduced, `sample_rate` (always 48000),
`num_samples` per channel, `duration_seconds`, and the `request` as actually
rendered.

`request.caption` is required, and the returned container follows
`request.output_format`. Nothing is written to the app's storage — pass
`audio_data_base64` to `layla.utils.saveFile()` to keep it.

`options` accepts `modelId`, `onProgress`, `signal`, `useGpu` (OpenCL on Android, with CPU
fallback), `useFlashAttn`, and `vaeTileSize`.

### `layla.acestep.understand(source, options?)`

Analyzes an existing track by running the reverse pipeline (VAE encode -> FSQ
tokenize -> LM). Resolves with what the track "is" — caption, lyrics, metadata
and `audio_codes` — as a `request` that can be handed straight to `synth()` to
re-render, cover or continue it.

Give exactly one source: `audioBase64` (WAV or MP3, any sample rate, max 10
minutes; the data URI prefix is optional), or `latentsBase64` from an earlier
`vaeEncode()` or `understand()` call, which skips the VAE encode and is much
faster on an already-analyzed track.

```ts
const analysis = await layla.acestep.understand(
  { audioBase64: uploadedTrack },
  { returnLatents: true },
);

console.log(analysis.request.caption, analysis.duration_seconds);

// Re-render it in a different style, reusing the analysis.
const cover = await layla.acestep.synth({
  ...analysis.request,
  caption: 'the same song as an acoustic ballad',
});
```

`latents_base64` is `null` unless `returnLatents` was set and the source was
audio; `latent_frames` is `0` when no latents came back.

`options` accepts `modelId`, `onProgress`, `signal`, `returnLatents`, `useFlashAttn`,
`vaeTileSize`, `useGpu` (accepted for symmetry — every understand stage runs on
the CPU), and a `request` holding sampling params only (`lm_temperature`,
`lm_top_p`, `lm_top_k`, `lm_seed`). Understand samples colder than generation:
left unset, temperature and top_p become 0.3 / 1.0.

### `layla.acestep.vaeEncode(audioBase64, options?)` and `layla.acestep.vaeDecode(latentsBase64, options?)`

Runs the VAE on its own, in either direction. Latents are raw f32 `[T, 64]`
time-major bytes with no header, base64 encoded. That format is shared across
the whole raw surface: what `vaeEncode()` returns is accepted by `vaeDecode()`
and by `understand()`'s `latentsBase64`, so an expensive encode is done once and
reused.

```ts
const encoded = await layla.acestep.vaeEncode(uploadedTrack);
console.log(encoded.direction, encoded.latent_frames); // 'encode'

const decoded = await layla.acestep.vaeDecode(encoded.latents_base64, {
  request: { output_format: 'wav24' },
});
audioElement.src = decoded.audio_data_base64;
```

Both resolve with the same result shape. `direction` reports which way the pass
travelled; on `'encode'`, `latents_base64` and `latent_frames` are set and the
audio side is `null`; on `'decode'`, `audio_data_base64` and `num_samples` are
set and the latents side is `null`. `vaeDecode` accepts up to 15000 frames (10
minutes).

`options` accepts `modelId`, `onProgress`, `signal`, `vaeTileSize`, `useGpu` (accepted for
symmetry — the VAE is pinned to the CPU today), and a `request` read on decode
for `output_format`, `mp3_bitrate` and `peak_clip`.

### Progress on Ace-Step commands

Every Ace-Step generation/pass command streams the same progress event,
surfaced as an `AceStepProgress`:

```ts
interface AceStepProgress {
  progress: number | null; // 0..1 across the whole request; null on raw passes
  status: string;          // phase label, e.g. 'Loading models'
  current: number;         // position within the current phase
  total: number;           // units in the current phase (<= 1 when indeterminate)
}
```

`progress` is a fraction of the whole request — monotonic, and the right thing
to drive a single bar from. It is only available where the host can weigh the
phases against each other, which it can for `generateMusic` because that runs a
fixed LM -> synth pipeline. Each raw command is a single pass with no defined
share of a larger whole, so they report `progress: null`; derive a bar from
`current`/`total` there instead.

`current`/`total` restart whenever `status` changes. A `total` of `1` or less
marks a one-shot phase with no meaningful fraction, where `current === total`
means it finished.

```ts
function toPercent({ progress, current, total }: AceStepProgress): number | null {
  if (progress !== null) return Math.round(progress * 100);
  if (total > 1) return Math.round((current / total) * 100);
  return null; // indeterminate — show a spinner
}
```

Note that `generateMusic`'s callback stays positional
(`(progress, status, current, total)`), while the raw passes take an
`onProgress` listener that receives one `AceStepProgress` object.

## `layla.utils.scheduleNotification(notification, options?)`

Schedules a one-time notification for the calling mini-app. `notification`
contains `message`, a future `timestamp` expressed as a Unix timestamp in
milliseconds, and an optional `icon`. The icon must be a relative path to an
existing image inside the mini-app folder. Omit it or pass `null` to use the
mini-app's default icon; URLs, absolute paths, and paths that escape the
mini-app folder are rejected by the host.

```ts
const notification: ScheduleNotificationResult =
  await layla.utils.scheduleNotification({
    message: 'Your local generation is ready.',
    timestamp: Date.now() + 15 * 60 * 1000,
    icon: 'images/reminder.png',
  });

console.log(notification.id);
```

The result is a `LaylaScheduledNotification` containing the opaque
host-assigned `id`, resolved icon, message, and timestamp. Successful scheduling
only acknowledges that the notification is pending; it does not mean the
notification has already been delivered.

Pass an abort signal as the second argument:

```ts
await layla.utils.scheduleNotification(
  { message: 'Check the app later.', timestamp: futureTimestamp },
  { signal: controller.signal },
);
```

## `layla.utils.getScheduledNotifications(options?)`

Returns every pending notification scheduled by the calling mini-app. Delivered
and cancelled notifications are excluded. The host does not paginate or filter
this response, so filter the returned `LaylaScheduledNotification[]` locally.

```ts
const pending: GetScheduledNotificationsResult =
  await layla.utils.getScheduledNotifications();
```

Pass an abort signal as the first argument:

```ts
await layla.utils.getScheduledNotifications({
  signal: controller.signal,
});
```

## `layla.utils.cancelScheduledNotification(id, options?)`

Cancels a pending notification by its opaque host-assigned ID. It resolves with
`{ id }` after successful cancellation. It rejects if the ID does not identify
a pending notification belonging to the calling mini-app. Cancelling does not
dismiss a notification that has already been delivered.

```ts
await layla.utils.cancelScheduledNotification(notification.id);
```

Pass an abort signal as the second argument:

```ts
await layla.utils.cancelScheduledNotification(notification.id, {
  signal: controller.signal,
});
```

## `layla.utils.saveFile(filename, content, share?, options?)`

Saves a file. `content` is either base64 text (without a data URI prefix) or
the raw bytes as a `Blob`, `ArrayBuffer` or typed array. Set `share` to `true`
to ask the native host to open its share sheet after saving. It defaults to
`false`.

Pass bytes rather than base64 for anything large, such as a generated zip:

```ts
const zipBlob = await zip.generateAsync({ type: 'blob' }); // not type: 'base64'
await layla.utils.saveFile('exports/scene.zip', zipBlob, true);
```

Files over `SAVE_FILE_PART_BYTES` (3 MiB) are sent to the host in parts, and
bytes are encoded one part at a time. One WebView message holding a whole
large file exists in several copies at once, and on iOS that can push the page
past its memory limit: iOS then ends the page and the mini-app goes blank.
Layla builds without split-save support get the file in one message, as
before.

`filename` may be a plain name or a relative path that includes folders (for
example `logs/2026-08-29.txt`). The host resolves it inside the mini-app's
private directory, creating any missing parent folders before writing. Paths are
confined to that directory: leading slashes are ignored and `..` segments that
would escape the app folder are rejected, so pass a relative path rather than an
absolute one.

```ts
const contentBase64 = btoa('Hello from Layla.');
const result = await layla.utils.saveFile(
  'logs/hello.txt',
  contentBase64,
  true,
);

if (!result.success) {
  throw new Error(result.message ?? 'Unable to save file');
}
```

The browser mock stores files in browser `localStorage` when `share` is false,
or in memory until the page reloads when a file is too large for it. Browsers
cannot reproduce the native share sheet, so `share: true` downloads the file
instead without storing it.

The fourth argument takes `SaveFileOptions`: `signal` to abort the request, and
`append`.

```ts
await layla.utils.saveFile('hello.txt', contentBase64, false, {
  signal: controller.signal,
});
```

### Appending to a file

With `{ append: true }`, `content` is added to the end of the file instead of
replacing it; a file that does not exist yet is created. `result.size` is the
file's size after the write. This writes a file a piece at a time, so a
download can be saved as it arrives without the page ever holding all of it:

```ts
const reader = (await fetch(url)).body!.getReader();
let saved = 0;
for (;;) {
  const { done, value } = await reader.read();
  if (done) break;
  // The first piece replaces any old file; the rest are appended.
  const result = await layla.utils.saveFile('models/model.onnx', value, false, {
    append: saved > 0,
  });
  if (!result.success) throw new Error(result.message ?? 'Unable to save file');
  saved += value.byteLength;
  if (result.size !== saved) throw new Error('The file was changed by another write.');
}
```

Network chunks are small, so collect a few MB before each call: every call is
one round trip to the host. Wait for each call to resolve before the next one
to the same file; appends are applied in the order the host receives them.
`share: true` together with `append` shares the whole file after the write.

A Layla build that predates appending ignores `append` and replaces the file
with `content`. The SDK detects that (the response has no `size`) and resolves
with `success: false`.

## `layla.utils.readFile(filename, options?)`

Reads a file from the mini-app's private directory. The returned
`content_base64` includes a data URI prefix when the host finds the file, or
`null` when the file cannot be read.

`filename` may be a plain name or a relative path that includes folders (for
example `logs/hello.txt`), matching the path passed to
`layla.utils.saveFile(...)`. Paths are resolved inside the mini-app's private
directory: leading slashes are ignored and `..` segments that would escape the
app folder are rejected.

```ts
const result = await layla.utils.readFile('logs/hello.txt');

if (result.content_base64) {
  downloadLink.href = result.content_base64;
} else {
  throw new Error(result.message ?? 'Unable to read file');
}
```

Pass an abort signal as the second argument:

```ts
await layla.utils.readFile('hello.txt', {
  signal: controller.signal,
});
```

## `layla.utils.listDir(path, options?)`

Lists the contents of a directory inside the mini-app's private directory.
Resolves with an array of entries, each `{ path, is_dir }`, where `path` is the
entry's path relative to the private directory and `is_dir` is `true` for
subdirectories. Recurse into any entry whose `is_dir` is `true` to walk the
tree.

`path` is relative to the private directory; pass `''` (or `'.'`) for the root.
Paths are confined to that directory: leading slashes are ignored and `..`
segments that would escape the app folder are rejected. The host emits
`on_error` if the directory cannot be read.

```ts
const entries: ListDirResult = await layla.utils.listDir('logs');

for (const entry of entries) {
  if (entry.is_dir) {
    const children = await layla.utils.listDir(entry.path);
    // ...recurse
  } else {
    const file = await layla.utils.readFile(entry.path);
    // ...
  }
}
```

Pass an abort signal as the second argument:

```ts
await layla.utils.listDir('logs', { signal: controller.signal });
```

## `layla.utils.deleteFileOrDir(path, options?)`

Deletes a file or directory inside the mini-app's private directory. Deleting a
directory removes its contents as well. Resolves once the host confirms the
deletion (the result is `null`), or rejects on error/abort.

`path` is relative to the private directory. Paths are confined to that
directory: leading slashes are ignored and `..` segments that would escape the
app folder are rejected. The host emits `on_error` if the deletion fails.

```ts
await layla.utils.deleteFileOrDir('logs/2026-08-29.txt');

// Remove a whole folder and everything under it:
await layla.utils.deleteFileOrDir('logs');
```

Pass an abort signal as the second argument:

```ts
await layla.utils.deleteFileOrDir('logs/hello.txt', {
  signal: controller.signal,
});
```

## `layla.utils.unloadModel(options?)`

Unloads every model the host has loaded, to free memory: the chat model, and
image, video and music generation models. Resolves with `undefined` once every
model is unloaded, and at once when none was loaded (unloading is then a
no-op). Rejects when a model could not be unloaded, on abort, or on a Layla
build that predates the `unload_model` command.

Unloading the chat model ends a chat reply in flight. An image generation in
flight finishes first, and its model is unloaded after it. Nothing needs to be
reloaded by hand: the next chat, image, video or music request loads its model
again.

```ts
await layla.utils.unloadModel();

await layla.utils.unloadModel({ signal: controller.signal });
```

Wire contract: the SDK sends `{ cmd: 'unload_model', data: null }` and the host
answers with `{ event: 'on_unload_model_response', data: null }`, or `on_error`.

## Abort Signals

Chat, out-of-band messages, character requests, classifier requests, image generation, and music generation can be cancelled from the mini-app.

```ts
const controller = new AbortController();

try {
  const completion = await layla.chat.completions.create({
    messages,
    signal: controller.signal,
  });
} catch (error) {
  if (error instanceof LaylaAbortError) {
    return;
  }

  throw error;
}
```

For streaming chat, either pass a signal or call `stream.abort()`.

```ts
const controller = new AbortController();

const stream = layla.chat.completions.stream({
  messages,
  signal: controller.signal,
});

controller.abort();
```

## Errors

SDK-specific errors extend `LaylaError`.

```ts
import {
  LaylaAbortError,
  LaylaBridgeUnavailableError,
  LaylaError,
} from '@layla-network/sdk';

try {
  const completion = await layla.chat.completions.create({ messages });
} catch (error) {
  if (error instanceof LaylaAbortError) {
    return;
  }

  if (error instanceof LaylaBridgeUnavailableError) {
    showError('Open this mini-app inside Layla.');
    return;
  }

  if (error instanceof LaylaError) {
    showError(error.message);
    return;
  }

  throw error;
}
```

Exported error classes:

- `LaylaError`
- `LaylaAbortError`
- `LaylaBridgeUnavailableError`

## `installLaylaMock(options?)`

Installs a mock Layla host for local development outside the Layla WebView. Install it before the first SDK call.

```ts
import { installLaylaMock } from '@layla-network/sdk';

if (import.meta.env.DEV) {
  installLaylaMock({
    debug: true,
  });
}
```

Customize mock chat responses:

```ts
installLaylaMock({
  respond: (messages) => {
    const last = messages.at(-1)?.content ?? '';
    const image = messages.at(-1)?.image_base64;
    console.log(image); // Normalized data URL received by the mock host.
    return `Mock response to: ${last}`;
  },
});
```

The mock receives the same normalized `LaylaChatMessage[]` wire payload as the
native host. Its default reply also notes when the last user message contains
an image, which makes image-input UI easy to exercise locally.

`respond` takes a second argument carrying the raw OpenAI request body, so a
mock can answer the tools a request declared. It is `null` when the SDK took the
older `send_message` path, which carries no request body — set
`executionContext.app_version` to `'v7.5.0'` or newer to exercise the richer
one. `mockToolCall(name, args?, id?)` renders a call the way the host does, so
the SDK reads it back into `message.tool_calls`:

```ts
import { installLaylaMock, mockToolCall } from '@layla-network/sdk';

installLaylaMock({
  executionContext: { app_version: 'v7.5.0', character: null, session_id: null },
  respond: (messages, request) => {
    const tool = request?.tools[0];
    if (!tool) return 'No tools were offered.';

    // Answer from the result once it comes back, otherwise ask for the tool.
    const result = messages.filter((m) => m.role === 'tool').at(-1);
    if (result) return `The tool says: ${result.content}`;

    return `Looking that up. ${mockToolCall(tool.name, { city: 'Berlin' })}`;
  },
});
```

`request.tools` lists the function tools the body declared (hosted tools are
left out, as the real host leaves them out); `request.body` is the whole body
if you need anything else from it.

Customize the inference engines exposed by the mock:

```ts
installLaylaMock({
  inferenceEngines: ['local-fast', 'local-quality'],
});

const engines = await layla.chat.getInferenceEngines();
await layla.chat.setInferenceEngine(engines[0] ?? null);
```

The mock accepts names in `inferenceEngines` and `null`. An unknown name returns
`success: false`, resets the mock to its default engine, and reports
`engineName: null`.

Customize and exercise the contextual surface:

```ts
const character = makeMockCharacter('Aria');
const mock = installLaylaMock({
  characters: [character],
  executionContext: {
    app_version: '1.8.0',
    character,
    session_id: 'mock-aria-session-1',
  },
});

const context = await layla.contextual.getExecutionContext();

layla.contextual.on('chatContextNewMessage', ({ message }) => {
  console.log(message.content);
});
layla.contextual.on('chatContextSentimentUpdate', ({ sentiment }) => {
  console.log(sentiment);
});
layla.contextual.on('chatContextStartedSpeaking', () => {
  console.log('The contextual character started speaking.');
});
layla.contextual.on('chatContextFinishedSpeaking', () => {
  console.log('The contextual character finished speaking.');
});
layla.contextual.on('chatContextStartedThinking', () => {
  console.log('The contextual character started thinking.');
});

mock.emitChatContextNewMessage({
  message: { role: 'user', content: 'Hello from the surrounding chat.' },
  character_id: character.id,
  session_id: context.session_id ?? 'mock-aria-session-1',
  timestamp: Date.now(),
});
mock.emitChatContextSentimentUpdate({ sentiment: 'joy' });
mock.emitChatContextStartedSpeaking();
mock.emitChatContextFinishedSpeaking();
mock.emitChatContextStartedThinking();
```

When `executionContext` is omitted, the mock returns `{ app_version: 'mock',
character: null, session_id: null }`, representing a standalone top-level
mini-app. The mock handle's `emitChatContext...` methods let local tests drive
the same pushed events that the Layla host emits.

Exercise the speech-to-text surface:

```ts
const mock = installLaylaMock();

layla.stt.on('speechRecognized', ({ transcript }) => {
  console.log('Heard:', transcript);
});

// Resolves when the mock confirms listening started, then it auto-emits one
// canned `speechRecognized` event shortly after.
await layla.stt.startListening();

// Drive additional recognised-speech events manually:
mock.emitSTTSpeechRecognized({ transcript: 'A second recognised phrase.' });

// Release the microphone; the mock confirms with `on_stt_listening_stopped`.
await layla.stt.stopListening();
```

By default the mock emits a sample transcript shortly after `startListening()`
succeeds. Pass `sttTranscript` to change that phrase, or set it to `null` to
disable the automatic event and drive recognised speech only through
`mock.emitSTTSpeechRecognized(...)`.

Exercise the database surface:

```ts
const rows: Record<string, unknown>[] = [];

installLaylaMock({
  executeSql: (query, params) => {
    if (query.startsWith('INSERT')) {
      rows.push({ id: rows.length + 1, body: params[0] });
      return { rows: [], rowsAffected: 1, insertId: rows.length };
    }
    return { rows: [...rows], rowsAffected: 0, insertId: 0 };
  },
});

await layla.db.executeSql('INSERT INTO notes (body) VALUES (?)', ['hello']);
const read = await layla.db.executeSql('SELECT * FROM notes');
console.log(read.rows);
```

The browser mock has no real sqlite. When the `executeSql` handler is omitted,
every query resolves to an empty result
(`{ rows: [], rowsAffected: 0, insertId: 0 }`). Provide the handler to return
your own results, or to back the mock with an in-browser SQL engine such as
sql.js for realistic local testing.

Exercise the Layla Cloud surface:

```ts
installLaylaMock({
  cloudLogin: () => 'mock-access-token',
});

const accessToken = await layla.cloud.login();
```

There is no Layla Cloud account outside the app. When the `cloudLogin` handler
is omitted, the mock replies with a canned placeholder token
(`'mock-layla-cloud-access-token'`) so the signed-in path runs locally. Return
`null` from the handler to exercise the declined-login path, or return a token
after a delay of your own to exercise the waiting state.

Run agents against the mock:

```ts
installLaylaMock({
  runAgent: async (request, reportProgress) => {
    reportProgress({
      run_id: 'run-1', agent_id: request.agent_id ?? 'inline', agent_name: 'Summariser',
      type: 'tool_started', tool_index: 0, tool_id: 'llm', tool_name: 'LLM',
      status: 'Summarising', error: null,
    });
    return {
      run_id: 'run-1', agent_id: request.agent_id ?? 'inline', agent_name: 'Summariser',
      output: 'A short summary.', error: null, img_path: null,
    };
  },
});
```

The handler receives the native `run_agent` data (`agent_id` or `agent`, plus
`input` and `params`) and a `reportProgress` function, and may be async. Throw
from it to simulate a run the host could not start; the mock emits `on_error`
with the thrown message. When omitted, the mock runs a one-tool agent that
reports `agent_started`, `tool_started` and `tool_finished` and returns `input`
as its `output`.

Answer out-of-band messages:

```ts
installLaylaMock({
  outOfBandMessage: ({ message, image_base64, json_schema }) =>
    json_schema ? JSON.stringify({ send: true }) : 'yes',
});

const reply = await layla.contextual.sendOutOfBandMessage('Send a picture?');
```

The handler receives the wire payload and returns the reply text; it may be
async. Return an empty string to exercise the empty-reply error. When the
handler is omitted, the mock answers with the simplest value the request's
`json_schema` accepts (every required property filled with a type default, or
the first `enum` entry), serialized as JSON, or with a canned sentence echoing
the message when no schema was sent. The mock does not keep chat history, so
replies do not reflect earlier `chat.completions` requests.

Answer decision-model requests:

```ts
installLaylaMock({
  decisionModelStatus: { provider: 'thx01' },
  makeDecision: ({ questions }) => ({
    model: 'thx01',
    answers: Object.fromEntries(
      Object.keys(questions).map((name) => [name, { type: 'noul', noul: 0.9 }]),
    ),
    usage: { input_tokens: 0, output_tokens: 0 },
  }),
});
```

`decisionModelStatus` overrides fields of what `getStatus()` reports; with
`available: false`, `make()` rejects as the host does when no decision model
is installed. The `makeDecision` handler receives the System One request and
returns its response; it may be async. When it is omitted, the mock answers
every question undecided: `noul` 0.5, and even probabilities over each choice
or level, with the first choice and the middle score.

Customize video generation and drive progress through the same SDK path used by
the native host:

```ts
installLaylaMock({
  neodragonGenerateVideo: async (request, reportProgress) => {
    reportProgress({
      stage: 'sampling',
      current: 10,
      total: 20,
      fraction: 0.5,
    });

    return {
      video_data_base64: 'data:video/mp4;base64,AAAA...',
      seed: request.seed ?? 1234,
      width: request.upscale === false ? 512 : 1024,
      height: request.upscale === false ? 320 : 640,
      frame_count: 49,
      fps: request.fps ?? 24,
      duration_ms: 2042,
      generation_time_ms: 800,
    };
  },
});
```

The handler receives the native `neodragon_generate_video` data shape,
including `image_data_base64` and `cinematic_prompt`, plus a `reportProgress`
function. When omitted, the mock reports `loading`, `text`, `sampling`, and
`decoding` stages and returns a small placeholder MP4 data URI with metadata.

Nightmare Mobile uses `nightmareMobileModels` for its catalog and
`nightmareMobileGenerateVideo(request, reportProgress)` for custom output:

```ts
installLaylaMock({
  latencyMs: 0,
  nightmareMobileGenerateVideo: async (request, reportProgress) => {
    reportProgress({ stage: 'sampling', pass: 1, total_passes: 1, step: 2, total_steps: 4 });
    return {
      model_id: request.model_id,
      video_data_base64: 'data:video/mp4;base64,AAAA...',
      seed: '1234', width: request.width ?? 640, height: request.height ?? 352,
      frame_count: request.frames ?? 49, fps: request.fps ?? 24,
      duration_ms: 2042, generation_time_ms: 1000,
    };
  },
});
```

The custom handler receives native snake_case fields, including `model_id`,
`image_data_base64`, and `denoise_strength`. It may be async; thrown errors
become correlated `on_error` events. The default mock lists both downloaded and
unavailable sample models, emits canned phase progress, and returns a placeholder
MP4. It has no real saved `sdcpp.json`, engine, or generation history, so use a
custom handler to simulate inherited UI settings or native failures. Advisory
capabilities do not restrict custom options in the mock.

Configure the model listing returned by the mock, including unavailable
built-in bundles:

```ts
installLaylaMock({
  aceStepModels: [
    { modelId: 'ace-step-v1.5-turbo', ready_for_use: true },
    { modelId: 'ace-step-v1.5-sft', ready_for_use: false },
  ],
});
```

Customize Ace-Step music generation, including the selected model and the
progress it streams:

```ts
installLaylaMock({
  aceStepGenerate: async ({ model_id, prompt, lyrics, duration }, reportProgress) => {
    console.log('Generating with', model_id);
    for (let step = 1; step <= 4; step++) {
      reportProgress({
        progress: step / 4,
        status: `Composing (${step}/4)`,
        current: step,
        total: 4,
      });
      await new Promise((r) => setTimeout(r, 100));
    }
    return { audio_data_base64: 'data:audio/wav;base64,UklGRi...' };
  },
});

const audio = await layla.acestep.generateMusic(
  'lofi beats to test to',
  (progress, status) => console.log(progress, status),
  undefined,
  undefined,
  { modelId: 'ace-step-v1.5-turbo' },
);
```

The handler receives the `{ model_id, prompt, lyrics, duration }` request and a
`reportProgress` function that emits `on_ace_step_generate_progress` events
(each with `progress` 0..1, a `status` string, and `current`/`total` within that
phase) to the app's `onProgress` callback. Return the final result
(`audio_data_base64`, which should include a data URI prefix, plus an optional
`message`); it may be async. When the handler is omitted, the mock streams five
canned progress ticks and returns a tiny placeholder WAV data URI.

The raw Ace-Step passes have their own handlers: `aceStepLm`, `aceStepSynth`,
`aceStepUnderstand`, and `aceStepVae` (both `vaeEncode` and `vaeDecode` arrive
there — set `direction` in the result to say which way the pass travelled). Each
receives the command's `data` and the same `reportProgress` function, and each
may be async:

```ts
installLaylaMock({
  aceStepLm: async ({ model_id, request }, reportProgress) => {
    console.log('LM model', model_id);
    reportProgress({ progress: null, status: 'Enriching prompt', current: 1, total: 1 });
    return {
      requests: [
        { ...request, lyrics: '[verse]\nmock lyrics', bpm: 96, audio_codes: '3101,11837' },
      ],
    };
  },
  aceStepSynth: async ({ model_id, request }) => ({
    audio_data_base64: 'data:audio/wav;base64,UklGRi...',
    seed: 1234,
    sample_rate: 48000,
    num_samples: 48000 * (request.duration ?? 30),
    duration_seconds: request.duration ?? 30,
    request: { ...request, seed: 1234 },
  }),
});
```

A raw pass reports `progress: null`, so mock handlers should too if they want to
match the real host. When these handlers are omitted, the mock streams three
canned ticks per pass and returns canned results: `aceStepLm` echoes the request
back with placeholder lyrics and audio codes once per `lm_batch_size`,
`aceStepSynth` returns a tiny placeholder WAV, `aceStepUnderstand` returns a
canned analysis (with placeholder latents when `return_latents` was set), and
`aceStepVae` picks the direction from whichever input was supplied.

Customize mock session history with static transcript data:

```ts
installLaylaMock({
  chatHistory: [
    {
      role: 'assistant',
      name: 'Aria',
      character_id: 'mock-aria',
      session_id: 'mock-aria-session-1',
      content: 'I saved the last idea we talked about.',
      timestamp: Date.now(),
    },
  ],
});

const { sessions } = await layla.chat.getChatSessions('mock-aria');
const history = sessions[0]
  ? await layla.chat.getChatHistory(sessions[0].session_id)
  : [];
```

When `chatHistory` is omitted, the mock supplies multiple sessions per default character so local apps can exercise the same session-first flow.

Customize mock scheduled messages with static schedule data:

```ts
installLaylaMock({
  scheduledChatMessages: [
    {
      id: 1,
      character_id: 'mock-aria',
      session_id: 'mock-aria-session-1',
      timestamp: Date.now() + 60 * 60 * 1000,
      message: 'Follow up on the saved idea.',
    },
  ],
});

const scheduled = await layla.chat.getScheduledChatMessages();
const saved = await layla.chat.scheduleChatMessage({
  id: 0,
  character_id: 'mock-aria',
  session_id: null,
  timestamp: Date.now() + 2 * 60 * 60 * 1000,
  message: 'Start a fresh check-in later.',
});
await layla.chat.cancelScheduledChatMessage(saved.id);
```

Scheduled messages created through the mock are available to later
`layla.chat.getScheduledChatMessages()` calls in the same mock session.

Customize pending mini-app notifications with static schedule data:

```ts
installLaylaMock({
  scheduledNotifications: [
    {
      id: 'mock-reminder-1',
      icon: null,
      message: 'A pending browser-mock reminder.',
      timestamp: Date.now() + 60 * 60 * 1000,
    },
  ],
});

const pending = await layla.utils.getScheduledNotifications();
const created = await layla.utils.scheduleNotification({
  message: 'Another reminder.',
  timestamp: Date.now() + 2 * 60 * 60 * 1000,
});
await layla.utils.cancelScheduledNotification(created.id);
```

Notifications scheduled through the mock remain available to later
`getScheduledNotifications()` calls in the same mock session. Cancelling an
unknown ID rejects through the same `on_error` path as the native host.

Customize mock memories with static memory data:

```ts
installLaylaMock({
  memories: [
    {
      id: 1,
      character_id: 'mock-aria',
      session_id: 'mock-aria-session-1',
      rawText: 'Aria remembers that Alex likes quiet mornings.',
      timestamp: Date.now(),
      summary: 'Alex likes quiet mornings.',
      knowledgeGraphJSON: null,
    },
  ],
});

const memories = await layla.memories.list('mock-aria');
const topMemories = await layla.memories.getTopMemories('mock-aria', 3);
```

When `memories` is omitted, the mock supplies a small memory set per default
character. The top-memories mock response filters those same memories by
character and returns the newest entries up to the requested limit.
`layla.memories.delete(ids)` removes matching entries from that same set, so
later `list()` and `getTopMemories()` calls no longer return them.

Customize mock personas:

```ts
installLaylaMock({
  persona: {
    name: 'Alex',
    description: 'A thoughtful local-development user persona.',
  },
  personas: {
    'mock-aria': {
      name: 'Aria',
      description: 'A focused character-specific mock persona.',
    },
  },
});

const defaultPersona = await layla.personas.get();
const ariaPersona = await layla.personas.get('mock-aria');
```

When `persona` is omitted, the mock supplies a default persona. When
`personas` is omitted, the mock derives character-specific personas from the
mock character cards.

Customize mock TTS voices:

```ts
installLaylaMock({
  ttsVoices: [
    {
      id: 'local-narrator',
      type: 'mock',
      tags: ['narrator', 'demo'],
      name: 'Local Narrator',
    },
  ],
});

const voices = await layla.tts.getVoices();
await layla.tts.generateVoice(voices[0].id, 'Preview this voice.');
await layla.tts.generateVoice(null, 'Preview the global default voice.');
const audio = await layla.tts.generateVoiceToFile(
  null,
  'Generate a mock audio data URI.',
);
const savedAudio = await layla.tts.generateVoiceToFile(
  null,
  'Save a mock audio file.',
  true,
);
await layla.tts.stopSpeaking();
```

The browser mock does not synthesize audio; `generateVoice(...)` waits for the
mock latency and then emits `on_finished_speaking`, whether passed a configured
voice ID or `null` for the global default. `stopSpeaking()` immediately emits
the same completion event and cancels any pending mock TTS completion.
`generateVoiceToFile(...)` returns a small mock WAV data URI, or saves
`mock-voice.wav` to mock private-file storage when `save` is true.

The background-audio mock emits status updates as start, pause, resume, and
skip commands change its simulated state. The mock handle can also drive any
background-audio event directly:

```ts
const mock = installLaylaMock();

layla.backgroundAudio.on('status', console.log);
await layla.backgroundAudio.start([
  { file: 'intro.mp3', title: 'Intro' },
  { file: 'chapter-1.mp3', title: 'Chapter 1' },
]);
await layla.backgroundAudio.skip();

mock.emitBackgroundAudioTrackChanged({
  previousIndex: 0,
  currentIndex: 1,
});
mock.emitBackgroundAudioStatus({
  playing: true,
  currentIndex: 1,
  currentTime: 12,
  duration: 90,
  isLoaded: true,
});
mock.emitBackgroundAudioFinished();
```

Fully replace the built-in background-audio simulation with the `backgroundAudio`
factory to drive real playback (for example an `HTMLAudioElement`) from the mock
host. The factory is called once with an emitter and returns a controller that
receives each fire-and-forget command; you own the queue, the playhead, and when
each event fires:

```ts
installLaylaMock({
  backgroundAudio: (emitter) => {
    const el = new Audio();
    let queue: string[] = [];
    let index = 0;

    const play = () => {
      el.src = queue[index];
      void el.play();
    };

    el.addEventListener('timeupdate', () =>
      emitter.emitStatus({
        playing: !el.paused,
        currentIndex: index,
        currentTime: el.currentTime,
        duration: Number.isFinite(el.duration) ? el.duration : 0,
        isLoaded: el.readyState >= 1,
      }),
    );
    el.addEventListener('ended', () => {
      const previousIndex = index;
      if (++index < queue.length) {
        emitter.emitTrackChanged({ currentIndex: index, previousIndex });
        play();
      } else {
        emitter.emitFinished();
      }
    });

    return {
      start: ({ queueAudioFiles }) => {
        queue = queueAudioFiles;
        index = 0;
        if (queue.length) play();
        else el.pause();
      },
      startV2: (tracks) => {
        queue = tracks.map(track => track.file);
        index = 0;
        if (queue.length) play();
        else el.pause();
      },
      stop: () => {
        el.pause();
        el.removeAttribute('src');
      },
      pause: () => el.pause(),
      resume: () => void el.play(),
      skip: ({ index: to }) => {
        const previousIndex = index;
        index = to ?? index + 1;
        if (index >= queue.length) return;
        emitter.emitTrackChanged({ currentIndex: index, previousIndex });
        play();
      },
    };
  },
});

await layla.backgroundAudio.start([
  { file: 'intro.mp3', title: 'Intro' },
  { file: 'chapter-1.mp3', title: 'Chapter 1' },
]);
```

The controller methods return `void`. Legacy commands call `start` with
`{ queueAudioFiles, metadata? }`; V2 commands call the optional `startV2(tracks)`
with all per-track metadata. Existing controllers can omit `startV2`: the mock
then calls `start` with the file paths and the first track's metadata (later
tracks' metadata is unavailable through this fallback). The public SDK method
remains `layla.backgroundAudio.start(...)`; `startV2` is only a mock controller
hook. `stop`, `pause`, `resume`, and `skip` retain their existing mapping. Emit
`status`, `trackChanged`, and `finished` through the emitter to reach the app's
`backgroundAudio.on(...)` listeners. When the mock is uninstalled it calls the
controller's `stop()` once so it can release its audio resources. When
`backgroundAudio` is omitted, the mock simulates a ticking playhead that
auto-advances the queue and emits `finished` when it runs out.

Fully override the private-file surface with the `saveFile`, `readFile`,
`listDir`, and `deleteFileOrDir` handlers. Back all four with a single store to
get a coherent mock filesystem:

```ts
const store = new Map<string, string>();

installLaylaMock({
  saveFile: ({ filename, contentBase64, share }) => {
    store.set(filename, contentBase64);
    return { filename, success: true };
  },
  readFile: ({ filename }) => {
    const contentBase64 = store.get(filename);
    return contentBase64 === undefined
      ? { filename, content_base64: null, message: 'Not found.' }
      : { filename, content_base64: `data:application/octet-stream;base64,${contentBase64}` };
  },
  listDir: ({ path }) =>
    [...store.keys()]
      .filter((key) => key.startsWith(path))
      .map((key) => ({ path: key, is_dir: false })),
  deleteFileOrDir: ({ path }) => {
    for (const key of store.keys()) {
      if (key === path || key.startsWith(`${path}/`)) store.delete(key);
    }
  },
});

await layla.utils.saveFile('hello.txt', 'SGVsbG8gZnJvbSBMYXlsYS4=');
const result = await layla.utils.readFile('hello.txt');
const entries = await layla.utils.listDir('');
await layla.utils.deleteFileOrDir('hello.txt');
```

All four handlers may be async, so you can back them with any store you like (an
in-memory map, IndexedDB, a remote fixture server, etc.), and control
success/error results per call. `readFile` should return `content_base64` with a
data URI prefix (or `null`, with an optional `message`, to simulate a missing or
unreadable file), mirroring the real host. `deleteFileOrDir` performs the
deletion and returns nothing; throw from it to simulate a failure (the mock
emits `on_error` with the thrown message).

When these handlers are omitted, the mock falls back to browser `localStorage`:
files saved through `layla.utils.saveFile(...)` with `share: false` are stored
there, so later `layla.utils.readFile(...)` calls can read them on the same
origin, while files downloaded with `share: true` are not stored.
`layla.utils.listDir(...)` and `layla.utils.deleteFileOrDir(...)` then operate
over this same `localStorage`-backed store, deriving a virtual directory tree
from the stored file paths. Each handler is independent — override only the ones
you need and the rest keep the `localStorage` default.

The mock answers `layla.utils.unloadModel()` at once, as a host with no model
loaded does. Pass an `unloadModel` handler to observe the call or to simulate a
failure (throw from it; the mock emits `on_error` with the thrown message):

```ts
let unloads = 0;
installLaylaMock({ unloadModel: () => { unloads++; } });
```

The returned handle can uninstall the mock.

```ts
const mock = installLaylaMock();

mock.uninstall();
```

## `makeMockCharacter(name, overrides?)`

Creates a valid mock character card for use with `installLaylaMock`.

```ts
import { installLaylaMock, makeMockCharacter } from '@layla-network/sdk';

installLaylaMock({
  characters: [
    makeMockCharacter('Aria'),
    makeMockCharacter('Kai', {
      tags: ['demo'],
      personality: 'playful, direct',
    }),
  ],
});
```

## Public Types

Full, authoritative declarations for every exported type ship with this skill as
`references/types.d.ts` — the generated `dist/index.d.ts` for the packaged SDK
version. Read that file whenever you need a field name or an exact shape that is
not spelled out below, rather than inferring one from an example.

The shapes below are the ones most mini-apps touch. They are reproduced from the
same declarations; if the two ever disagree, `references/types.d.ts` wins.

### Chat and history

```ts
type LaylaChatRole = 'system' | 'user' | 'assistant' | 'tool';

/** An OpenAI-style chat message. */
interface LaylaChatMessage {
  role: LaylaChatRole;
  content: string | null;
  name?: string;
  image_base64?: string;
}

interface LaylaChatHistoryEntry extends LaylaChatMessage {
  id: number;
  character_id: string;
  session_id: string;
  timestamp: number;
}

interface LaylaScheduledChatMessage {
  id: number;
  character_id: string;
  session_id: string | null;
  timestamp: number;
  message: string;
}
```

`layla.chat.getChatSessions(...)` resolves to:

```ts
{
  character_id: string;
  sessions: {
    session_id: string;
    last_message_timestamp: number;
    last_message_content: string;
  }[];
}
```

### Characters

`layla.characters.list(...)` resolves to `LaylaCharacter[]`. Note the two `data`
hops: `character.data` is the card, `character.data.data` is its fields.

```ts
interface LaylaCharacter {
  id: string;
  data: TavernCardV2;
}

/** A Character Card V2 (`chara_card_v2`) as returned by the host. */
interface TavernCardV2 {
  spec: 'chara_card_v2';
  spec_version: '2.0';
  data: {
    name: string;
    description: string;
    personality: string;
    scenario: string;
    first_mes: string;
    mes_example: string;
    creator_notes: string;
    system_prompt: string;
    post_history_instructions: string;
    alternate_greetings: string[];
    character_book?: TavernCharacterBook;
    tags: string[];
    creator: string;
    character_version: string;
    extensions: Record<string, unknown>;
  };
}

interface TavernCharacterBook {
  name?: string;
  description?: string;
  scan_depth?: number;
  token_budget?: number;
  recursive_scanning?: boolean;
  extensions: Record<string, unknown>;
  entries: {
    keys: string[];
    content: string;
    extensions: Record<string, unknown>;
    enabled: boolean;
    insertion_order: number;
    case_sensitive?: boolean;
    name?: string;
    priority?: number;
    id?: number;
    comment?: string;
    selective?: boolean;
    secondary_keys?: string[];
    constant?: boolean;
    position?: 'before_char' | 'after_char';
  }[];
}
```

### Memories, personas, execution context

```ts
interface LaylaMemory {
  id: number;
  character_id: string;
  session_id: string;
  rawText: string;
  timestamp: number;
  summary: string | null;
  knowledgeGraphJSON: string | null;
}

interface LaylaPersona {
  name: string;
  description: string;
}

interface LaylaExecutionContext {
  app_version: string;
  character: LaylaCharacter | null;
  session_id: string | null;
}

interface MemoryListOptions extends RequestOptions {
  /** Only return memories created after this timestamp. */
  minTimestamp?: number;
  /** Only return memories created before this timestamp. */
  maxTimestamp?: number;
}
```

### Options

```ts
interface LaylaSDKOptions {
  /** Reserved for future use (e.g. default model). */
  model?: string;
}

interface RequestOptions {
  /** Abort the request from the consumer side. */
  signal?: AbortSignal;
}
```

### Chat completions

These extend the OpenAI types, narrowed for Layla. `reasoning` is a Layla-only
field carrying the text inside `<think>` blocks.

```ts
type ChatCompletionFinishReason = 'stop' | 'tool_calls';

interface ChatCompletionMessage extends OpenAI.ChatCompletionMessage {
  /** Narrowed from OpenAI's `string | null`. Tool-call-only replies give `''`. */
  content: string;
  /** Layla extension, not part of the OpenAI spec. */
  reasoning?: string;
  /** Present only when the reply asked for tools, i.e. `finish_reason === 'tool_calls'`. */
  tool_calls?: ChatCompletionMessageToolCall[];
}

interface ChatCompletionChoice {
  index: number;
  finish_reason: ChatCompletionFinishReason;
  message: ChatCompletionMessage;
  logprobs: null; // Layla does not expose log probabilities.
}

interface ChatCompletion {
  id: string;
  object: 'chat.completion';
  created: number;
  model: string; // `'layla'` unless the caller set one.
  choices: ChatCompletionChoice[];
}

/** A streamed delta. Layla always emits a single choice at index 0. */
interface ChatCompletionChunkDelta {
  role?: 'assistant';
  content?: string | null;
  reasoning?: string; // Layla extension.
  tool_calls?: ChatCompletionToolCallDelta[];
}

interface ChatCompletionChunkChoice {
  index: number;
  delta: ChatCompletionChunkDelta;
  /** `null` until the last chunk. */
  finish_reason: ChatCompletionFinishReason | null;
}

interface ChatCompletionChunk {
  id: string;
  object: 'chat.completion.chunk';
  created: number;
  model: string;
  choices: ChatCompletionChunkChoice[];
}
```

`ChatCompletionCreateParamsBase` is OpenAI's request body with `model` relaxed to
optional and a Layla-only `signal?: AbortSignal`. `ChatCompletionMessageParam`,
`ChatCompletionContentPart`, `ChatCompletionContentPartText` and
`ChatCompletionContentPartImage` are re-exported from OpenAI unchanged.

### Voice, sentiment, database

```ts
type GenerateVoiceToFileResult = {
  success: boolean;
  audio_data_base64: string | null;
  filename: string | null;
  message?: string;
};

interface LaylaTTSVoice {
  id: string;
  type: string;
  tags: string[];
  name: string;
}

type STTSpeechRecognized = { transcript: string };
type STTSpeechRecognizedListener = (data: STTSpeechRecognized) => void;

type ExecuteSqlResult = {
  /** Rows returned by the query (empty for writes). Each row is a column->value map. */
  rows: any[];
  /** Number of rows changed by an INSERT/UPDATE/DELETE. */
  rowsAffected: number;
  /** Row id of the last inserted row (0 when not applicable). */
  insertId: number;
};
```

`SentimentValues` is the shape of the sentiment threshold table, so
`keyof SentimentValues` is the set of sentiment labels:

```
admiration, amusement, anger, annoyance, approval, caring, confusion,
curiosity, desire, disappointment, disapproval, disgust, embarrassment,
excitement, fear, gratitude, grief, joy, love, nervousness, optimism, pride,
realization, relief, remorse, sadness, surprise, neutral
```

### Files and notifications

```ts
type SaveFileResult = { filename: string; success: boolean; message?: string };
type ReadFileResult = { filename: string; content_base64: string | null; message?: string };
type ListDirResult = { path: string; is_dir: boolean }[];
type DeleteFileOrDirResult = null;

interface LaylaScheduledNotification {
  id: string;
  icon: string | null;
  message: string;
  timestamp: number;
}

type ScheduleNotificationParams = {
  message: string;
  timestamp: number;
  /** Relative image path inside the mini-app, or null for its default icon. */
  icon?: string | null;
};

type ScheduleNotificationResult = LaylaScheduledNotification;
type GetScheduledNotificationsResult = LaylaScheduledNotification[];
type CancelScheduledNotificationResult = { id: string };
```

### Layla Cloud

```ts
/** The Layla Cloud access token, or null when the user is not signed in. */
type CloudLoginResult = string | null;
```

### Agents

```ts
/** A whole agent definition, in the format the Agents app exports. */
type AgentDefinition = Record<string, unknown>;

type AgentRunResult = {
  run_id: string;
  agent_id: string;
  agent_name: string;
  /** The last tool's output. */
  output: string;
  /** The failure that stopped the agent, or null when every tool that ran succeeded. */
  error: string | null;
  /** Absolute path on the host of an image the agent produced, or null. */
  img_path: string | null;
};

type AgentRunProgress = {
  run_id: string;
  agent_id: string;
  agent_name: string;
  type: 'agent_started' | 'tool_started' | 'tool_progress' | 'tool_finished';
  /** Position of the tool in the agent's pipeline (0-based); null for `agent_started`. */
  tool_index: number | null;
  tool_id: string | null;
  tool_name: string | null;
  status: string;
  /** Why the tool failed; null unless a `tool_finished` reports a failure. */
  error: string | null;
};

type AgentRunProgressListener = (progress: AgentRunProgress) => void;
```

`RunAgentOptions` is documented above. These types, the `Agents` resource
class, `LaylaApiRunAgent`, `LaylaApiEvent_onRunAgentResponse` and
`LaylaApiEvent_onRunAgentProgress` are exported from the package root.

### Contextual chat events

```ts
type ChatContextNewMessage = {
  message: LaylaChatMessage;
  character_id: string;
  session_id: string;
  timestamp: number;
};
type ChatContextSentimentUpdate = { sentiment: keyof SentimentValues };
type ChatContextStartedSpeaking = null;
type ChatContextFinishedSpeaking = null;
type ChatContextStartedThinking = null;
```

Each has a matching listener alias, e.g.
`ChatContextNewMessageListener = (data: ChatContextNewMessage) => void`.

### Out-of-band messages

```ts
interface SendOutOfBandMessageOptions extends RequestOptions {
  /** Image to send with the message, base64 including its data URI prefix. */
  imageBase64?: string;
  /** JSON Schema the reply should conform to. Best-effort. */
  jsonSchema?: Record<string, unknown>;
}
```

`sendOutOfBandMessage` resolves with a plain `string`: the reply text.

### Background audio

```ts
type BackgroundAudioTrack = {
  file: string;
  title?: string;
  artist?: string;
  albumTitle?: string;
  artworkUrl?: string; // remote HTTPS URL
};

/** @deprecated Use per-track metadata in BackgroundAudioTrack. */
type BackgroundAudioMetadata = {
  title?: string;
  artist?: string;
  albumTitle?: string;
  artworkUrl?: string;
};

type BackgroundAudioTrackChanged = { currentIndex: number; previousIndex: number };

type BackgroundAudioStatus = {
  playing: boolean;
  currentIndex: number;
  currentTime: number;
  duration: number;
  isLoaded: boolean;
};

type BackgroundAudioFinished = null;
```

Each has a matching listener alias, e.g.
`BackgroundAudioStatusListener = (data: BackgroundAudioStatus) => void`.

### Video generation

```ts
type NeoDragonCrop = { x: number; y: number; width: number; height: number };

interface NeoDragonProgress {
  stage: string;
  current: number;
  total: number;
  fraction: number;
}

type NeoDragonProgressListener = (progress: NeoDragonProgress) => void;

interface NeoDragonGenerateVideoOptions extends RequestOptions {
  seed?: number;
  upscale?: boolean;
  fps?: number;
  cinematicPrompt?: boolean;
  crop?: NeoDragonCrop;
  onProgress?: NeoDragonProgressListener;
}

type NeoDragonGenerateVideoResult = {
  video_data_base64: string;
  seed: number;
  width: number;
  height: number;
  frame_count: number;
  fps: number;
  duration_ms: number;
  generation_time_ms: number;
};
```

### Nightmare Mobile

`NightmareMobileModel` and `NightmareMobileGenerateVideoResult` alias the model
and video response payloads described above. `NightmareMobileProgress` aliases
the TypeScript progress payload, and `NightmareMobileProgressListener` receives
one such payload. `NightmareMobileGenerateVideoOptions` is the options object
documented above. All five types, the `NightmareMobile` resource class, both
request/response wire types, and the progress event type are exported from the
package root. Complete declarations are bundled in `references/types.d.ts`.

### Ace-Step

`AceStepRequest` is documented in full under "Raw Ace-Step passes" above.
The supporting types:

```ts
interface AceStepModel {
  modelId: string;
  ready_for_use: boolean;
}

interface AceStepGenerateOptions extends RequestOptions {
  modelId?: string | null;
}

interface AceStepProgress {
  /** Overall fraction, or null when the host cannot compute one. */
  progress: number | null;
  /** Phase label, e.g. "Loading models", "Generating music". */
  status: string;
  /** Position within the current phase. Restarts whenever `status` changes. */
  current: number;
  /** Units of work in the current phase. `<= 1` marks a one-shot phase. */
  total: number;
}

type AceStepProgressListener = (progress: AceStepProgress) => void;

interface AceStepPassOptions extends RequestOptions {
  modelId?: string | null;
  onProgress?: AceStepProgressListener;
  /**
   * Run the pass on the GPU where the host supports it. Only `acestep.synth`
   * acts on this today; the other passes accept it and run on the CPU anyway.
   */
  useGpu?: boolean;
}

/** Exactly one of the two fields. */
type AceStepUnderstandSource =
  | { audioBase64: string; latentsBase64?: never }
  | { latentsBase64: string; audioBase64?: never };
```

`AceStepLmOptions`, `AceStepSynthOptions`, `AceStepUnderstandOptions`,
`AceStepVaeOptions` and the matching `*Result` types are in
`references/types.d.ts`.

### Protocol types

Every `LaylaApi*` and `LaylaApiEvent_*` type is the wire contract with the native
host. They are exported for host integration and advanced typing, and their full
definitions are in `references/types.d.ts`. Ordinary mini-apps should use the
high-level SDK methods above instead.

## Source of Truth

`references/types.d.ts`, bundled with this skill, holds the complete generated
declarations for the packaged SDK version. Check it before this document
whenever a type shape matters.

If you have the SDK repository checked out, the TypeScript source is the source
of truth for current signatures:

- `src/index.ts`
- `src/client.ts`
- `src/resources/chat/index.ts`
- `src/resources/chat/stream.ts`
- `src/resources/characters.ts`
- `src/resources/classifier.ts`
- `src/resources/images.ts`
- `src/resources/nightmare-mobile.ts`
- `src/resources/acestep.ts`
- `src/resources/memories.ts`
- `src/resources/personas.ts`
- `src/resources/tts.ts`
- `src/resources/stt.ts`
- `src/resources/db.ts`
- `src/resources/cloud.ts`
- `src/resources/agents.ts`
- `src/resources/background-audio.ts`
- `src/resources/contextual.ts`
- `src/resources/utils.ts`
- `src/protocol.ts`
- `src/interface.ts`
- `src/typescript-protocol.ts`
- `src/errors.ts`
- `src/mock.ts`
