import { LaylaAbortError } from '../errors';
import type { LaylaApiEvent, LaylaApiRequest } from '../interface';
import { type BridgeSink, LaylaBridge } from '../internal/bridge';
import { Deferred } from '../internal/deferred';
import { oneShot, type RequestOptions } from '../internal/one-shot';
import type {
  LaylaApiNightmareMobileGenerateVideo,
  LaylaApiEvent_onNightmareMobileGenerateVideoResponse,
  LaylaApiEvent_onNightmareMobileGetModelsResponse,
} from '../protocol';
import type { LaylaApiEvent_onNightmareMobileGenerateVideoProgress } from '../typescript-protocol';

/** One catalog model, its download state, limits and (once downloaded) saved settings. */
export type NightmareMobileModel = LaylaApiEvent_onNightmareMobileGetModelsResponse['data'][number];
export type NightmareMobileProgress = LaylaApiEvent_onNightmareMobileGenerateVideoProgress['data'];
export type NightmareMobileProgressListener = (progress: NightmareMobileProgress) => void;
export type NightmareMobileGenerateVideoResult =
  LaylaApiEvent_onNightmareMobileGenerateVideoResponse['data'];

type VideoData = LaylaApiNightmareMobileGenerateVideo['data'];

/**
 * Supplied values override the model's saved Nightmare Mobile settings for this
 * run only; omitted values use the saved ones. A value that is invalid, outside
 * the model's limits (see {@link NightmareMobileModel}) or that the model cannot
 * use is ignored and the saved value used instead; the result's `settings` show
 * what was used. Older Layla builds reject `null` values and the
 * `vaceStrength`/`showPreview` options, and pass other values unchecked.
 */
export interface NightmareMobileGenerateVideoOptions extends RequestOptions {
  negativePrompt?: VideoData['negative_prompt'];
  /** From `min_size` through `max_size`, rounded to `size_multiple`; one side alone is fitted within `max_area`. */
  width?: VideoData['width'];
  height?: VideoData['height'];
  /** 1 through `max_frames`, rounded to 4n + 1. */
  frames?: VideoData['frames'];
  /** 1 through 60. */
  fps?: VideoData['fps'];
  /** -1 for random. Use a decimal string for seeds beyond JavaScript's safe integer range. */
  seed?: VideoData['seed'];
  /** Base64 image data URI; omit to use the saved start image. Ignored by text-only models. */
  imageDataBase64?: VideoData['image_data_base64'];
  /** Base64 image data URI; omit to use the saved end image. Ignored by models without end images. */
  endImageDataBase64?: VideoData['end_image_data_base64'];
  /** 0 through 1: how far the video may move away from the start image. */
  denoiseStrength?: VideoData['denoise_strength'];
  /** Control strength, 0 or above; models with `control_frames` only. */
  vaceStrength?: VideoData['vace_strength'];
  /** Receive preview frames as data URIs in `onProgress`; models with `preview` only. Slows sampling. */
  showPreview?: VideoData['show_preview'];
  onProgress?: NightmareMobileProgressListener;
}

class NightmareMobileSink implements BridgeSink {
  private closed = false;
  private readonly deferred = new Deferred<NightmareMobileGenerateVideoResult>();

  constructor(private readonly onProgress?: NightmareMobileProgressListener) {
    this.deferred.promise.catch(() => undefined);
  }

  get promise(): Promise<NightmareMobileGenerateVideoResult> {
    return this.deferred.promise;
  }

  accept(event: LaylaApiEvent): boolean {
    if (event.event === 'on_nightmaremobile_generate_video_progress') {
      if (!this.closed) {
        try {
          this.onProgress?.({ ...event.data });
        } catch {
          // Consumer progress callbacks do not terminate generation.
        }
      }
      return false;
    }
    if (event.event !== 'on_nightmaremobile_generate_video_response') return false;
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
    return null; // The host protocol has no WAN cancellation command.
  }

  abort(): void {
    if (this.closed) return;
    this.fail(new LaylaAbortError());
    LaylaBridge.shared().cancel(this);
  }
}

/** Nightmare Mobile WAN model discovery and text/image-to-video generation. */
export class NightmareMobile {
  /**
   * Includes models not yet downloaded. The limits are the ones generateVideo
   * applies; current hosts also report `max_frames`, `control_frames`,
   * `preview` and the saved `settings` (null until a model is downloaded).
   */
  getModels(options: RequestOptions = {}): Promise<NightmareMobileModel[]> {
    return oneShot<NightmareMobileModel[]>(
      { cmd: 'nightmaremobile_get_models', data: null },
      'on_nightmaremobile_get_models_response',
      (event) => (event as LaylaApiEvent_onNightmareMobileGetModelsResponse).data,
      options.signal,
    );
  }

  /**
   * Generate an MP4 using a downloaded model's saved Nightmare Mobile settings,
   * overridden by the supplied options for this run only; the saved settings
   * are not changed. LoRAs and sampling always come from the saved settings.
   * Invalid or unusable options are ignored rather than rejected (see
   * {@link NightmareMobileGenerateVideoOptions}). The result includes a
   * ready-to-use MP4 data URI, a string seed and, on current hosts, the
   * `settings` used. Aborting rejects locally; native generation continues
   * until its terminal event.
   */
  generateVideo(
    modelId: string,
    prompt: string,
    options: NightmareMobileGenerateVideoOptions = {},
  ): Promise<NightmareMobileGenerateVideoResult> {
    const sink = new NightmareMobileSink(options.onProgress);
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
        cmd: 'nightmaremobile_generate_video',
        data: {
          model_id: modelId,
          prompt,
          negative_prompt: options.negativePrompt,
          width: options.width,
          height: options.height,
          frames: options.frames,
          fps: options.fps,
          seed: options.seed,
          image_data_base64: options.imageDataBase64,
          end_image_data_base64: options.endImageDataBase64,
          denoise_strength: options.denoiseStrength,
          vace_strength: options.vaceStrength,
          show_preview: options.showPreview,
        },
      },
      sink,
      laneKey: 'nightmaremobile',
    });
    return sink.promise;
  }
}
