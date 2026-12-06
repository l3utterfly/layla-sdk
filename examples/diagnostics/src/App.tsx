import { useEffect, useMemo, useRef, useState } from "react";
import {
  LaylaSDK,
  LaylaAbortError,
  LaylaError,
  type AceStepProgress,
  type AceStepRequest,
  type ChatCompletionMessageParam,
  type GenerateImageOptions,
  type GeneratedImageInfo,
  type LaylaImageGenSettings,
  type LaylaCharacter,
  type LaylaDecisionAnswer,
  type LaylaDecisionQuestion,
  type NeoDragonProgress,
  type NightmareMobileGenerateVideoOptions,
  type NightmareMobileProgress,
} from "../../../src/index";
import type { LaylaMockHandle } from "../../../src/mock";
import { createImageGenTagGroup } from "./image-gen-tags";
import "./App.css";

/* ------------------------------------------------------------------ *
 * Layla SDK diagnostics
 * ---------------------
 * One mini-app that exercises every public SDK endpoint plus the
 * per-lane concurrency behaviour. It runs two ways from the same build:
 *
 *   • `npm run dev` in a browser  -> talks to the installed browser mock
 *     (see main.tsx), so the whole suite is green with no host.
 *   • copied to the host WebView  -> talks to the real bridge, so it is a
 *     sanity check that the host implements the protocol correctly.
 *
 * Keep this suite up to date as the SDK grows: it is the one-shot smoke
 * test we run to confirm nothing regressed.
 * ------------------------------------------------------------------ */

const layla = new LaylaSDK();
const sessionId = `diag-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const REFERENCE_IMAGE_MODEL_ID = "qwen-image-2.1-turbo-htp";
const WAN_VIDEO_MODEL_ID = "wan22_ti2v_turbo";

const mockHandle = (): LaylaMockHandle | null =>
  (window as unknown as { __laylaDiagMock?: LaylaMockHandle }).__laylaDiagMock ??
  null;

const hasBridge = (): boolean =>
  !!(window as unknown as { ReactNativeWebView?: unknown }).ReactNativeWebView;

type Weight = "safe" | "heavy";
type Status = "idle" | "running" | "pass" | "fail" | "skip";

interface CheckCtx {
  layla: LaylaSDK;
  mock: LaylaMockHandle | null;
  sessionId: string;
  /** Cross-check cache (e.g. a character id resolved once and reused). */
  shared: {
    characters?: LaylaCharacter[];
    /** A ready Ace-Step model selected by the model-list check. */
    aceStepModelId?: string;
    /** An enriched request from the raw LM pass, rendered by the synth check. */
    aceStepTake?: AceStepRequest;
    /** A rendered track, reused as the source for understand/VAE. */
    aceStepAudio?: string;
    /** Latents from understand, reused by the understand-from-latents check. */
    aceStepLatents?: string;
  };
  /**
   * Aborts when the user stops the run. Checks may forward it to the SDK (e.g.
   * as a stream `signal`) so long-running work is cancelled promptly; the runner
   * also races every check against it so the UI never waits on a stopped check.
  */
  signal: AbortSignal;
  /** Append plain text to this check's expandable diagnostic log. */
  log: (text: string) => void;
}

type SharedCheckCtx = Omit<CheckCtx, "log">;

interface Check {
  id: string;
  name: string;
  /** One line describing what this proves. */
  desc: string;
  weight: Weight;
  /**
   * Exempt this check from the runner's watchdog. Set on endpoints that are
   * designed to run for a long time (on-device generation), where a fixed
   * deadline would produce false failures.
   */
  noTimeout?: boolean;
  /** Resolve with a detail string, throw to fail, throw Skip to skip. */
  run: (ctx: CheckCtx) => Promise<string>;
}

interface Group {
  id: string;
  title: string;
  blurb: string;
  checks: Check[];
}

interface Result {
  status: Status;
  ms?: number;
  detail?: string;
  log?: string;
}

/* ---- tiny test helpers ------------------------------------------------ */

class SkipError extends Error {}
const skip = (why: string): never => {
  throw new SkipError(why);
};

/** Thrown by `abortable` when the user stops the run mid-check. */
class StopError extends Error {}

/** Reject with StopError as soon as `signal` aborts, else follow `p`. */
function abortable<T>(p: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(new StopError("stopped"));
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new StopError("stopped"));
    signal.addEventListener("abort", onAbort, { once: true });
    p.then(
      (v) => {
        signal.removeEventListener("abort", onAbort);
        resolve(v);
      },
      (e) => {
        signal.removeEventListener("abort", onAbort);
        reject(e);
      },
    );
  });
}
function assert(cond: unknown, message: string): asserts cond {
  if (!cond) throw new Error(message);
}
const delay = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const truncate = (s: string, n = 80) =>
  s.length > n ? `${s.slice(0, n)}…` : s;

/** Skip the calling check unless the host has a decision model that can answer now. */
async function requireDecisionModel(
  layla: LaylaSDK,
  signal: AbortSignal,
): Promise<void> {
  const status = await layla.classifier.decision.getStatus({ signal });
  if (!status.available) {
    skip(`decision model "${status.provider}" is not installed on this host`);
  }
}

/**
 * Check System One answers against the questions they answer: one answer per
 * question, of the question's type, with probabilities between 0 and 1 that add
 * up to 1 over exactly the question's options. Returns what is wrong, if anything.
 */
function decisionAnswerProblems(
  questions: Record<string, LaylaDecisionQuestion>,
  answers: Record<string, LaylaDecisionAnswer>,
): string[] {
  const problems: string[] = [];
  const unit = (n: unknown) => typeof n === "number" && n >= 0 && n <= 1;
  const checkProbabilities = (
    name: string,
    probabilities: Record<string, number>,
    expectedKeys: string[],
  ) => {
    const keys = Object.keys(probabilities ?? {});
    if (
      keys.length !== expectedKeys.length ||
      expectedKeys.some((key) => !keys.includes(key))
    ) {
      problems.push(
        `${name}: probabilities keyed [${keys.join(", ")}], expected [${expectedKeys.join(", ")}]`,
      );
      return;
    }
    const values = Object.values(probabilities);
    if (!values.every(unit)) {
      problems.push(`${name}: a probability is outside 0..1`);
    }
    const sum = values.reduce((total, p) => total + p, 0);
    if (Math.abs(sum - 1) > 0.02) {
      problems.push(`${name}: probabilities add up to ${sum.toFixed(3)}, not 1`);
    }
  };

  for (const [name, question] of Object.entries(questions)) {
    const answer = answers?.[name];
    if (!answer) {
      problems.push(`${name}: no answer`);
      continue;
    }
    if (answer.type !== question.type) {
      problems.push(`${name}: answered as ${answer.type}, asked as ${question.type}`);
      continue;
    }
    if (answer.type === "noul") {
      if (!unit(answer.noul)) problems.push(`${name}: noul is ${answer.noul}, not 0..1`);
      continue;
    }
    if (!unit(answer.confidence)) {
      problems.push(`${name}: confidence is ${answer.confidence}, not 0..1`);
    }
    if (answer.type === "choice" && question.type === "choice") {
      const options = Array.isArray(question.criteria)
        ? question.criteria
        : Object.keys(question.criteria);
      if (!options.includes(answer.choice)) {
        problems.push(`${name}: choice "${answer.choice}" is not one of the options`);
      }
      checkProbabilities(name, answer.probabilities, options);
    } else if (answer.type === "score" && question.type === "score") {
      const indexes = question.criteria.map((_, i) => String(i));
      if (
        typeof answer.score !== "number" ||
        answer.score < 0 ||
        answer.score > indexes.length - 1
      ) {
        problems.push(`${name}: score ${answer.score} is outside 0..${indexes.length - 1}`);
      }
      const legendKeys = Object.keys(answer.legend ?? {});
      if (
        legendKeys.length !== indexes.length ||
        indexes.some((i) => typeof answer.legend[i] !== "string")
      ) {
        problems.push(`${name}: legend does not list every level by its index`);
      }
      checkProbabilities(name, answer.probabilities, indexes);
    }
  }
  const extra = Object.keys(answers ?? {}).filter((name) => !(name in questions));
  if (extra.length > 0) problems.push(`unasked answers: ${extra.join(", ")}`);
  return problems;
}

/** Reject if `p` has not settled within `ms`, so a dead endpoint fails loudly. */
function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(
      () => reject(new Error(`timed out after ${ms}ms waiting for ${label}`)),
      ms,
    );
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}

/** Resolve when `attach` fires its callback, or reject on timeout. */
function waitForEvent<T>(
  attach: (fire: (value: T) => void) => () => void,
  ms: number,
  label: string,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => {
      detach();
      reject(new Error(`no ${label} within ${ms}ms`));
    }, ms);
    const detach = attach((value) => {
      clearTimeout(t);
      detach();
      resolve(value);
    });
  });
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/** A real Local Dream integration-test image, packaged alongside the mini-app. */
async function appleDataUri(signal: AbortSignal, log: CheckCtx["log"]): Promise<string> {
  const response = await fetch("./apple.png", { signal });
  assert(response.ok, `failed to download ./apple.png (${response.status} ${response.statusText})`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  assert(bytes.length > 0, "bundled apple image is empty");
  log(`source: ./apple.png (${bytes.length} bytes; red apple and blue mug on a wooden table)`);
  return `data:image/png;base64,${toBase64(bytes)}`;
}

/**
 * A short 16-bit PCM WAV holding a quiet 440Hz tone, as a data URI.
 *
 * The Ace-Step analysis passes need a real track to chew on. Preferring one the
 * synth check just rendered keeps the run realistic, but a synthetic tone lets
 * `understand` and the VAE round-trip be run on their own without paying for a
 * full render first.
 */
function makeTestWavDataUri(seconds = 2, sampleRate = 16000): string {
  const numSamples = Math.floor(seconds * sampleRate);
  const bytes = new Uint8Array(44 + numSamples * 2);
  const view = new DataView(bytes.buffer);
  const ascii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) {
      view.setUint8(offset + i, text.charCodeAt(i));
    }
  };
  ascii(0, "RIFF");
  view.setUint32(4, 36 + numSamples * 2, true);
  ascii(8, "WAVE");
  ascii(12, "fmt ");
  view.setUint32(16, 16, true); // PCM header size
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  ascii(36, "data");
  view.setUint32(40, numSamples * 2, true);
  for (let i = 0; i < numSamples; i += 1) {
    const sample = Math.sin((2 * Math.PI * 440 * i) / sampleRate) * 0.3;
    view.setInt16(44 + i * 2, Math.round(sample * 0x7fff), true);
  }
  return `data:audio/wav;base64,${toBase64(bytes)}`;
}

/** The track the analysis passes work on: a rendered one if we have it. */
function aceStepSourceAudio(ctx: CheckCtx): string {
  if (ctx.shared.aceStepAudio) {
    ctx.log("source: the track rendered by the synth check");
    return ctx.shared.aceStepAudio;
  }
  ctx.log("source: a synthetic 2s 440Hz test tone (no rendered track cached)");
  return makeTestWavDataUri();
}

const ACE_STEP_CAPTION = "A dreamy lo-fi hip-hop beat with warm vinyl crackle";

/**
 * Collect progress for one raw Ace-Step pass and assert the contract every raw
 * command shares: ticks arrive, and `progress` is null on all of them because a
 * single pass has no defined share of a larger whole.
 */
function aceStepProgressProbe(ctx: CheckCtx) {
  const ticks: AceStepProgress[] = [];
  return {
    onProgress: (p: AceStepProgress) => ticks.push(p),
    verify(): string {
      assert(ticks.length > 0, "no on_ace_step_generate_progress events");
      const withFraction = ticks.filter((t) => t.progress !== null);
      assert(
        withFraction.length === 0,
        `a raw pass must report progress: null, got ${withFraction.length} tick(s) with a fraction`,
      );
      const phases = [...new Set(ticks.map((t) => t.status))];
      ctx.log(
        `progress: ${ticks.length} events across ${phases.length} phase(s): ${phases.join(", ")}`,
      );
      ctx.log(
        ticks
          .slice(0, 12)
          .map((t) => `  ${t.status} ${t.current}/${t.total}`)
          .join("\n"),
      );
      return `${ticks.length} progress events`;
    },
  };
}

async function firstCharacterId(ctx: CheckCtx): Promise<string> {
  if (!ctx.shared.characters) {
    ctx.shared.characters = await ctx.layla.characters.list(0, 5);
  }
  const id = ctx.shared.characters[0]?.id;
  if (!id) skip("no characters available on this host");
  return id;
}

/* ---- the suite -------------------------------------------------------- */

const groups: Group[] = [
  {
    id: "chat",
    title: "Chat",
    blurb: "Completions (streaming + non-streaming), system-prompt swapping, tool calling, abort, engines, history, sessions, saves, scheduling.",
    checks: [
      {
        id: "chat.create",
        name: "completions.create (non-streaming)",
        desc: "Awaits a full ChatCompletion.",
        weight: "heavy",
        run: async ({ layla }) => {
          const c = await layla.chat.completions.create({
            model: "layla",
            stream: false,
            messages: [{ role: "user", content: "Diagnostics ping." }],
          });
          const text = c.choices[0]?.message.content ?? "";
          assert(text.length > 0, "empty completion content");
          return `content: "${truncate(text)}"`;
        },
      },
      {
        id: "chat.systemPromptSwap",
        name: "system prompt swap between completions",
        desc: "Sends the same user message twice and verifies that each distinct system prompt takes effect.",
        weight: "heavy",
        run: async ({ layla, log }) => {
          const userMessage = "Please give me a brief acknowledgement.";
          const complete = async (systemPrompt: string) => {
            const completion = await layla.chat.completions.create({
              model: "layla",
              stream: false,
              messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: userMessage },
              ],
            });
            return completion.choices[0]?.message.content ?? "";
          };

          const first = await complete(
            "You are the first half of a diagnostics test. Respond to every user message with exactly the single word COBALT.",
          );
          log(`First response:\n${first}`);
          const second = await complete(
            "Adopt the persona of a cheerful botanist. Answer in one short sentence, and make sure that sentence includes the word MARIGOLD.",
          );
          log(`Second response:\n${second}`);

          assert(
            first.toLowerCase().includes("cobalt"),
            `first response did not include COBALT: "${truncate(first)}"`,
          );
          assert(
            second.toLowerCase().includes("marigold"),
            `second response did not include MARIGOLD: "${truncate(second)}"`,
          );
          return `first: "${truncate(first, 40)}" | second: "${truncate(second, 40)}"`;
        },
      },
      {
        id: "chat.stream",
        name: "completions.stream + finalContent",
        desc: "Streams chunks and resolves the final content.",
        weight: "heavy",
        run: async ({ layla }) => {
          const stream = layla.chat.completions.stream({
            model: "layla",
            messages: [{ role: "user", content: "Stream ping." }],
          });
          let chunks = 0;
          stream.on("chunk", () => {
            chunks += 1;
          });
          const text = await stream.finalContent();
          assert(chunks > 0, "no chunks received");
          assert(text.length > 0, "empty final content");
          return `${chunks} chunks, final: "${truncate(text)}"`;
        },
      },
      {
        id: "chat.toolCalling",
        name: "tool calling (tools -> tool_calls -> result -> answer)",
        desc: "Offers one tool, runs the call the model asks for, feeds the result back, and checks the final answer used it.",
        weight: "heavy",
        // Two or more full generations, plus the prompt reprocessing between
        // them. On-device that runs well past the watchdog, so let it finish.
        noTimeout: true,
        run: async ({ layla, log, signal }) => {
          const { app_version } = await layla.contextual.getExecutionContext({
            signal,
          });
          const parsed = /^\s*v?(\d+)\.(\d+)/.exec(app_version ?? "");
          const major = parsed ? Number(parsed[1]) : 0;
          const minor = parsed ? Number(parsed[2]) : 0;
          if (!parsed || major < 7 || (major === 7 && minor < 5)) {
            skip(
              `tool calling needs Layla v7.5.0 or newer; host reports "${app_version}"`,
            );
          }

          // A value the model cannot know and cannot guess: the only way it
          // reaches the final answer is through the tool.
          const CODE = "ZEPHYR-4718";
          const TOOL = "get_diagnostics_code";
          const MAX_ROUNDS = 3;

          const tools = [
            {
              type: "function" as const,
              function: {
                name: TOOL,
                description:
                  "Look up the diagnostics code for a named system. The code cannot be known any other way.",
                parameters: {
                  type: "object",
                  properties: {
                    system: {
                      type: "string",
                      description: "The system to look the code up for.",
                    },
                  },
                  required: ["system"],
                },
              },
            },
          ];

          const messages: ChatCompletionMessageParam[] = [
            {
              role: "system",
              content:
                "You are running a diagnostics check. When a tool can answer the question, call it instead of guessing, then reply with what the tool returned.",
            },
            {
              role: "user",
              content:
                'Look up the diagnostics code for the "alpha" system and tell me what it is.',
            },
          ];

          let callsMade = 0;
          let missingIds = 0;

          for (let round = 1; round <= MAX_ROUNDS; round += 1) {
            const completion = await layla.chat.completions.create({
              model: "layla",
              stream: false,
              messages,
              tools,
              signal,
            });
            const choice = completion.choices[0];
            assert(choice, "no choice returned");

            const calls = choice.message.tool_calls ?? [];
            const prose = choice.message.content || "(no prose)";
            log(
              `Round ${round} — finish_reason: ${choice.finish_reason}, ` +
                `tool_calls: ${calls.length}\n${prose}`,
            );

            if (calls.length === 0) {
              assert(
                callsMade > 0,
                `the model answered without calling ${TOOL}: "${truncate(choice.message.content)}"`,
              );
              assert(
                choice.finish_reason === "stop",
                `a reply with no tool calls should finish as "stop", got "${choice.finish_reason}"`,
              );
              const answer = choice.message.content;
              assert(
                answer.toUpperCase().includes(CODE),
                `the final answer did not carry the code the tool returned: "${truncate(answer)}"`,
              );
              const note = missingIds > 0 ? `, ${missingIds} without an id` : "";
              return `${callsMade} call(s) over ${round} round(s)${note}; answer: "${truncate(answer, 50)}"`;
            }

            assert(
              choice.finish_reason === "tool_calls",
              `a reply carrying tool_calls should finish as "tool_calls", got "${choice.finish_reason}"`,
            );

            // The assistant turn goes back exactly as the SDK handed it over.
            messages.push({
              role: "assistant",
              content: choice.message.content,
              tool_calls: calls,
            });

            for (const call of calls) {
              callsMade += 1;
              if (!call.id) missingIds += 1;
              log(
                `  -> ${call.function.name}(${truncate(call.function.arguments, 120)}) id: ${call.id || "(none)"}`,
              );
              assert(
                call.type === "function",
                `expected a function call, got type "${call.type}"`,
              );

              let args: Record<string, unknown>;
              try {
                args = JSON.parse(call.function.arguments || "{}") as Record<
                  string,
                  unknown
                >;
              } catch {
                throw new Error(
                  `${call.function.name} arguments are not valid JSON: ${truncate(call.function.arguments, 120)}`,
                );
              }

              // Answer every call, including one for a tool that was never
              // offered — leaving a call unanswered strands the next turn.
              const result =
                call.function.name === TOOL
                  ? { system: String(args.system ?? "alpha"), code: CODE }
                  : { error: `unknown tool "${call.function.name}"` };

              messages.push({
                role: "tool",
                tool_call_id: call.id,
                content: JSON.stringify(result),
              });
            }
          }

          throw new Error(
            `the model kept calling tools for ${MAX_ROUNDS} rounds without answering`,
          );
        },
      },
      {
        id: "chat.abort",
        name: "stream abort -> LaylaAbortError",
        desc: "Aborting a stream rejects with LaylaAbortError.",
        weight: "heavy",
        run: async ({ layla }) => {
          const ctrl = new AbortController();
          const stream = layla.chat.completions.stream({
            model: "layla",
            messages: [{ role: "user", content: "Abort me." }],
            signal: ctrl.signal,
          });
          setTimeout(() => ctrl.abort(), 5);
          let err: unknown;
          try {
            await stream.finalContent();
          } catch (e) {
            err = e;
          }
          assert(err, "stream resolved instead of aborting");
          assert(
            err instanceof LaylaAbortError,
            `expected LaylaAbortError, got ${String(err)}`,
          );
          return "rejected with LaylaAbortError";
        },
      },
      {
        id: "chat.getInferenceEngines",
        name: "getInferenceEngines",
        desc: "Lists available inference engines.",
        weight: "heavy",
        run: async ({ layla }) => {
          const engines = await layla.chat.getInferenceEngines();
          assert(Array.isArray(engines), "expected an array");
          return `${engines.length} engines: ${truncate(engines.join(", "))}`;
        },
      },
      {
        id: "chat.setInferenceEngine",
        name: "setInferenceEngine(null)",
        desc: "Resets to the host default engine (safe no-op).",
        weight: "heavy",
        run: async ({ layla }) => {
          const r = await layla.chat.setInferenceEngine(null);
          return `ok: ${truncate(JSON.stringify(r))}`;
        },
      },
      {
        id: "chat.getChatHistory",
        name: "getChatHistory",
        desc: "Reads history for the diagnostics session.",
        weight: "heavy",
        run: async ({ layla, sessionId }) => {
          const h = await layla.chat.getChatHistory(sessionId, 0, 5);
          assert(Array.isArray(h), "expected an array");
          return `${h.length} entries`;
        },
      },
      {
        id: "chat.getChatSessions",
        name: "getChatSessions",
        desc: "Reads sessions for the first character.",
        weight: "heavy",
        run: async (ctx) => {
          const cid = await firstCharacterId(ctx);
          const r = await ctx.layla.chat.getChatSessions(cid, 0, 5);
          assert(Array.isArray(r.sessions), "expected sessions array");
          return `${r.sessions.length} sessions`;
        },
      },
      {
        id: "chat.saveChatMessage",
        name: "saveChatMessage (write)",
        desc: "Persists a diagnostics message and gets its id.",
        weight: "heavy",
        run: async (ctx) => {
          const saved = await ctx.layla.chat.saveChatMessage({
            id: 0,
            character_id: "user",
            session_id: ctx.sessionId,
            display_message: "[diagnostics] saveChatMessage probe",
            message: "[diagnostics] saveChatMessage probe",
            timestamp: Date.now(),
          });
          assert(typeof saved.id === "number", "no id returned");
          return `saved id ${saved.id}`;
        },
      },
      {
        id: "chat.schedule",
        name: "schedule -> get -> cancel (write, self-cleaning)",
        desc: "Schedules a future message, lists it, then cancels it.",
        weight: "heavy",
        run: async (ctx) => {
          const cid = await firstCharacterId(ctx);
          const sched = await ctx.layla.chat.scheduleChatMessage({
            id: 0,
            character_id: cid,
            session_id: ctx.sessionId,
            timestamp: Date.now() + 3_600_000,
            message: "[diagnostics] scheduled probe",
          });
          assert(typeof sched.id === "number", "no scheduled id");
          const list = await ctx.layla.chat.getScheduledChatMessages();
          assert(Array.isArray(list), "expected schedule array");
          const cancelled = await ctx.layla.chat.cancelScheduledChatMessage(
            sched.id,
          );
          return `id ${sched.id}, ${list.length} pending, cancel -> ${truncate(
            JSON.stringify(cancelled),
          )}`;
        },
      },
    ],
  },
  {
    id: "characters",
    title: "Characters",
    blurb: "List, image, and a no-op update round-trip.",
    checks: [
      {
        id: "characters.list",
        name: "list",
        desc: "Lists character cards.",
        weight: "safe",
        run: async (ctx) => {
          ctx.shared.characters = await ctx.layla.characters.list(0, 5);
          assert(Array.isArray(ctx.shared.characters), "expected an array");
          return `${ctx.shared.characters.length} characters`;
        },
      },
      {
        id: "characters.getImage",
        name: "getImage",
        desc: "Fetches the first character's image (may be null).",
        weight: "safe",
        run: async (ctx) => {
          const cid = await firstCharacterId(ctx);
          const img = await ctx.layla.characters.getImage(cid);
          return img
            ? `image src length ${img.length}`
            : "no image for character (null)";
        },
      },
      {
        id: "characters.update",
        name: "update (no-op round-trip, write)",
        desc: "Re-saves the first character unchanged to exercise update.",
        weight: "safe",
        run: async (ctx) => {
          const cid = await firstCharacterId(ctx);
          const char = ctx.shared.characters?.find((c) => c.id === cid);
          assert(char, "character not found to update");
          const returnedId = await ctx.layla.characters.update(char);
          return `updated -> id ${returnedId}`;
        },
      },
    ],
  },
  {
    id: "memories",
    title: "Memories",
    blurb: "List, top memories, and create/update.",
    checks: [
      {
        id: "memories.list",
        name: "list",
        desc: "Lists memories for the first character.",
        weight: "safe",
        run: async (ctx) => {
          const cid = await firstCharacterId(ctx);
          const m = await ctx.layla.memories.list(cid, 0, 5);
          assert(Array.isArray(m), "expected an array");
          return `${m.length} memories`;
        },
      },
      {
        id: "memories.getTop",
        name: "getTopMemories",
        desc: "Reads the host-ranked top memories.",
        weight: "safe",
        run: async (ctx) => {
          const cid = await firstCharacterId(ctx);
          const m = await ctx.layla.memories.getTopMemories(cid, 5);
          assert(Array.isArray(m), "expected an array");
          return `${m.length} top memories`;
        },
      },
      {
        id: "memories.createOrUpdate",
        name: "createOrUpdate (write)",
        desc: "Creates a diagnostics memory (id <= 0).",
        weight: "safe",
        run: async (ctx) => {
          const cid = await firstCharacterId(ctx);
          const saved = await ctx.layla.memories.createOrUpdate([
            {
              id: 0,
              character_id: cid,
              session_id: ctx.sessionId,
              rawText: "[diagnostics] memory probe",
              timestamp: Date.now(),
              summary: null,
              knowledgeGraphJSON: null,
            },
          ]);
          assert(Array.isArray(saved), "expected an array");
          return `saved ${saved.length} memory(ies)`;
        },
      },
    ],
  },
  {
    id: "personas",
    title: "Personas",
    blurb: "Default persona read.",
    checks: [
      {
        id: "personas.get",
        name: "get(null)",
        desc: "Reads the default persona.",
        weight: "safe",
        run: async ({ layla }) => {
          const p = await layla.personas.get(null);
          assert(typeof p.name === "string", "persona missing name");
          return `persona: ${truncate(p.name)}`;
        },
      },
    ],
  },
  {
    id: "classifier",
    title: "Classifier",
    blurb: "Sentiment analysis and the decision model (System One questions).",
    checks: [
      {
        id: "classifier.decision.getStatus",
        name: "decision.getStatus",
        desc: "Reads which decision model would answer, whether it is installed, and its limits.",
        weight: "safe",
        run: async ({ layla, signal, log }) => {
          const status = await layla.classifier.decision.getStatus({ signal });
          log(JSON.stringify(status, null, 2));
          assert(typeof status.available === "boolean", "available is not a boolean");
          assert(typeof status.local === "boolean", "local is not a boolean");
          assert(
            typeof status.provider === "string" && status.provider.length > 0,
            "provider is missing",
          );
          assert(
            Number.isInteger(status.max_options) && status.max_options >= 2,
            `max_options is ${status.max_options}; expected an integer of at least 2`,
          );
          assert(
            Number.isInteger(status.max_input_tokens) && status.max_input_tokens > 0,
            `max_input_tokens is ${status.max_input_tokens}; expected a positive integer`,
          );
          return `${status.provider} (${status.local ? "on-device" : "remote"}), ${
            status.available ? "available" : "not installed"
          }, ${status.max_options} options / ${status.max_input_tokens} tokens`;
        },
      },
      {
        id: "classifier.decision.make",
        name: "decision.make (noul + choice + score)",
        desc: "Asks one question of each type about one state and validates every answer's shape and probabilities.",
        weight: "safe",
        run: async ({ layla, signal, log }) => {
          await requireDecisionModel(layla, signal);
          const questions = {
            billing: {
              type: "noul",
              instructions: "Is this message about billing?",
            },
            tone: {
              type: "choice",
              instructions: "What is the tone of this message?",
              criteria: {
                angry: "An upset or hostile message",
                calm: "A neutral or polite message",
              },
            },
            urgency: {
              type: "score",
              instructions: "How urgent is this message?",
              criteria: [
                "Can wait",
                "Needs attention this week",
                "Needs attention today",
              ],
            },
          } satisfies Record<string, LaylaDecisionQuestion>;
          const result = await layla.classifier.decision.make(
            {
              state:
                "I was charged twice for my subscription this month. Please refund the extra charge.",
              questions,
            },
            { signal },
          );
          log(JSON.stringify(result, null, 2));
          assert(
            typeof result.model === "string" && result.model.length > 0,
            "response is missing model",
          );
          const problems = decisionAnswerProblems(questions, result.answers);
          assert(problems.length === 0, problems.join("; "));
          const { billing, tone, urgency } = result.answers;
          return `billing=${billing.noul.toFixed(2)}, tone=${tone.choice}, urgency=${urgency.score.toFixed(2)} (${result.model})`;
        },
      },
      {
        id: "classifier.decision.makeListCriteria",
        name: "decision.make (JSON state, option list)",
        desc: "Sends the state as JSON and a choice whose options are a plain list of names.",
        weight: "safe",
        run: async ({ layla, signal, log }) => {
          await requireDecisionModel(layla, signal);
          const questions = {
            topic: {
              type: "choice",
              instructions: "What is the user asking about?",
              criteria: ["weather", "cooking", "travel"],
            },
          } satisfies Record<string, LaylaDecisionQuestion>;
          const result = await layla.classifier.decision.make(
            {
              state: [
                { name: "User", text: "Will it rain in Lisbon tomorrow?" },
                { name: "Assistant", text: "Let me check the forecast." },
              ],
              questions,
            },
            { signal },
          );
          log(JSON.stringify(result, null, 2));
          const problems = decisionAnswerProblems(questions, result.answers);
          assert(problems.length === 0, problems.join("; "));
          const { topic } = result.answers;
          return `topic=${topic.choice} (confidence ${topic.confidence.toFixed(2)})`;
        },
      },
      {
        id: "classifier.decision.makeRejects",
        name: "decision.make rejects a request with no questions",
        desc: "A malformed request must reject with a LaylaError instead of hanging or resolving.",
        weight: "safe",
        run: async ({ layla, signal, log }) => {
          try {
            const result = await layla.classifier.decision.make(
              { state: "anything", questions: {} },
              { signal },
            );
            log(JSON.stringify(result, null, 2));
          } catch (e) {
            if (e instanceof LaylaAbortError) throw e;
            assert(
              e instanceof LaylaError,
              `rejected with ${String(e)}, not a LaylaError`,
            );
            log(e.message);
            return `rejected: ${truncate(e.message)}`;
          }
          throw new Error("resolved; expected a rejection for an empty questions object");
        },
      },
      {
        id: "classifier.getSentiment",
        name: "getSentiment",
        desc: "Scores sentiment for a sample string.",
        weight: "safe",
        run: async ({ layla }) => {
          const s = await layla.classifier.getSentiment(
            "I love how well this SDK works!",
          );
          const keys = Object.keys(s);
          assert(keys.length > 0, "empty sentiment result");
          return `${keys.length} sentiment fields`;
        },
      },
    ],
  },
  {
    id: "utils",
    title: "Utils",
    blurb: "Scheduled notifications and private files.",
    checks: [
      {
        id: "utils.notifications",
        name: "scheduleNotification -> get -> cancel (write, self-cleaning)",
        desc: "Schedules a future notification, lists it, cancels it, and confirms removal.",
        weight: "safe",
        run: async ({ layla, sessionId, log }) => {
          const message = `[diagnostics] notification probe ${sessionId}`;
          const timestamp = Date.now() + 3_600_000;
          let scheduledId: string | null = null;

          try {
            const scheduled = await layla.utils.scheduleNotification({
              icon: "icon.png",
              message,
              timestamp,
            });
            log(`schedule response:\n${JSON.stringify(scheduled, null, 2)}`);
            assert(typeof scheduled.id === "string", "no notification id");
            scheduledId = scheduled.id;
            assert(scheduled.icon === "icon.png", "icon path did not round-trip");
            assert(scheduled.message === message, "message did not round-trip");
            assert(
              scheduled.timestamp === timestamp,
              "timestamp did not round-trip",
            );

            const pending = await layla.utils.getScheduledNotifications();
            log(`pending after schedule:\n${JSON.stringify(pending, null, 2)}`);
            assert(Array.isArray(pending), "expected notifications array");
            assert(
              pending.some((entry) => entry.id === scheduledId),
              "scheduled notification missing from pending list",
            );

            const cancelled = await layla.utils.cancelScheduledNotification(
              scheduledId,
            );
            log(`cancel response:\n${JSON.stringify(cancelled, null, 2)}`);
            assert(cancelled.id === scheduledId, "cancelled id did not match");
            scheduledId = null;

            const remaining = await layla.utils.getScheduledNotifications();
            log(`pending after cancel:\n${JSON.stringify(remaining, null, 2)}`);
            assert(
              !remaining.some((entry) => entry.id === cancelled.id),
              "cancelled notification remains pending",
            );

            return `scheduled ${cancelled.id}, listed, cancelled, and confirmed removed`;
          } finally {
            if (scheduledId !== null) {
              try {
                await layla.utils.cancelScheduledNotification(scheduledId);
                log(`cleanup: cancelled ${scheduledId}`);
              } catch (error) {
                log(`cleanup failed: ${String(error)}`);
              }
            }
          }
        },
      },
      {
        id: "utils.fileRoundTrip",
        name: "saveFile -> readFile round-trip (write)",
        desc: "Writes base64 content and reads it back.",
        weight: "safe",
        run: async ({ layla }) => {
          const filename = `diagnostics-${Date.now()}.txt`;
          const content = "hello from diagnostics";
          const base64 = btoa(content);
          const saved = await layla.utils.saveFile(filename, base64, false);
          const read = await layla.utils.readFile(filename);
          assert(read.content_base64, "readFile returned no content");
          return `saved (${truncate(JSON.stringify(saved))}), read ${
            read.content_base64.length
          } chars`;
        },
      },
    ],
  },
  {
    id: "db",
    title: "Database",
    blurb: "executeSql create/insert/select round-trip.",
    checks: [
      {
        id: "db.roundTrip",
        name: "executeSql round-trip (write)",
        desc: "CREATE, INSERT (params), then SELECT the row back.",
        weight: "safe",
        run: async ({ layla }) => {
          const table = `diag_${Date.now().toString(36)}`;
          await layla.db.executeSql(
            `CREATE TABLE IF NOT EXISTS ${table} (id INTEGER PRIMARY KEY, a TEXT, b TEXT)`,
          );
          const ins = await layla.db.executeSql(
            `INSERT INTO ${table} (a, b) VALUES (?, ?)`,
            ["one", "two"],
          );
          const sel = await layla.db.executeSql(`SELECT * FROM ${table}`);
          assert(Array.isArray(sel.rows), "SELECT returned no rows array");
          return `insertId ${ins.insertId}, rowsAffected ${ins.rowsAffected}, selected ${sel.rows.length} row(s)`;
        },
      },
    ],
  },
  {
    id: "cloud",
    title: "Layla Cloud",
    blurb: "Access token for the signed-in Layla Cloud account.",
    checks: [
      {
        id: "cloud.login",
        name: "login (access token)",
        desc: "Asks the host for the cloud access token; a declined login reports skip.",
        weight: "safe",
        // The host owns the sign-in flow and may put an interactive login in
        // front of the user, which runs well past the 45s watchdog.
        noTimeout: true,
        run: async ({ layla, log }) => {
          const token = await layla.cloud.login();

          if (token === null) {
            log("on_layla_cloud_login carried access_token: null");
            return skip(
              "no account signed in, or the login was declined — sign in to Layla Cloud and rerun",
            );
          }

          assert(
            typeof token === "string",
            `expected a string access token, got ${typeof token}`,
          );
          assert(token.length > 0, "host returned an empty access token");
          // The token is a live bearer credential, so the log records its shape
          // and never its value.
          log(
            `access token received: ${token.length} chars, starting "${token.slice(
              0,
              4,
            )}…"`,
          );
          return `received a ${token.length}-char access token`;
        },
      },
    ],
  },
  {
    id: "contextual",
    title: "Contextual",
    blurb: "Execution context, push-event subscription, and out-of-band messages (heavy).",
    checks: [
      {
        id: "contextual.getExecutionContext",
        name: "getExecutionContext",
        desc: "Reads the mini-app execution context.",
        weight: "safe",
        run: async ({ layla }) => {
          const ctx = await layla.contextual.getExecutionContext();
          assert(ctx.app_version, "missing app_version");
          return `app_version: ${truncate(ctx.app_version)}`;
        },
      },
      {
        id: "contextual.subscription",
        name: "on('chatContextNewMessage') subscription",
        desc: "Registers a listener; verifies delivery when a synthetic event is available.",
        weight: "safe",
        run: async ({ layla, mock }) => {
          if (!mock) {
            // On the real host these fire from live chat activity, which the
            // test can't stage. Prove attach/detach don't throw and move on.
            const noop = () => {};
            layla.contextual.on("chatContextNewMessage", noop);
            layla.contextual.off("chatContextNewMessage", noop);
            return skip(
              "no synthetic emitter on host — verify with live chat activity",
            );
          }
          const received = waitForEvent<unknown>(
            (fire) => {
              const l = (data: unknown) => fire(data);
              layla.contextual.on("chatContextNewMessage", l);
              return () => layla.contextual.off("chatContextNewMessage", l);
            },
            2000,
            "chatContextNewMessage",
          );
          await delay(10);
          mock.emitChatContextNewMessage({
            message: {
              role: "assistant",
              content: "[diagnostics] synthetic context message",
            },
          } as Parameters<LaylaMockHandle["emitChatContextNewMessage"]>[0]);
          await received;
          return "listener received a synthetic context event";
        },
      },
      {
        id: "contextual.sendOutOfBandMessage",
        name: "sendOutOfBandMessage (plain text)",
        desc: "Asks a one-shot side question and checks the reply followed its instruction.",
        weight: "heavy",
        run: async ({ layla, signal, log }) => {
          const reply = await layla.contextual.sendOutOfBandMessage(
            "This is a diagnostics check. Reply with exactly the single word PERIWINKLE and nothing else.",
            { signal },
          );
          log(`Reply:
${reply}`);
          assert(reply.length > 0, "empty reply");
          assert(
            reply.toLowerCase().includes("periwinkle"),
            `reply did not include PERIWINKLE: "${truncate(reply)}"`,
          );
          return `reply: "${truncate(reply)}"`;
        },
      },
      {
        id: "contextual.sendOutOfBandMessage.jsonSchema",
        name: "sendOutOfBandMessage (+jsonSchema)",
        desc: "Sends a JSON Schema with the side question and validates the reply against it.",
        weight: "heavy",
        run: async ({ layla, signal, log }) => {
          const jsonSchema = {
            type: "object",
            properties: {
              answer: { type: "string", enum: ["yes", "no"] },
              reason: { type: "string" },
            },
            required: ["answer"],
          };
          log(`Schema:
${JSON.stringify(jsonSchema, null, 2)}`);
          const reply = await layla.contextual.sendOutOfBandMessage(
            'Is the sky usually blue on a clear day? Reply only with JSON like {"answer": "yes", "reason": "..."}, where answer is "yes" or "no".',
            { jsonSchema, signal },
          );
          log(`Reply:
${reply}`);
          assert(reply.length > 0, "empty reply");

          // `jsonSchema` is best-effort: engines without constrained decoding
          // ignore it. A reply that doesn't follow it means the endpoint works
          // but the engine didn't constrain, which is a skip rather than a fail.
          let parsed: unknown;
          try {
            parsed = JSON.parse(reply);
          } catch {
            return skip(
              "reply is not JSON — the engine likely ignores jsonSchema (best-effort)",
            );
          }
          const answer = (parsed as { answer?: unknown } | null)?.answer;
          if (answer !== "yes" && answer !== "no") {
            return skip(
              "reply JSON does not match the schema — the engine likely ignores jsonSchema (best-effort)",
            );
          }
          return `answer: ${answer}`;
        },
      },
      {
        id: "contextual.sendOutOfBandMessage.image",
        name: "sendOutOfBandMessage (+imageBase64)",
        desc: "Sends the bundled mini-app icon with the side question.",
        weight: "heavy",
        run: async ({ layla, signal, log }) => {
          const response = await fetch("./icon.png", { signal });
          assert(
            response.ok,
            `failed to download ./icon.png (${response.status} ${response.statusText})`,
          );
          const imageBytes = new Uint8Array(await response.arrayBuffer());
          assert(imageBytes.length > 0, "downloaded icon is empty");
          log(`source: ./icon.png (${imageBytes.length} bytes)`);

          const reply = await layla.contextual.sendOutOfBandMessage(
            "Describe the attached image in one short sentence.",
            {
              imageBase64: `data:image/png;base64,${toBase64(imageBytes)}`,
              signal,
            },
          );
          log(`Reply:
${reply}`);
          // Whether the description is accurate depends on the engine's vision
          // support; this check proves the image travels and a reply comes back.
          assert(reply.length > 0, "empty reply");
          return `reply: "${truncate(reply)}"`;
        },
      },
      {
        id: "contextual.sendOutOfBandMessage.abort",
        name: "sendOutOfBandMessage abort -> LaylaAbortError",
        desc: "Aborting an in-flight out-of-band message rejects with LaylaAbortError.",
        weight: "heavy",
        run: async ({ layla }) => {
          const ctrl = new AbortController();
          const pending = layla.contextual.sendOutOfBandMessage(
            "Abort me.",
            { signal: ctrl.signal },
          );
          setTimeout(() => ctrl.abort(), 5);
          let err: unknown;
          try {
            await pending;
          } catch (e) {
            err = e;
          }
          assert(err, "request resolved instead of aborting");
          assert(
            err instanceof LaylaAbortError,
            `expected LaylaAbortError, got ${String(err)}`,
          );
          return "rejected with LaylaAbortError";
        },
      },
    ],
  },
  {
    id: "concurrency",
    title: "Concurrency (per-lane serialisation)",
    blurb: "The behaviour introduced by the per-lane bridge change.",
    checks: [
      {
        id: "conc.crossLane",
        name: "cross-lane: fast db is not blocked by slow chat",
        desc: "Fires a slow chat stream and a db query together; the db call must finish first.",
        weight: "safe",
        run: async ({ layla }) => {
          const t0 = performance.now();
          let chatMs = 0;
          let dbMs = 0;
          const chat = layla.chat.completions
            .stream({
              model: "layla",
              messages: [{ role: "user", content: "Say several words please." }],
            })
            .finalContent()
            .then(() => {
              chatMs = performance.now() - t0;
            });
          const db = layla.db
            .executeSql("SELECT 1")
            .then(() => {
              dbMs = performance.now() - t0;
            });
          await Promise.all([chat, db]);
          assert(
            dbMs < chatMs,
            `db (${dbMs | 0}ms) did not finish before chat (${chatMs | 0}ms) — lanes may be serialised globally`,
          );
          return `db @${dbMs | 0}ms finished before chat @${chatMs | 0}ms (concurrent lanes)`;
        },
      },
      {
        id: "conc.fanOut",
        name: "multi-surface fan-out runs in parallel",
        desc: "Fires one read per surface at once; wall time should be well under their sum.",
        weight: "safe",
        run: async (ctx) => {
          const cid = await firstCharacterId(ctx);
          const { layla } = ctx;
          const jobs: Array<[string, Promise<unknown>]> = [
            ["engines", layla.chat.getInferenceEngines()],
            ["voices", layla.tts.getVoices()],
            ["persona", layla.personas.get(null)],
            ["memories", layla.memories.list(cid, 0, 3)],
            ["sentiment", layla.classifier.getSentiment("great")],
            ["decisionStatus", layla.classifier.decision.getStatus()],
            ["models", layla.images.getImageGenerationModels()],
            ["musicModels", layla.acestep.getModels()],
            ["context", layla.contextual.getExecutionContext()],
            ["sql", layla.db.executeSql("SELECT 1")],
          ];
          const t0 = performance.now();
          const settled = await Promise.allSettled(jobs.map(([, p]) => p));
          const wall = performance.now() - t0;
          const failed = settled
            .map((s, i) => [jobs[i][0], s] as const)
            .filter(([, s]) => s.status === "rejected");
          assert(
            failed.length === 0,
            `failed: ${failed
              .map(([name, s]) => `${name} (${String((s as PromiseRejectedResult).reason)})`)
              .join(", ")}`,
          );
          return `${jobs.length} surfaces resolved in ${wall | 0}ms wall time`;
        },
      },
      {
        id: "conc.sameLaneNoCrossTalk",
        name: "same-lane: two chats don't cross-talk",
        desc: "Two simultaneous chat generations each return their own answer.",
        weight: "safe",
        run: async ({ layla }) => {
          const a = layla.chat.completions
            .stream({
              model: "layla",
              messages: [{ role: "user", content: "ALPHA-marker" }],
            })
            .finalContent();
          const b = layla.chat.completions
            .stream({
              model: "layla",
              messages: [{ role: "user", content: "BETA-marker" }],
            })
            .finalContent();
          const [ra, rb] = await Promise.all([a, b]);
          // The mock echoes the prompt; on a real host we can only check that
          // both produced non-empty, distinct-enough answers.
          assert(ra.length > 0 && rb.length > 0, "one generation was empty");
          const mock = mockHandle();
          if (mock) {
            assert(
              ra.includes("ALPHA-marker") && rb.includes("BETA-marker"),
              `cross-talk: A="${truncate(ra, 40)}" B="${truncate(rb, 40)}"`,
            );
          }
          return `A: "${truncate(ra, 30)}" | B: "${truncate(rb, 30)}"`;
        },
      },
      {
        id: "conc.errorIsolation",
        name: "error isolation (requires host id-echo)",
        desc: "A failing request must not take down a concurrent healthy one.",
        weight: "safe",
        run: async ({ layla }) => {
          // Probe: a query the real host should reject (missing table). A valid
          // read runs alongside it. If the host echoes request ids, only the
          // bad query fails; the good one survives.
          let badFailed = false;
          const bad = layla.db
            .executeSql("SELECT * FROM __diagnostics_missing_table__")
            .then(
              () => undefined,
              () => {
                badFailed = true;
              },
            );
          let goodOk = false;
          let goodErr: unknown;
          const good = layla.tts.getVoices().then(
            () => {
              goodOk = true;
            },
            (e) => {
              goodErr = e;
            },
          );
          await Promise.all([bad, good]);
          if (!badFailed) {
            skip(
              "probe query did not raise an error here (expected under the browser mock or a lenient host)",
            );
          }
          assert(
            goodOk,
            `concurrent healthy request also failed (${String(
              goodErr,
            )}) — host is not attributing errors by id`,
          );
          return "bad request failed in isolation; concurrent request survived";
        },
      },
    ],
  },
  createImageGenTagGroup(skip),
  {
    id: "media",
    title: "Media & devices (heavy)",
    blurb: "TTS synthesis/playback, image and video generation, music generation and the raw Ace-Step passes, microphone, background audio. Not run by default.",
    checks: [
      {
        id: "tts.getVoices",
        name: "tts.getVoices",
        desc: "Lists installed TTS voices.",
        weight: "safe",
        run: async ({ layla }) => {
          const v = await layla.tts.getVoices();
          assert(Array.isArray(v), "expected an array");
          return `${v.length} voices`;
        },
      },
      {
        id: "tts.generateVoiceToFile",
        name: "tts.generateVoiceToFile",
        desc: "Synthesises audio without playback.",
        weight: "heavy",
        noTimeout: true,
        run: async ({ layla }) => {
          const r = await layla.tts.generateVoiceToFile(
            null,
            "Diagnostics voice test.",
            false,
          );
          const size =
            "audio_data_base64" in r
              ? r.audio_data_base64?.length
              : (r as { filename?: string }).filename;
          return `generated (${truncate(String(size))})`;
        },
      },
      {
        id: "tts.generateVoice",
        name: "tts.generateVoice + stopSpeaking",
        desc: "Plays synthesised audio, then stops it — and the in-flight generateVoice must settle too.",
        weight: "heavy",
        noTimeout: true,
        run: async ({ layla }) => {
          let settled = false;
          const speaking = layla.tts
            .generateVoice(null, "Diagnostics playback test.")
            .then(() => {
              settled = true;
            });
          await delay(300);
          await withTimeout(layla.tts.stopSpeaking(), 5_000, "stopSpeaking");
          // stopSpeaking must also terminate the in-flight generateVoice, not
          // just the host's audio. The host emits a single on_finished_speaking
          // with no correlatable id; if the bridge drops it, this promise never
          // resolves and the check would hang — so bound the wait and assert.
          await withTimeout(
            speaking,
            5_000,
            "generateVoice to settle after stopSpeaking",
          );
          assert(settled, "generateVoice did not settle after stopSpeaking");
          return "played, stopped, and generateVoice settled";
        },
      },
      {
        id: "images.getModels",
        name: "images.getImageGenerationModels",
        desc: "Lists image-generation models.",
        weight: "safe",
        run: async ({ layla }) => {
          const m = await layla.images.getImageGenerationModels();
          assert(Array.isArray(m), "expected an array");
          return `${m.length} models`;
        },
      },
      {
        id: "images.generate",
        name: "images.generateImage (+progress, settings)",
        desc: "Generates an image with the first listed model, overriding the settings it supports (size, steps, seed, negative prompt, scheduler, previews) plus one invalid and one unsupported setting, and checks the host used the valid ones and ignored the rest.",
        weight: "heavy",
        noTimeout: true,
        run: async ({ layla, mock, signal, log }) => {
          const models = await layla.images.getImageGenerationModels({ signal });
          const model = models.find((m) => m.capabilities && m.settings);
          let progress = 0;

          if (!model?.capabilities || !model.settings) {
            // A host without generation settings: the plain call still has to work.
            log(models.length ? "host lists no capabilities; generating without settings" : "no models listed");
            const src = await layla.images.generateImage(
              "a small friendly robot, test render",
              () => {
                progress += 1;
              },
              undefined,
              undefined,
              { signal },
            );
            return src
              ? `image (${src.length} chars), ${progress} progress events (no settings support)`
              : `no image returned, ${progress} progress events (no settings support)`;
          }

          const caps = model.capabilities;
          const saved = model.settings;
          log(`model: ${model.id}`);
          log(`capabilities: ${JSON.stringify(caps)}`);
          log(`saved settings: ${JSON.stringify(saved)}`);

          // Pick a size the model takes. With a free range, ask for a height off the
          // grid so the host's rounding is exercised too.
          let width: number | undefined;
          let height: number | undefined;
          let expectedHeight: number | undefined;
          if (caps.size_range) {
            const { min, step } = caps.size_range;
            width = min;
            height = min + step * 2 + Math.floor(step / 4);
            expectedHeight = min + step * 2;
          } else if (caps.size_presets.length > 0) {
            const smallest = [...caps.size_presets].sort((a, b) => a.width * a.height - b.width * b.height)[0];
            width = smallest.width;
            height = smallest.height;
            expectedHeight = smallest.height;
          }
          const steps = caps.steps && saved.steps !== null ? Math.min(saved.steps, 4) : undefined;
          const seed = 4242;
          const negativePrompt = caps.negative_prompt ? "blurry, low quality, text" : undefined;
          const scheduler = caps.scheduler ? ("euler_a" as const) : undefined;
          const showPreview = caps.preview ? true : undefined;
          // The host ignores invalid settings and ones the model does not honour,
          // keeping the saved value: send one of each and check they were dropped.
          const unsupported: [string, GenerateImageOptions, keyof LaylaImageGenSettings] | undefined =
            !caps.cfg ? ["cfg", { cfg: 3 }, "cfg"]
            : !caps.negative_prompt ? ["negativePrompt", { negativePrompt: "blurry" }, "negative_prompt"]
            : !caps.scheduler ? ["scheduler", { scheduler: "euler" }, "scheduler"]
            : !caps.use_gpu ? ["useGpu", { useGpu: true }, "use_gpu"]
            : !caps.preview ? ["showPreview", { showPreview: true }, "show_preview"]
            : undefined;
          const requested: GenerateImageOptions = {
            width, height, steps, seed, negativePrompt, scheduler, showPreview, upscale: false,
            denoiseStrength: 7, // invalid: must be 0 through 1
            ...unsupported?.[1],
          };
          log(`requested: ${JSON.stringify(requested)}`);

          const phases = new Set<string>();
          let previews = 0;
          const generated: GeneratedImageInfo[] = [];
          const src = await layla.images.generateImage(
            "a small friendly robot, test render",
            (status, step, totalSteps, details) => {
              progress += 1;
              if (details.phase) phases.add(details.phase);
              if (details.preview) previews += 1;
              if (progress <= 3 || step === totalSteps) {
                log(`progress: ${status} ${step}/${totalSteps} phase=${details.phase ?? "-"} ${details.phaseStep}/${details.phaseTotal}${details.preview ? " +preview" : ""}`);
              }
            },
            undefined,
            model.id,
            { ...requested, signal, onGenerated: (info) => generated.push(info) },
          );

          assert(typeof src === "string" && src.length > 0, "no image returned");
          if (!mock) {
            assert(/^data:image\/(png|jpeg);base64,.+/.test(src), "expected a PNG or JPEG base64 data URI");
          }
          const [info] = generated;
          assert(info, "onGenerated was not called: the host does not report the settings used");
          const reported = info.settings;
          log(`reported settings: ${JSON.stringify(reported)}`);
          assert(info.modelId === model.id, `reported model ${info.modelId}, expected ${model.id}`);
          assert(reported.seed === seed, `reported seed ${reported.seed}, expected ${seed}`);
          if (steps !== undefined) assert(reported.steps === steps, `reported steps ${reported.steps}, expected ${steps}`);
          if (width !== undefined) assert(reported.width === width, `reported width ${reported.width}, expected ${width}`);
          if (expectedHeight !== undefined) {
            assert(reported.height === expectedHeight, `reported height ${reported.height}, expected ${expectedHeight}`);
          }
          if (negativePrompt !== undefined) {
            assert(reported.negative_prompt === negativePrompt, "reported negative prompt does not match");
          }
          if (scheduler !== undefined) assert(reported.scheduler === scheduler, `reported scheduler ${reported.scheduler}`);
          assert(reported.upscale === false, "upscale was not turned off");
          if (showPreview && !mock) assert(previews > 0, "previews were requested but none arrived");
          // The mock applies every requested setting; only the host drops these.
          if (!mock) {
            assert(
              reported.denoise_strength === saved.denoise_strength,
              `invalid denoiseStrength 7 was not ignored (reported ${reported.denoise_strength})`,
            );
            if (unsupported) {
              assert(
                reported[unsupported[2]] === null,
                `unsupported ${unsupported[0]} was not ignored (reported ${String(reported[unsupported[2]])})`,
              );
            }
          }

          return [
            model.id,
            `${reported.width ?? "?"}x${reported.height ?? "?"}`,
            `steps ${reported.steps ?? "-"}`,
            `seed ${reported.seed}`,
            `image (${src.length} chars)`,
            `${progress} progress events`,
            phases.size ? `phases ${[...phases].join("/")}` : "no phases",
            showPreview ? `${previews} previews` : "previews unsupported",
            `ignored invalid denoiseStrength${unsupported ? ` and unsupported ${unsupported[0]}` : ""}`,
          ].join(", ");
        },
      },
      {
        id: "images.generate.referenceImages",
        name: "images.generateImage (+referenceImages)",
        desc: "Edits the bundled apple image with qwen-image-2.1-turbo-htp using native reference conditioning.",
        weight: "heavy",
        noTimeout: true,
        run: async ({ layla, mock, signal, log }) => {
          log(`model: ${REFERENCE_IMAGE_MODEL_ID}`);
          const models = await layla.images.getImageGenerationModels({ signal });
          if (!models.some((model) => model.id === REFERENCE_IMAGE_MODEL_ID)) {
            return skip(`Download ${REFERENCE_IMAGE_MODEL_ID} in Local Dream before running this check.`);
          }
          const reference = await appleDataUri(signal, log);
          let ticks = 0;
          let lastProgress = "";
          const src = await layla.images.generateImage(
            "Change the red apple into a green apple. Keep the blue mug, wooden table, lighting, and composition unchanged.",
            (status, step, totalSteps) => {
              ticks += 1;
              lastProgress = `${status} ${step}/${totalSteps}`;
            },
            undefined,
            REFERENCE_IMAGE_MODEL_ID,
            { referenceImages: [reference], signal },
          );
          assert(typeof src === "string" && src.length > 0, "reference edit returned no image");
          if (!mock) {
            assert(/^data:image\/[^;,]+;base64,.+/.test(src), "expected a base64 image data URI");
          }
          log(`result: image (${src.length} chars); ${ticks} progress events${lastProgress ? `; last: ${lastProgress}` : ""}`);
          return `${REFERENCE_IMAGE_MODEL_ID}; 1 reference, image (${src.length} chars), ${ticks} progress events`;
        },
      },
      {
        id: "neodragon.generateVideo",
        name: "neodragon.generateVideo (+progress)",
        desc: "Downloads the bundled mini-app icon and animates it with NeoDragon.",
        weight: "heavy",
        noTimeout: true,
        run: async ({ layla, signal, log }) => {
          const response = await fetch("./icon.png", { signal });
          assert(
            response.ok,
            `failed to download ./icon.png (${response.status} ${response.statusText})`,
          );
          const imageBytes = new Uint8Array(await response.arrayBuffer());
          assert(imageBytes.length > 0, "downloaded icon is empty");
          const imageDataUri = `data:image/png;base64,${toBase64(imageBytes)}`;
          log(`source: ./icon.png (${imageBytes.length} bytes)`);

          const ticks: NeoDragonProgress[] = [];
          const result = await layla.neodragon.generateVideo(
            imageDataUri,
            "Bring the butterfly icon gently to life with subtle wing movement and a slow camera push-in.",
            {
              // Native resolution keeps this already-heavy diagnostic as light
              // as possible while still running the complete video pipeline.
              upscale: false,
              signal,
              onProgress: (progress) => ticks.push(progress),
            },
          );

          assert(
            result.video_data_base64.startsWith("data:video/mp4;base64,"),
            "expected an MP4 data URI",
          );
          assert(result.width > 0 && result.height > 0, "invalid dimensions");
          assert(result.frame_count > 0, "invalid frame count");
          assert(result.fps > 0, "invalid FPS");
          assert(result.duration_ms > 0, "invalid duration");
          assert(
            result.generation_time_ms >= 0,
            "invalid generation time",
          );

          if (ticks.length > 0) {
            const stages = [...new Set(ticks.map((tick) => tick.stage))];
            log(`progress: ${ticks.length} events — ${stages.join(", ")}`);
            log(
              ticks
                .slice(0, 16)
                .map(
                  (tick) =>
                    `  ${tick.stage} ${tick.current}/${tick.total} — ${Math.round(tick.fraction * 100)}%`,
                )
                .join("\n"),
            );
          } else {
            log("progress: no optional progress events received");
          }

          return (
            `${result.width}x${result.height}, ${result.frame_count} frames ` +
            `@ ${result.fps} fps, ${result.duration_ms}ms, ` +
            `${ticks.length} progress events`
          );
        },
      },
      {
        id: "nightmareMobile.getModels",
        name: "nightmareMobile.getModels",
        desc: "Lists WAN video models with download state, limits and (once downloaded) saved settings.",
        weight: "safe",
        run: async ({ layla, signal, log }) => {
          const models = await layla.nightmareMobile.getModels({ signal });
          assert(Array.isArray(models), "expected an array");
          assert(models.every((model) => typeof model.id === "string" && typeof model.downloaded === "boolean"),
            "expected every model to have id and downloaded");
          log(models.map((model) => [
            `${model.id}: ${model.downloaded ? "downloaded" : "not downloaded"}`,
            `  limits: ${model.min_size}-${model.max_size}px step ${model.size_multiple}, max ${model.max_area}px, max_frames ${model.max_frames ?? "?"}, control ${model.control_frames ?? "?"}, preview ${model.preview ?? "?"}`,
            `  saved settings: ${model.settings === undefined ? "(not reported: older host)" : JSON.stringify(model.settings)}`,
          ].join("\n")).join("\n") || "No WAN models listed.");
          const selected = models.find((model) => model.id === WAN_VIDEO_MODEL_ID);
          if (selected?.downloaded && selected.settings !== undefined) {
            // A downloaded model on a current host reports its saved settings and preview support.
            assert(selected.settings !== null, `${WAN_VIDEO_MODEL_ID} is downloaded but reports no saved settings`);
            assert(typeof selected.preview === "boolean", `${WAN_VIDEO_MODEL_ID} is downloaded but reports no preview support`);
            assert(selected.max_frames === selected.trained_fps * selected.max_duration + 1, "unexpected max_frames");
          }
          const reported = selected?.settings === undefined ? "no settings (older host)" : "settings reported";
          return `${models.length} models; ${WAN_VIDEO_MODEL_ID}: ${selected?.downloaded ? "downloaded" : "not installed"}; ${reported}`;
        },
      },
      {
        id: "nightmareMobile.generateVideo",
        name: "nightmareMobile.generateVideo (+image, progress, settings)",
        desc: "Animates the bundled apple image with wan22_ti2v_turbo at 512x320, 25 frames, 24 fps. On current hosts it sends an off-grid height and frame count (to be rounded), a negative prompt, start image strength and previews, plus settings the model cannot use (to be ignored), and checks the settings reported back.",
        weight: "heavy",
        noTimeout: true,
        run: async ({ layla, mock, signal, log }) => {
          log(`model: ${WAN_VIDEO_MODEL_ID}`);
          const models = await layla.nightmareMobile.getModels({ signal });
          const model = models.find((entry) => entry.id === WAN_VIDEO_MODEL_ID && entry.downloaded);
          if (!model) {
            return skip(`Download ${WAN_VIDEO_MODEL_ID} in Nightmare Mobile before running this check.`);
          }
          const imageDataBase64 = await appleDataUri(signal, log);
          const ticks: NightmareMobileProgress[] = [];
          let previews = 0;
          // Older hosts report no settings, check nothing and reject the new options,
          // so they get the exact values only.
          const current = model.settings !== undefined;
          log(`saved settings: ${current ? JSON.stringify(model.settings) : "(not reported: older host)"}`);
          const showPreview = current && model.preview === true;
          const options: NightmareMobileGenerateVideoOptions = current
            ? {
                width: 512,
                // The host rounds these to 320 (size step 32) and 25 (4n + 1); the mock does not.
                height: mock ? 320 : 330,
                frames: mock ? 25 : 24,
                fps: 24,
                seed: 42,
                negativePrompt: "blurry, distorted",
                denoiseStrength: 0.8,
                showPreview: showPreview || undefined,
                // Settings wan22_ti2v_turbo cannot use: the host must ignore them.
                vaceStrength: model.control_frames ? undefined : 0.5,
                endImageDataBase64: model.end_image ? undefined : imageDataBase64,
              }
            : { width: 512, height: 320, frames: 25, fps: 24, seed: 42 };
          log(`request: ${JSON.stringify({ ...options, endImageDataBase64: options.endImageDataBase64 ? "(apple)" : undefined })}; bundled apple as start image`);
          const result = await layla.nightmareMobile.generateVideo(
            WAN_VIDEO_MODEL_ID,
            "The apple gently turns on the wooden table beside the blue mug, subtle natural motion, fixed camera.",
            {
              ...options,
              imageDataBase64, signal,
              onProgress: (progress) => {
                if (progress.preview) previews += 1;
                ticks.push({ ...progress, preview: progress.preview ? "(data URI)" : progress.preview });
              },
            },
          );
          assert(result.model_id === WAN_VIDEO_MODEL_ID, "unexpected WAN model in result");
          assert(result.video_data_base64.startsWith("data:video/mp4;base64,") && result.video_data_base64.length > "data:video/mp4;base64,".length,
            "expected a non-empty MP4 data URI");
          assert(result.width === 512 && result.height === 320, `unexpected video dimensions ${result.width}x${result.height}`);
          assert(result.frame_count === 25 && result.fps === 24, `unexpected frame count or FPS (${result.frame_count} @ ${result.fps})`);
          assert(typeof result.seed === "string" && result.seed === "42", "expected resolved seed string 42");
          assert(result.duration_ms > 0 && result.generation_time_ms >= 0, "invalid video timing metadata");
          assert(ticks.length > 0, "no WAN progress events received");
          log(`progress: ${ticks.length} events — ${[...new Set(ticks.map((tick) => tick.stage))].join(", ")}; ${previews} previews`);
          log(ticks.slice(0, 20).map((tick) => tick.stage === "sampling"
            ? `  sampling pass ${tick.pass}/${tick.total_passes}, step ${tick.step}/${tick.total_steps}${tick.preview ? " +preview" : ""}`
            : tick.stage === "encoding" ? `  encoding frame ${tick.frame}/${tick.total_frames}` : `  ${tick.stage}`).join("\n"));
          log(`result: ${result.width}x${result.height}, ${result.frame_count} frames @ ${result.fps} fps; seed ${result.seed}; ${result.duration_ms}ms; generated in ${result.generation_time_ms}ms`);

          let detail = "exact values (older host)";
          if (current) {
            const used = result.settings;
            assert(used, "the host listed saved settings but did not report the settings used");
            log(`reported settings: ${JSON.stringify(used)}`);
            assert(used.width === 512 && used.height === 320, `reported size ${used.width}x${used.height}, expected 512x320`);
            assert(used.frames === 25 && used.fps === 24, `reported ${used.frames} frames @ ${used.fps} fps, expected 25 @ 24`);
            assert(String(used.seed) === "42", `reported seed ${used.seed}`);
            assert(used.negative_prompt === "blurry, distorted", "reported negative prompt does not match");
            assert(used.denoise_strength === 0.8, `reported start image strength ${used.denoise_strength}`);
            if (showPreview) {
              assert(used.show_preview === true, "previews were requested but not turned on");
              if (!mock) assert(previews > 0, "previews were requested but none arrived");
            }
            // The mock applies every option; only the host ignores unusable ones.
            if (!mock && options.vaceStrength !== undefined) {
              assert(used.vace_strength === null, `vaceStrength on a non-control model was not ignored (${used.vace_strength})`);
            }
            detail = [
              "size and frames rounded",
              showPreview ? `${previews} previews` : "no preview support",
              options.vaceStrength !== undefined ? "vaceStrength ignored" : null,
              options.endImageDataBase64 ? "end image ignored" : null,
            ].filter(Boolean).join(", ");
          }
          return `${WAN_VIDEO_MODEL_ID}; ${result.width}x${result.height}, ${result.frame_count} frames @ ${result.fps} fps, ${ticks.length} progress events; ${detail}`;
        },
      },
      {
        id: "acestep.getModels",
        name: "acestep.getModels",
        desc: "Lists built-in and imported Ace-Step bundles with their local readiness.",
        weight: "safe",
        run: async (ctx) => {
          const models = await ctx.layla.acestep.getModels({
            signal: ctx.signal,
          });
          assert(Array.isArray(models), "expected an array");
          assert(
            models.every(
              (model) =>
                typeof model.modelId === "string" &&
                typeof model.ready_for_use === "boolean",
            ),
            "expected every model to have modelId and ready_for_use",
          );
          const ready = models.filter((model) => model.ready_for_use);
          ctx.shared.aceStepModelId = ready[0]?.modelId;
          return `${models.length} models, ${ready.length} ready${ready[0] ? `; selected ${ready[0].modelId}` : ""}`;
        },
      },
      {
        id: "acestep.generate",
        name: "acestep.generateMusic (+progress)",
        desc: "Generates music with Ace-Step end to end and receives progress callbacks carrying a whole-request fraction.",
        weight: "heavy",
        noTimeout: true,
        run: async (ctx) => {
          const ticks: AceStepProgress[] = [];
          const modelId = ctx.shared.aceStepModelId;
          ctx.log(
            modelId
              ? `model: ${modelId} (first ready model from acestep.getModels)`
              : "model: host-selected default (acestep.getModels was not run or found none ready)",
          );
          const src = await ctx.layla.acestep.generateMusic(
            "a short upbeat chiptune loop, test render",
            (progress, status, current, total) =>
              ticks.push({ progress, status, current, total }),
            undefined,
            undefined,
            { signal: ctx.signal, modelId },
          );
          assert(ticks.length > 0, "no progress events");
          // Unlike a raw pass, the one-call pipeline knows how its phases weigh
          // against each other, so every tick must carry a real fraction.
          const missing = ticks.filter(
            (t) => typeof t.progress !== "number" || Number.isNaN(t.progress),
          );
          assert(
            missing.length === 0,
            `generateMusic must report a 0..1 fraction, got ${missing.length} tick(s) without one`,
          );
          const phases = [...new Set(ticks.map((t) => t.status))];
          ctx.log(`phases: ${phases.join(", ")}`);
          ctx.log(
            ticks
              .slice(0, 12)
              .map(
                (t) =>
                  `  ${t.status} ${t.current}/${t.total} — ${Math.round((t.progress ?? 0) * 100)}%`,
              )
              .join("\n"),
          );
          const pct = Math.round((ticks[ticks.length - 1].progress ?? 0) * 100);
          return src
            ? `audio (${src.length} chars), ${ticks.length} progress events (last ${pct}%)`
            : `no audio returned, ${ticks.length} progress events (last ${pct}%)`;
        },
      },
      {
        id: "acestep.lm",
        name: "acestep.lm (raw LM pass)",
        desc: "Enriches a caption into metadata, lyrics and audio codes without rendering audio.",
        weight: "heavy",
        noTimeout: true,
        run: async (ctx) => {
          const probe = aceStepProgressProbe(ctx);
          const requests = await ctx.layla.acestep.lm(
            { caption: ACE_STEP_CAPTION, duration: 20, lm_batch_size: 2 },
            {
              modelId: ctx.shared.aceStepModelId,
              onProgress: probe.onProgress,
              signal: ctx.signal,
            },
          );
          assert(Array.isArray(requests), "expected an array of requests");
          assert(requests.length > 0, "expected at least one enriched request");
          const take = requests[0];
          assert(
            typeof take.caption === "string" && take.caption.length > 0,
            "the enriched request lost its caption",
          );
          ctx.shared.aceStepTake = take;
          ctx.log(`take 1: ${truncate(JSON.stringify(take), 400)}`);
          const detail = probe.verify();
          const lyrics = take.lyrics ? `${take.lyrics.length} chars` : "none";
          return `${requests.length} variant(s), lyrics ${lyrics}, codes ${take.audio_codes ? "yes" : "no"}, ${detail}`;
        },
      },
      {
        id: "acestep.synth",
        name: "acestep.synth (raw render)",
        desc: "Renders one request to audio and echoes back the resolved seed. Uses the LM check's take when it ran.",
        weight: "heavy",
        noTimeout: true,
        run: async (ctx) => {
          const seed = 12345;
          const base = ctx.shared.aceStepTake ?? {
            caption: ACE_STEP_CAPTION,
            duration: 20,
          };
          ctx.log(
            ctx.shared.aceStepTake
              ? "request: the enriched take from the LM check"
              : "request: a bare caption (the LM check did not run)",
          );
          const probe = aceStepProgressProbe(ctx);
          const result = await ctx.layla.acestep.synth(
            { ...base, seed },
            {
              modelId: ctx.shared.aceStepModelId,
              onProgress: probe.onProgress,
              signal: ctx.signal,
            },
          );
          assert(
            typeof result.audio_data_base64 === "string" &&
              result.audio_data_base64.startsWith("data:"),
            "expected audio as a data URI",
          );
          assert(
            result.sample_rate === 48000,
            `expected a 48000Hz render, got ${result.sample_rate}`,
          );
          assert(result.num_samples > 0, "expected a non-empty render");
          assert(
            result.duration_seconds > 0,
            "expected a positive duration_seconds",
          );
          assert(
            result.seed === seed,
            `expected the fixed seed ${seed} back, got ${result.seed}`,
          );
          assert(
            result.request?.caption === base.caption,
            "the rendered request lost its caption",
          );
          ctx.shared.aceStepAudio = result.audio_data_base64;
          const detail = probe.verify();
          return `${result.duration_seconds}s @ ${result.sample_rate}Hz, ${result.num_samples} samples, seed ${result.seed}, ${detail}`;
        },
      },
      {
        id: "acestep.understand",
        name: "acestep.understand (+latents)",
        desc: "Analyses a track back into a request, and returns the latents so a later pass can skip the VAE encode.",
        weight: "heavy",
        noTimeout: true,
        run: async (ctx) => {
          const probe = aceStepProgressProbe(ctx);
          const result = await ctx.layla.acestep.understand(
            { audioBase64: aceStepSourceAudio(ctx) },
            {
              modelId: ctx.shared.aceStepModelId,
              returnLatents: true,
              onProgress: probe.onProgress,
              signal: ctx.signal,
            },
          );
          assert(result.request != null, "expected an analysed request");
          assert(
            typeof result.request.caption === "string" &&
              result.request.caption.length > 0,
            "expected a caption describing the track",
          );
          assert(
            result.duration_seconds > 0,
            "expected a positive duration_seconds",
          );
          assert(
            typeof result.latents_base64 === "string" &&
              result.latents_base64.length > 0,
            "returnLatents was set on an audio source, so latents were expected",
          );
          assert(
            result.latent_frames > 0,
            "expected a positive latent_frames alongside the latents",
          );
          ctx.shared.aceStepLatents = result.latents_base64;
          ctx.log(`caption: ${truncate(result.request.caption, 200)}`);
          ctx.log(`request: ${truncate(JSON.stringify(result.request), 400)}`);
          const detail = probe.verify();
          return `"${truncate(result.request.caption, 48)}", ${result.latent_frames} latent frames, ${result.duration_seconds}s, ${detail}`;
        },
      },
      {
        id: "acestep.understandFromLatents",
        name: "acestep.understand (from latents)",
        desc: "Re-analyses from cached latents, skipping the VAE encode. The latents must not be echoed back.",
        weight: "heavy",
        noTimeout: true,
        run: async (ctx) => {
          const latents =
            ctx.shared.aceStepLatents ??
            skip("run the understand check first to cache latents");
          const probe = aceStepProgressProbe(ctx);
          const result = await ctx.layla.acestep.understand(
            { latentsBase64: latents },
            {
              modelId: ctx.shared.aceStepModelId,
              // Deliberately set: it must be ignored when latents were the
              // source, since the bytes would be the ones just passed in.
              returnLatents: true,
              onProgress: probe.onProgress,
              signal: ctx.signal,
            },
          );
          assert(
            typeof result.request?.caption === "string" &&
              result.request.caption.length > 0,
            "expected a caption describing the track",
          );
          assert(
            result.latents_base64 === null,
            "returnLatents must be ignored when the source was latents",
          );
          assert(
            result.latent_frames === 0,
            `expected latent_frames 0 when no latents are returned, got ${result.latent_frames}`,
          );
          ctx.log(`caption: ${truncate(result.request.caption, 200)}`);
          const detail = probe.verify();
          return `"${truncate(result.request.caption, 48)}", no latents echoed, ${detail}`;
        },
      },
      {
        id: "acestep.vaeRoundTrip",
        name: "acestep.vaeEncode + vaeDecode",
        desc: "Encodes a track to latents and decodes them back, checking each direction reports itself and nulls the other side.",
        weight: "heavy",
        noTimeout: true,
        run: async (ctx) => {
          const encodeProbe = aceStepProgressProbe(ctx);
          const encoded = await ctx.layla.acestep.vaeEncode(
            aceStepSourceAudio(ctx),
            {
              modelId: ctx.shared.aceStepModelId,
              onProgress: encodeProbe.onProgress,
              signal: ctx.signal,
            },
          );
          assert(
            encoded.direction === "encode",
            `expected direction 'encode', got '${encoded.direction}'`,
          );
          assert(
            typeof encoded.latents_base64 === "string" &&
              encoded.latents_base64.length > 0,
            "expected latents from the encode direction",
          );
          assert(
            (encoded.latent_frames ?? 0) > 0,
            "expected a positive latent_frames on encode",
          );
          assert(
            encoded.audio_data_base64 === null && encoded.num_samples === null,
            "the decode side of the result must be null on an encode",
          );
          ctx.log(
            `encode: ${encoded.latent_frames} frames, ${encoded.duration_seconds}s`,
          );
          const encodeDetail = encodeProbe.verify();

          const decodeProbe = aceStepProgressProbe(ctx);
          const decoded = await ctx.layla.acestep.vaeDecode(
            encoded.latents_base64,
            {
              modelId: ctx.shared.aceStepModelId,
              request: { output_format: "wav24" },
              onProgress: decodeProbe.onProgress,
              signal: ctx.signal,
            },
          );
          assert(
            decoded.direction === "decode",
            `expected direction 'decode', got '${decoded.direction}'`,
          );
          assert(
            typeof decoded.audio_data_base64 === "string" &&
              decoded.audio_data_base64.startsWith("data:"),
            "expected audio as a data URI from the decode direction",
          );
          assert(
            (decoded.num_samples ?? 0) > 0,
            "expected a positive num_samples on decode",
          );
          assert(
            decoded.latents_base64 === null && decoded.latent_frames === null,
            "the encode side of the result must be null on a decode",
          );
          assert(
            decoded.sample_rate === 48000,
            `expected a 48000Hz decode, got ${decoded.sample_rate}`,
          );
          ctx.log(
            `decode: ${decoded.num_samples} samples, ${decoded.duration_seconds}s`,
          );
          const decodeDetail = decodeProbe.verify();

          return `encode ${encoded.latent_frames} frames (${encodeDetail}) -> decode ${decoded.num_samples} samples (${decodeDetail})`;
        },
      },
      {
        id: "stt.listen",
        name: "stt.startListening + speechRecognized + stopListening",
        desc: "Opens the mic; in the mock a synthetic transcript arrives.",
        weight: "heavy",
        run: async ({ layla, mock }) => {
          const recognised = waitForEvent<unknown>(
            (fire) => {
              const l = (data: unknown) => fire(data);
              layla.stt.on("speechRecognized", l);
              return () => layla.stt.off("speechRecognized", l);
            },
            mock ? 3000 : 6000,
            "speechRecognized",
          );
          await layla.stt.startListening();
          try {
            const data = await recognised;
            return `recognised: ${truncate(JSON.stringify(data))}`;
          } catch (e) {
            if (mock) throw e;
            return "listening started (no speech captured — say something to verify)";
          } finally {
            await layla.stt.stopListening().catch(() => undefined);
          }
        },
      },
      {
        id: "backgroundAudio.player",
        name: "backgroundAudio start/status/pause/resume/skip/stop",
        desc: "Drives the player and waits for a status event.",
        weight: "heavy",
        run: async ({ layla }) => {
          const status = waitForEvent<unknown>(
            (fire) => {
              const l = (data: unknown) => fire(data);
              layla.backgroundAudio.on("status", l);
              return () => layla.backgroundAudio.off("status", l);
            },
            6000,
            "background audio status",
          );
          await layla.backgroundAudio.start(
            ["diagnostics-track-1.mp3", "diagnostics-track-2.mp3"],
            { title: "Diagnostics", artist: "Layla SDK" },
          );
          await status;
          await layla.backgroundAudio.pause();
          await layla.backgroundAudio.resume();
          await layla.backgroundAudio.skip(1);
          await layla.backgroundAudio.stop();
          return "player driven through pause/resume/skip/stop";
        },
      },
    ],
  },
];

/* ---- UI --------------------------------------------------------------- */

const STATUS_LABEL: Record<Status, string> = {
  idle: "—",
  running: "running",
  pass: "pass",
  fail: "fail",
  skip: "skip",
};

export default function App() {
  const [results, setResults] = useState<Record<string, Result>>({});
  const [includeHeavy, setIncludeHeavy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(
    null,
  );
  const abortRef = useRef<AbortController | null>(null);

  // The dev mock installs asynchronously (dynamic import in main.tsx), so
  // re-check the environment briefly after mount instead of once at render.
  const detectEnv = () => {
    if (mockHandle()) return { label: "Browser mock", tone: "mock" as const };
    if (hasBridge())
      return { label: "Native host bridge", tone: "host" as const };
    return { label: "No bridge detected", tone: "none" as const };
  };
  const [env, setEnv] = useState(detectEnv);
  useEffect(() => {
    if (env.tone !== "none") return;
    let tries = 0;
    const t = setInterval(() => {
      const next = detectEnv();
      tries += 1;
      if (next.tone !== "none" || tries > 20) {
        setEnv(next);
        clearInterval(t);
      }
    }, 100);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const allChecks = useMemo(() => groups.flatMap((g) => g.checks), []);

  const counts = useMemo(() => {
    const c = { pass: 0, fail: 0, skip: 0, run: 0 };
    for (const check of allChecks) {
      const s = results[check.id]?.status;
      if (s === "pass") c.pass += 1;
      else if (s === "fail") c.fail += 1;
      else if (s === "skip") c.skip += 1;
      if (s && s !== "idle") c.run += 1;
    }
    return c;
  }, [results, allChecks]);

  async function runWithCtx(
    check: Check,
    ctx: SharedCheckCtx,
  ): Promise<Result> {
    setResults((r) => ({ ...r, [check.id]: { status: "running" } }));
    const t0 = performance.now();
    const logLines: string[] = [];
    const checkCtx: CheckCtx = {
      ...ctx,
      log: (text) => logLines.push(text),
    };
    try {
      const work = check.noTimeout
        ? check.run(checkCtx)
        : withTimeout(check.run(checkCtx), 45_000, check.name);
      // Race against the stop signal so a stopped check releases the runner
      // immediately, even if its underlying SDK call keeps settling in the
      // background.
      const detail = await abortable(work, ctx.signal);
      const res: Result = {
        status: "pass",
        ms: performance.now() - t0,
        detail,
        log: logLines.length > 0 ? logLines.join("\n\n") : detail,
      };
      setResults((r) => ({ ...r, [check.id]: res }));
      return res;
    } catch (e) {
      if (e instanceof StopError) {
        // Not a failure — the user stopped the run. Leave the check un-run so
        // it reads as idle and can be run again.
        const res: Result = {
          status: "idle",
          log: [...logLines, "Stopped by user."].join("\n\n"),
        };
        setResults((r) => ({ ...r, [check.id]: res }));
        return res;
      }
      const isSkip = e instanceof SkipError;
      const detail = e instanceof Error ? e.message : String(e);
      const diagnostic = e instanceof Error ? (e.stack ?? e.message) : String(e);
      const res: Result = {
        status: isSkip ? "skip" : "fail",
        ms: performance.now() - t0,
        detail,
        log: [
          ...logLines,
          `${isSkip ? "Skipped" : "Error"}:\n${diagnostic}`,
        ].join("\n\n"),
      };
      setResults((r) => ({ ...r, [check.id]: res }));
      return res;
    }
  }

  async function runMany(checks: Check[]) {
    if (checks.length === 0 || busy) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    setProgress({ done: 0, total: checks.length });
    // Shared context so e.g. a character list fetched once is reused, but each
    // check still runs sequentially for a stable, readable report.
    const ctx: SharedCheckCtx = {
      layla,
      mock: mockHandle(),
      sessionId,
      shared: {},
      signal: controller.signal,
    };
    try {
      for (let i = 0; i < checks.length; i += 1) {
        if (controller.signal.aborted) break;
        await runWithCtx(checks[i], ctx);
        setProgress({ done: i + 1, total: checks.length });
      }
    } finally {
      setBusy(false);
      setProgress(null);
      abortRef.current = null;
    }
  }

  const runOne = (check: Check) => runMany([check]);

  const stop = () => abortRef.current?.abort();

  const runAll = () =>
    runMany(allChecks.filter((c) => includeHeavy || c.weight !== "heavy"));

  const runFailures = () =>
    runMany(
      allChecks.filter((c) => {
        const s = results[c.id]?.status;
        return s === "fail" && (includeHeavy || c.weight !== "heavy");
      }),
    );

  return (
    <div className="diag">
      <header className="diag-header">
        <h1>Layla SDK Diagnostics</h1>
        <p className="diag-sub">
          Exercises every SDK endpoint and the per-lane concurrency behaviour.
          Runs against the browser mock in dev, or the real host when copied in.
        </p>
        <div className="diag-toolbar">
          <span className={`env env-${env.tone}`}>{env.label}</span>
          <button disabled={busy} onClick={runAll}>
            Run all
          </button>
          <button
            disabled={busy || counts.fail === 0}
            onClick={runFailures}
          >
            Rerun failures
          </button>
          {busy && (
            <button className="stop-btn" onClick={stop}>
              Stop
            </button>
          )}
          <label className="heavy-toggle">
            <input
              type="checkbox"
              checked={includeHeavy}
              onChange={(e) => setIncludeHeavy(e.target.checked)}
            />
            include heavy (chat / audio / image & video gen / mic)
          </label>
          <span className="tally">
            <b className="ok">{counts.pass}</b> pass ·{" "}
            <b className="bad">{counts.fail}</b> fail ·{" "}
            <b className="warn">{counts.skip}</b> skip · {counts.run}/
            {allChecks.length} run
          </span>
        </div>
        {busy && progress && (
          <div className="diag-progress" role="status" aria-live="polite">
            <div className="diag-progress-track">
              <div
                className="diag-progress-fill"
                style={{
                  width: `${
                    progress.total ? (progress.done / progress.total) * 100 : 0
                  }%`,
                }}
              />
            </div>
            <span className="diag-progress-label">
              Running… {progress.done}/{progress.total}
            </span>
          </div>
        )}
      </header>

      {groups.map((group) => (
        <section key={group.id} className="group">
          <div className="group-head">
            <h2>{group.title}</h2>
            <p className="group-blurb">{group.blurb}</p>
            <button
              className="group-run"
              disabled={busy}
              onClick={() =>
                runMany(
                  group.checks.filter(
                    (c) => includeHeavy || c.weight !== "heavy",
                  ),
                )
              }
            >
              Run group
            </button>
          </div>
          <ul className="checks">
            {group.checks.map((check) => {
              const res = results[check.id] ?? { status: "idle" as Status };
              return (
                <li key={check.id} className={`check status-${res.status}`}>
                  <span className={`dot dot-${res.status}`} />
                  <div className="check-body">
                    <div className="check-title">
                      <code>{check.name}</code>
                      {check.weight === "heavy" && (
                        <span className="badge">heavy</span>
                      )}
                      <span className={`state state-${res.status}`}>
                        {STATUS_LABEL[res.status]}
                        {res.ms != null && res.status !== "running"
                          ? ` · ${res.ms | 0}ms`
                          : ""}
                      </span>
                    </div>
                    <div className="check-desc">{check.desc}</div>
                    {res.detail && (
                      <div className="check-detail">{res.detail}</div>
                    )}
                    <details className="check-log">
                      <summary>Log</summary>
                      <pre>{res.log || "No log output yet."}</pre>
                    </details>
                  </div>
                  <button
                    className="check-run"
                    disabled={busy || res.status === "running"}
                    onClick={() => void runOne(check)}
                  >
                    Run
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <footer className="diag-footer">
        Uses the sibling SDK at <code>../../../src/index</code>. Build with{" "}
        <code>npm run build</code> for a single-file <code>dist/index.html</code>{" "}
        to copy to the host.
      </footer>
    </div>
  );
}
