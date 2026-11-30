import { LaylaSDK, type LaylaCharacter, type TavernCardV2 } from '../src';

type Extensions = TavernCardV2['data']['extensions'];

const layla = new LaylaSDK();
declare const character: LaylaCharacter;

const images: Extensions = {
  image: 'data:image/png;base64,AAAA',
  background_image: 'data:image/png;base64,BBBB',
  chat_background_image: 'data:image/png;base64,CCCC',
};

const updated: Promise<string> = layla.characters.update({
  ...character,
  data: { ...character.data, data: { ...character.data.data, extensions: images } },
});

// @ts-expect-error a chat background is a data URI string
const notAString: Extensions = { chat_background_image: 42 };

void updated;
void notAString;
