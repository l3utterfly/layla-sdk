/**
 * resources/memories.ts
 * ---------------------
 * Memory CRUD-ish helpers backed by the host's memory protocol endpoints.
 */

import type { LaylaApiEvent } from '../interface';
import type {
  LaylaApiEvent_onCreateOrUpdateMemoriesResponse,
  LaylaApiEvent_onDeleteMemoriesResponse,
  LaylaApiEvent_onGetMemoriesResponse,
  LaylaApiEvent_onGetTopMemoriesResponse,
  LaylaMemory,
} from '../protocol';
import { oneShot, type RequestOptions } from '../internal/one-shot';

export interface MemoryListOptions extends RequestOptions {
  /** Only return memories created after this timestamp. */
  minTimestamp?: number;
  /** Only return memories created before this timestamp. */
  maxTimestamp?: number;
}

export class Memories {
  /**
   * Ask the native host for memories attached to a character.
   * Results are returned newest first.
   */
  list(
    characterId: string,
    offset = 0,
    range = 10,
    options: MemoryListOptions = {},
  ): Promise<LaylaMemory[]> {
    const { minTimestamp, maxTimestamp, signal } = options;

    return oneShot<LaylaMemory[]>(
      {
        cmd: 'get_memories',
        data: {
          character_id: characterId,
          offset,
          limit: range,
          ...(minTimestamp === undefined ? {} : { min_timestamp: minTimestamp }),
          ...(maxTimestamp === undefined ? {} : { max_timestamp: maxTimestamp }),
        },
      },
      'on_get_memories_response',
      (event: LaylaApiEvent) =>
        (event as LaylaApiEvent_onGetMemoriesResponse).data.memories ?? [],
      signal,
    );
  }

  /**
   * Ask the native host for the top memories attached to a character.
   * The host determines the ranking heuristic.
   */
  getTopMemories(
    characterId: string,
    limit = 10,
    options: RequestOptions = {},
  ): Promise<LaylaMemory[]> {
    return oneShot<LaylaMemory[]>(
      {
        cmd: 'get_top_memories',
        data: {
          character_id: characterId,
          limit,
        },
      },
      'on_get_top_memories_response',
      (event: LaylaApiEvent) =>
        (event as LaylaApiEvent_onGetTopMemoriesResponse).data.memories ?? [],
      options.signal,
    );
  }

  /**
   * Create or update memories. Pass `id <= 0` to create a new memory, or an
   * existing positive id to update it.
   */
  createOrUpdate(
    memories: LaylaMemory[],
    options: RequestOptions = {},
  ): Promise<LaylaMemory[]> {
    return oneShot<LaylaMemory[]>(
      { cmd: 'create_or_update_memories', data: memories },
      'on_create_or_update_memories_response',
      (event: LaylaApiEvent) =>
        (event as LaylaApiEvent_onCreateOrUpdateMemoriesResponse).data.memories ??
        [],
      options.signal,
    );
  }

  /**
   * Delete memories by id, together with their long-term memory embeddings.
   * Resolves with the ids that matched a memory and were deleted; ids that
   * matched none are left out, so deleting a memory twice is not an error.
   */
  delete(ids: number[], options: RequestOptions = {}): Promise<number[]> {
    return oneShot<number[]>(
      { cmd: 'delete_memories', data: { ids } },
      'on_delete_memories_response',
      (event: LaylaApiEvent) =>
        (event as LaylaApiEvent_onDeleteMemoriesResponse).data.ids ?? [],
      options.signal,
    );
  }
}
