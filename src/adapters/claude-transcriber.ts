// Reads one photo with Claude and returns its page (see page-transcription.js).

import type Anthropic from '@anthropic-ai/sdk';
import type { TranscribedPage } from '../core/page-transcription.ts';
import { PAGE_SCHEMA, parsePage } from '../core/page-transcription.ts';
import type { Photo } from './local-files.ts';

const MODEL = 'claude-opus-5-5';
const MAX_TOKENS = 16000;
// Lets the API retry on another model if a request is declined by a safety
// classifier, instead of failing the page.
const SERVER_SIDE_FALLBACK_BETA = 'server-side-fallback-2026-07-01';

export async function transcribePhoto(
  client: Anthropic,
  systemPrompt: string,
  photo: Photo,
): Promise<TranscribedPage> {
  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: MAX_TOKENS,
    betas: [SERVER_SIDE_FALLBACK_BETA],
    fallbacks: 'default',
    output_config: {
      effort: 'high',
      format: { type: 'json_schema', schema: PAGE_SCHEMA },
    },
    system: [{ type: 'text', text: systemPrompt, cache_control: { type: 'ephemeral' } }],
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'image',
            source: {
              type: 'base64',
              media_type: photo.mediaType,
              data: photo.bytes.toString('base64'),
            },
          },
          { type: 'text', text: 'Transcribe the page in focus in this photo.' },
        ],
      },
    ],
  });
  if (response.stop_reason !== 'end_turn') {
    const explanation = response.stop_details?.explanation ?? '';
    throw new Error(`Claude stopped (${response.stop_reason}) on ${photo.name}. ${explanation}`);
  }
  const pageJson = response.content.find((block) => block.type === 'text')?.text ?? '';
  return parsePage(pageJson);
}
