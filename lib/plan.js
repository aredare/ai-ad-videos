// Turns a checked brief and its template into an ad plan: the shots, their
// timing, the prompts, the on-screen text, the end card and a cost estimate.
import { fill } from './templates.js';

// Higgsfield's Seedance 2.0 text-to-video endpoint takes clips of 4 to 15 seconds.
export const MODEL_PATH = 'bytedance/seedance-2.0/text-to-video';
export const MODEL_LABEL = 'Seedance 2.0, text to video';
export const ASPECT_RATIO = '9:16';
export const RESOLUTION = '720p';

// The end card is made in the video editor, so it costs nothing to generate.
export const END_CARD_SECONDS = 3;

// Higgsfield's listed API price for Seedance 2.0, read on 2026-11-30.
// It may have changed: check https://higgsfield.ai/higgsfield-api.
export const PRICE_PER_SECOND_USD = 0.0804;
export const PRICE_CHECKED_ON = '2026-11-30';

// Every prompt ends with this. AI video garbles lettering, so all text goes in
// at editing time, and the shared look keeps separately generated clips alike.
const STYLE = 'Setting and mood: {look}. Vertical 9:16 frame, with the subject in the center and clear space at the top and bottom for captions. Photorealistic, natural color. No text, letters, logos, signs with words, captions or watermarks anywhere in the frame.';

// Shares total seconds across count shots in whole seconds. Leftover seconds
// go to the shots after the hook, which carry the product and the customer.
export function splitSeconds(total, count) {
  const base = Math.floor(total / count);
  const extra = total % count;
  return Array.from({ length: count }, (_, i) => base + (i >= 1 && i <= extra ? 1 : 0));
}

export function estimateCost(seconds) {
  return Math.round(seconds * PRICE_PER_SECOND_USD * 100) / 100;
}

export function buildPlan(brief, template) {
  const seconds = splitSeconds(brief.length_seconds - END_CARD_SECONDS, template.shots.length);
  const shots = template.shots.map((shot, i) => ({
    number: i + 1,
    name: shot.name,
    purpose: shot.purpose,
    seconds: seconds[i],
    on_screen_text: fill(shot.on_screen_text, brief),
    request: {
      prompt: `${fill(shot.prompt, brief)} ${fill(STYLE, brief)}`,
      duration: seconds[i],
      aspect_ratio: ASPECT_RATIO,
      resolution: RESOLUTION,
      generate_audio: false,
    },
  }));
  const generatedSeconds = seconds.reduce((a, b) => a + b, 0);

  return {
    business: brief.business.name,
    invented: brief.invented === true,
    template: { id: template.id, name: template.name },
    product: brief.product,
    offer: brief.offer,
    audience: brief.audience,
    length_seconds: brief.length_seconds,
    model: MODEL_PATH,
    shots,
    end_card: {
      seconds: END_CARD_SECONDS,
      lines: [brief.business.name, brief.call_to_action, brief.business.website].filter(Boolean),
    },
    generated_seconds: generatedSeconds,
    estimated_cost_usd: estimateCost(generatedSeconds),
  };
}
