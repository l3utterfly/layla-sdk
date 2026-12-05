import {
  LaylaSDK,
  installLaylaMock,
  type LaylaApiEvent_onUnloadModelResponse,
  type LaylaApiUnloadModel,
} from '../src';

const layla = new LaylaSDK();
const unloaded: Promise<void> = layla.utils.unloadModel();
const aborted: Promise<void> = layla.utils.unloadModel({ signal: new AbortController().signal });

const request: LaylaApiUnloadModel = { cmd: 'unload_model', data: null };
const response: LaylaApiEvent_onUnloadModelResponse = { event: 'on_unload_model_response', data: null };

installLaylaMock({ unloadModel: async () => {} });
installLaylaMock({ unloadModel: () => {} });

// @ts-expect-error unloadModel takes no model id
layla.utils.unloadModel('chat');

void unloaded;
void aborted;
void request;
void response;
