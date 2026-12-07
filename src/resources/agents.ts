import { LaylaAbortError, LaylaError } from '../errors';
import type { LaylaApiEvent, LaylaApiRequest } from '../interface';
import { type BridgeSink, LaylaBridge } from '../internal/bridge';
import { Deferred } from '../internal/deferred';
import type { RequestOptions } from '../internal/one-shot';
import type { LaylaApiEvent_onRunAgentResponse } from '../protocol';
import type { LaylaApiEvent_onRunAgentProgress } from '../typescript-protocol';

/** A whole agent definition, in the format Layla's Agents app exports. */
export type AgentDefinition = Record<string, unknown>;
/** What a finished run produced. A run whose tool failed still ends here, with `error` set. */
export type AgentRunResult = LaylaApiEvent_onRunAgentResponse['data'];
/** One step of a running agent: it started, or a tool started, reported a status line, or finished. */
export type AgentRunProgress = LaylaApiEvent_onRunAgentProgress['data'];
export type AgentRunProgressListener = (progress: AgentRunProgress) => void;

export interface RunAgentOptions extends RequestOptions {
  /** The text the agent's first tool reads as its input. */
  input?: string;
  /**
   * Arguments of the agent's tools, by name, as a model would supply them in a
   * tool call. Required by an agent that lets the AI choose a tool's inputs,
   * since there is no model to ask.
   */
  params?: Record<string, unknown>;
  /** Called as the agent starts and as each tool starts, reports status and finishes. */
  onProgress?: AgentRunProgressListener;
}

class AgentRunSink implements BridgeSink {
  private closed = false;
  private readonly deferred = new Deferred<AgentRunResult>();

  constructor(private readonly onProgress?: AgentRunProgressListener) {
    this.deferred.promise.catch(() => undefined);
  }

  get promise(): Promise<AgentRunResult> {
    return this.deferred.promise;
  }

  accept(event: LaylaApiEvent): boolean {
    if (event.event === 'on_run_agent_progress') {
      if (!this.closed) {
        try {
          this.onProgress?.({ ...event.data });
        } catch {
          // Consumer progress callbacks do not stop the run.
        }
      }
      return false;
    }
    if (event.event !== 'on_run_agent_response') return false;
    if (!this.closed) {
      this.closed = true;
      this.deferred.resolve(event.data);
    }
    // A late terminal response after local cancellation still releases the lane.
    return true;
  }

  fail(error: Error): void {
    if (this.closed) return;
    this.closed = true;
    this.deferred.reject(error);
  }

  isClosed(): boolean {
    return this.closed;
  }

  cancelMessage(): LaylaApiRequest | null {
    return null; // The host has no command to stop one run; it stops when the mini-app closes.
  }

  abort(): void {
    if (this.closed) return;
    this.fail(new LaylaAbortError());
    LaylaBridge.shared().cancel(this);
  }
}

/** Run Layla's agents on the host, with the host's tools, browser and files. */
export class Agents {
  /**
   * Run an agent and resolve with what it produced. Pass the id of an agent
   * saved in Layla (or one of its built-in agents), or a whole agent
   * definition as the Agents app exports it. The agent's triggers play no
   * part: this call is what runs it.
   *
   * A run whose tool failed still resolves, with `error` set and `output`
   * holding what the failing step reported. The promise rejects when the agent
   * cannot be started, needs a model, was stopped or refused on the host, or
   * the host cannot run agents. The host may ask the user before each run.
   *
   * Runs are queued and go one at a time. Aborting rejects locally; the run
   * itself continues on the host until it ends or the mini-app closes, and the
   * next queued run waits for it.
   */
  run(agent: string | AgentDefinition, options: RunAgentOptions = {}): Promise<AgentRunResult> {
    let target: { agent_id: string } | { agent: AgentDefinition };
    if (typeof agent === 'string') {
      if (!agent.trim()) return Promise.reject(new LaylaError('An agent id must not be empty'));
      target = { agent_id: agent };
    } else if (agent && typeof agent === 'object' && !Array.isArray(agent)) {
      target = { agent };
    } else {
      return Promise.reject(new LaylaError('Pass an agent id or an agent definition object'));
    }

    const sink = new AgentRunSink(options.onProgress);
    const onAbort = () => sink.abort();
    const cleanup = () => options.signal?.removeEventListener('abort', onAbort);
    void sink.promise.then(cleanup, cleanup);
    if (options.signal?.aborted) {
      queueMicrotask(onAbort);
      return sink.promise;
    }
    options.signal?.addEventListener('abort', onAbort, { once: true });
    LaylaBridge.shared().enqueue({
      message: {
        cmd: 'run_agent',
        data: { ...target, input: options.input, params: options.params },
      },
      sink,
      laneKey: 'run_agent',
    });
    return sink.promise;
  }
}
