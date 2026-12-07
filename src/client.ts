/**
 * client.ts
 * ---------
 * The top-level client. Composes the resources into the object users interact
 * with. Add a new resource by importing it and assigning it a readonly field.
 */

import { Chat } from './resources/chat';
import { Characters } from './resources/characters';
import { Images } from './resources/images';
import { NeoDragon } from './resources/neodragon';
import { NightmareMobile } from './resources/nightmare-mobile';
import { AceStep } from './resources/acestep';
import { Classifier } from './resources/classifier';
import { Utils } from './resources/utils';
import { Memories } from './resources/memories';
import { Personas } from './resources/personas';
import { TTS } from './resources/tts';
import { STT } from './resources/stt';
import { Contextual } from './resources/contextual';
import { BackgroundAudio } from './resources/background-audio';
import { DB } from './resources/db';
import { Cloud } from './resources/cloud';
import { Agents } from './resources/agents';

export interface LaylaSDKOptions {
  /** Reserved for future use (e.g. default model). */
  model?: string;
}

export class LaylaSDK {
  readonly chat = new Chat();
  readonly characters = new Characters();
  readonly images = new Images();
  readonly neodragon = new NeoDragon();
  readonly nightmareMobile = new NightmareMobile();
  readonly acestep = new AceStep();
  readonly classifier = new Classifier();
  readonly utils = new Utils();
  readonly memories = new Memories();
  readonly personas = new Personas();
  readonly tts = new TTS();
  readonly stt = new STT();
  readonly contextual = new Contextual();
  readonly backgroundAudio = new BackgroundAudio();
  readonly db = new DB();
  readonly cloud = new Cloud();
  readonly agents = new Agents();

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  constructor(_options: LaylaSDKOptions = {}) {}
}

export { LaylaSDK as Layla };
export default LaylaSDK;
