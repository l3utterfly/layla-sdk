import {
  LaylaSDK,
  type LaylaApiDeleteMemories,
  type LaylaApiEvent_onDeleteMemoriesResponse,
} from '../src';

const layla = new LaylaSDK();
const deleted: Promise<number[]> = layla.memories.delete([1, 2]);
const aborted: Promise<number[]> = layla.memories.delete([1], {
  signal: new AbortController().signal,
});

const request: LaylaApiDeleteMemories = { cmd: 'delete_memories', data: { ids: [1, 2] } };
const response: LaylaApiEvent_onDeleteMemoriesResponse = {
  event: 'on_delete_memories_response',
  data: { ids: [1] },
};

// @ts-expect-error delete takes an array of ids, not a single id
layla.memories.delete(1);

// @ts-expect-error memory ids are numbers
layla.memories.delete(['1']);

void deleted;
void aborted;
void request;
void response;
