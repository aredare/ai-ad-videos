// Writes an ad plan as a Markdown page a person can follow, and as JSON.
import { MODEL_LABEL, ASPECT_RATIO, RESOLUTION, PRICE_PER_SECOND_USD, PRICE_CHECKED_ON } from './plan.js';

const usd = (amount) => `$${amount.toFixed(2)}`;
const cell = (text) => String(text).replace(/\|/g, '\\|');

export function renderJson(plan) {
  return `${JSON.stringify(plan, null, 2)}\n`;
}

export function renderMarkdown(plan) {
  const lines = [`# Ad plan: ${plan.business}`, ''];
  if (plan.invented) {
    lines.push(`> Sample brief. ${plan.business} is an invented business.`, '');
  }

  lines.push(
    '| | |',
    '|---|---|',
    `| Template | ${cell(plan.template.name)} |`,
    `| Product | ${cell(plan.product)} |`,
    `| Offer | ${cell(plan.offer)} |`,
    `| Audience | ${cell(plan.audience)} |`,
    `| Length | ${plan.length_seconds} seconds, vertical ${ASPECT_RATIO} |`,
    `| Video to generate | ${plan.generated_seconds} seconds in ${plan.shots.length} clips |`,
    `| Estimated cost | About ${usd(plan.estimated_cost_usd)}, at Higgsfield's listed price of $${PRICE_PER_SECOND_USD} a second on ${PRICE_CHECKED_ON}. Each clip you make again costs extra. |`,
    '',
    '## Shot list',
    '',
    '| # | Shot | Seconds | Purpose | On-screen text |',
    '|---|---|---|---|---|',
    ...plan.shots.map((s) => `| ${s.number} | ${cell(s.name)} | ${s.seconds} | ${cell(s.purpose)} | ${cell(s.on_screen_text)} |`),
    `| End card | | ${plan.end_card.seconds} | Tells people what to do next. | ${plan.end_card.lines.map(cell).join('<br>')} |`,
    '',
    '## Prompts for Higgsfield',
    '',
    `Use these settings for every clip: ${MODEL_LABEL}, aspect ratio ${ASPECT_RATIO}, ${RESOLUTION}, audio off. Set the duration shown for each shot.`,
    '',
  );

  for (const shot of plan.shots) {
    lines.push(`### Shot ${shot.number}: ${shot.name}, ${shot.seconds} seconds`, '', '```text', shot.request.prompt, '```', '');
  }

  lines.push(
    `### End card, ${plan.end_card.seconds} seconds`,
    '',
    `Make the end card in your video editor, not in Higgsfield. Put these lines on a plain background or over the last frame of shot ${plan.shots.length}:`,
    '',
    ...plan.end_card.lines.map((line) => `- ${line}`),
    '',
    '## Edit the ad',
    '',
    '1. Make each clip in Higgsfield with its prompt and settings. With an API key, `npm run generate` makes them for you.',
    '2. Put the clips in shot order in a video editor, such as CapCut.',
    "3. Add each shot's on-screen text as a caption in the top or bottom third of the frame.",
    '4. Add the end card.',
    '5. Add music from the editor\'s licensed library. The clips have no sound.',
    `6. Export a vertical ${ASPECT_RATIO} MP4, and check that the total length is ${plan.length_seconds} seconds.`,
    '',
  );

  return lines.join('\n');
}
