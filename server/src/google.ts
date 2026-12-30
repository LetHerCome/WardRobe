import { avatarPrompt, checkPrompt, dressPrompt } from './prompts.ts';
import { Refused, type Picture, type Piece, type Portrait, type Problem, type Studio, type Style } from './studio.ts';

type Part = { text: string } | { inlineData: { mimeType: string; data: string } };
type Answer = {
  candidates?: { finishReason?: string; content?: { parts?: { text?: string; thought?: boolean; inlineData?: { mimeType: string; data: string } }[] } }[];
  promptFeedback?: { blockReason?: string };
};

const image = (p: Picture): Part => ({ inlineData: { mimeType: p.mime, data: p.data } });

/** Finish reasons that mean "I will not", as opposed to "I could not". */
const NO = /SAFETY|PROHIBITED|BLOCKLIST|RECITATION|SPII/;

export class GoogleStudio implements Studio {
  private key: string;
  private imageModel: string;
  private checkModel: string;
  private fetch: typeof fetch;

  constructor(options: { key: string; imageModel: string; checkModel: string; fetch?: typeof fetch }) {
    this.key = options.key;
    this.imageModel = options.imageModel;
    this.checkModel = options.checkModel;
    this.fetch = options.fetch ?? ((input, init) => fetch(input, init));
  }

  private async ask(model: string, parts: Part[], generationConfig: object): Promise<Answer> {
    const r = await this.fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': this.key },
      body: JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig }),
    });
    // The answer explains the error and never repeats the pictures.
    if (!r.ok) throw new Error(`Google answered ${r.status}: ${(await r.text()).slice(0, 300)}`);
    return (await r.json()) as Answer;
  }

  async check(photo: Picture): Promise<Problem | null> {
    const answer = await this.ask(this.checkModel, [image(photo), { text: checkPrompt }], {
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'OBJECT',
        properties: { people: { type: 'INTEGER' }, body: { type: 'STRING', enum: ['full', 'partial'] }, minor: { type: 'BOOLEAN' }, unsafe: { type: 'BOOLEAN' } },
        required: ['people', 'body', 'minor', 'unsafe'],
      },
    });
    const text = answer.candidates?.[0]?.content?.parts?.find((p) => p.text && !p.thought)?.text;
    if (!text) return 'unsafe';
    const seen = JSON.parse(text) as { people: number; body: string; minor: boolean; unsafe: boolean };
    if (seen.people < 1) return 'nobody';
    if (seen.minor) return 'young';
    if (seen.unsafe) return 'unsafe';
    if (seen.people > 1) return 'many';
    if (seen.body !== 'full') return 'cropped';
    return null;
  }

  private async draw(parts: Part[]): Promise<Portrait> {
    const answer = await this.ask(this.imageModel, parts, {
      responseModalities: ['IMAGE'],
      imageConfig: { aspectRatio: '2:3', imageSize: '1K', background: 'TRANSPARENT' },
    });
    const first = answer.candidates?.[0];
    const drawn = first?.content?.parts?.find((p) => p.inlineData && !p.thought)?.inlineData;
    if (drawn) return { picture: { mime: drawn.mimeType, data: drawn.data }, transparent: drawn.mimeType === 'image/png' };
    const why = answer.promptFeedback?.blockReason ?? first?.finishReason ?? 'nothing came back';
    if (answer.promptFeedback?.blockReason || NO.test(why)) throw new Refused(why);
    throw new Error(`No picture: ${why}`);
  }

  avatar(photo: Picture, style: Style) {
    return this.draw([image(photo), { text: avatarPrompt(style) }]);
  }

  dress(person: Picture, pieces: Piece[], style: Style) {
    return this.draw([image(person), ...pieces.map((p) => image(p.picture)), { text: dressPrompt(pieces, style) }]);
  }
}
