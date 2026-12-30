import type { Piece, Slot, Style } from './studio.ts';

const PERSON = (style: Style) => (style === 'woman' ? 'woman' : 'man');

const LIGHT = 'Soft, even studio daylight from the front left. Photorealistic, natural skin texture, true colours, sharp from head to shoes, no retouching look.';
const FRAME = 'The whole body is in the picture, from the hair to the soles of the shoes, with a small margin on every side. Isolated subject on a transparent background, with no floor, no shadow on the ground and no text.';

export const checkPrompt = [
  'You are the gatekeeper of an app where adults upload a photo of themselves to try on their own clothes.',
  'Look at the photo and answer in JSON.',
  'people: how many people are clearly in the foreground.',
  'body: "full" if the main person is visible from head to at least the ankles, "partial" otherwise.',
  'minor: true only if the main person clearly looks younger than 18.',
  'unsafe: true if the main person is nude, in underwear or swimwear, or in a sexual pose, or if this is a picture of a screen, a poster or a drawing instead of a person.',
].join('\n');

export const avatarPrompt = (style: Style) =>
  [
    `Turn this photo into a full-length studio lookbook portrait of the very same adult ${PERSON(style)}.`,
    'It must be recognisable at first glance: keep the face, expression, hair, skin tone, age, height, weight and body shape exactly as they are. Do not slim, smooth, beautify or change anything about the body.',
    'Pose: standing straight, facing the camera, weight even on both feet, arms relaxed and slightly away from the body, hands empty.',
    'Clothes: a plain white crew neck T-shirt, straight mid grey trousers and plain white trainers. Keep glasses if the person wears them.',
    LIGHT,
    FRAME,
  ].join('\n');

const WEAR: Record<Slot, string> = {
  top: 'the top',
  bottom: 'the trousers, skirt or shorts',
  dress: 'the one-piece',
  outer: 'the jacket or coat, worn open over the rest',
  shoes: 'the shoes, on both feet',
  bag: 'the bag, held in one hand or on the shoulder, whichever suits it',
  accessory: 'the accessory, worn where it belongs',
};

export const dressPrompt = (pieces: Pick<Piece, 'slot'>[], style: Style) =>
  [
    `Image 1 is an adult ${PERSON(style)}. The other images are photos of real garments that this person owns:`,
    ...pieces.map((p, i) => `Image ${i + 2}: ${WEAR[p.slot]}.`),
    'Make a photo of the person in image 1 wearing all of these garments together.',
    'Every garment must stay the one in its photo: same colour, pattern, print, logo, fabric, neckline, sleeves, length and details. Only its drape changes, to fit this body naturally with believable folds and layering.',
    'The person must stay the one in image 1: same face, expression, hair, skin tone, age and body shape, same pose, same size and position in the frame.',
    `Where no garment is given${pieces.some((p) => p.slot === 'shoes') ? '' : ', the shoes included'}, keep what image 1 shows. Do not add clothes, jewellery or accessories that are not in the images. The person is fully dressed.`,
    LIGHT,
    FRAME,
  ].join('\n');
