/**
 * Progress update for a `generate_image` request. The host can emit multiple progress events during the image generation process, providing updates on the current status and progress of the generation.
 */
export interface LaylaApiEvent_onGenerateImageProgress {
  event: 'on_generate_image_progress';
  data: {
    status: string; // e.g., "Generating image...", "Refining details...", etc.
    steps: number; // current step number
    total_steps: number; // total number of steps for the generation process
    /** Phased engines name the running phase; null otherwise. Absent from older hosts. */
    phase?: 'preparing' | 'sampling' | 'upscaling' | 'refining' | 'decoding' | null;
    /** Count within the phase; 0/0 when the phase has no counter. */
    phase_step?: number;
    phase_total?: number;
    /** Preview of the image so far as a data URI, when `show_preview` is on. */
    preview?: string | null;
  };
}

/**
 * Progress update for a `neodragon_generate_video` request. NeoDragon reports
 * milestones within the current engine stage; `fraction` is `current / total`,
 * clamped to 0..1, and is not a wall-clock time estimate.
 */
export interface LaylaApiEvent_onNeodragonGenerateVideoProgress {
  event: 'on_neodragon_generate_video_progress';
  data: {
    stage: string; // e.g. "loading", "text", "sampling", "decoding"
    current: number;
    total: number;
    fraction: number;
  };
}

/**
 * Nightmare Mobile progress within the current phase. Sampling steps restart
 * for each expert pass; encoding reports frames. Other stages are indeterminate.
 * With `show_preview`, sampling events carry each new preview frame as a data
 * URI; local filesystem paths are never sent across the bridge.
 */
export interface LaylaApiEvent_onNightmareMobileGenerateVideoProgress {
  event: 'on_nightmaremobile_generate_video_progress';
  data: {
    stage: 'loading' | 'preparing' | 'sampling' | 'decoding' | 'encoding' | 'saving';
    /** 1-based sampling pass and total expert passes. */
    pass?: number;
    total_passes?: number;
    step?: number;
    total_steps?: number;
    frame?: number;
    total_frames?: number;
    /** The latest preview frame as a data URI, on sampling events when `show_preview` is on and a new one is ready. */
    preview?: string | null;
  };
}

/** A streamed token. `msg` is the full snapshot, `delta` is new. */
export interface LaylaApiEvent_onMsg {
  event: 'on_message';
  data: { msg: string; delta: string };
}

/**
 * Progress update for any ACE-Step request — the one-call `ace_step_generate`
 * and the raw `ace_step_lm` / `ace_step_synth` / `ace_step_understand` /
 * `ace_step_vae` passes alike. The host emits one of these per pipeline phase
 * and, inside the long phases, once per unit of work.
 *
 * `status` names the phase; `current`/`total` describe the position inside it
 * and restart whenever `status` changes. `total <= 1` marks a one-shot phase
 * with no meaningful fraction, where `current === total` means it finished.
 *
 * `progress` is the fraction of the WHOLE request: 0..1, monotonic, and the
 * right thing to drive a single bar from. It is only available where the host
 * can weigh the phases against each other, which it can for `ace_step_generate`
 * because that runs a fixed LM -> synth pipeline. Each raw command is a single
 * pass with no defined share of a larger whole, so they report `progress: null`
 * and a caller wanting a bar there should derive one from `current`/`total`.
 */
export interface LaylaApiEvent_onAceStepGenerateProgress {
  event: 'on_ace_step_generate_progress';
  data: {
    progress: number | null; // 0..1 across the whole request; null when undefined for this command
    status: string; // phase label, e.g. "Loading models", "Generating music", "Decoding audio"
    current: number; // position within the current phase
    total: number; // units in the current phase (<= 1 when indeterminate)
  };
}

/**
 * Progress of a `run_agent` request: one event as the agent starts, and one each time a tool
 * starts, reports a status line, or finishes. `status` is always readable text for the step.
 */
export interface LaylaApiEvent_onRunAgentProgress {
  event: 'on_run_agent_progress';
  data: {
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
}

export type TypescriptApiEvent =
  | LaylaApiEvent_onMsg
  | LaylaApiEvent_onGenerateImageProgress
  | LaylaApiEvent_onNeodragonGenerateVideoProgress
  | LaylaApiEvent_onNightmareMobileGenerateVideoProgress
  | LaylaApiEvent_onAceStepGenerateProgress
  | LaylaApiEvent_onRunAgentProgress;

export const isTypescriptApiEvent = (event: { event: string }): event is TypescriptApiEvent =>
  event.event === 'on_message' ||
  event.event === 'on_run_agent_progress' ||
  event.event === 'on_generate_image_progress' ||
  event.event === 'on_neodragon_generate_video_progress' ||
  event.event === 'on_nightmaremobile_generate_video_progress' ||
  event.event === 'on_ace_step_generate_progress';
