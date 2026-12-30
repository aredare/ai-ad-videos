// Usage: npm run generate -- path/to/brief.json [--yes]
// Without --yes it only shows what it would make and what that costs.
// With --yes it makes the clips through Higgsfield's API and saves them in a
// clips folder next to the brief. It needs HF_API_KEY_ID and HF_API_KEY_SECRET.
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { loadTemplates } from '../lib/templates.js';
import { readBrief } from '../lib/brief.js';
import { buildPlan, estimateCost } from '../lib/plan.js';
import { credentialsFromEnv, createClient } from '../lib/higgsfield.js';
import { generateClips, pendingShots } from '../lib/generate.js';

const USAGE = 'Usage: npm run generate -- path/to/brief.json [--yes]';
const clips = (n) => `${n} clip${n === 1 ? '' : 's'}`;

async function main(args) {
  const confirmed = args.includes('--yes');
  const files = args.filter((arg) => arg !== '--yes');
  if (files.length !== 1) throw new Error(USAGE);

  const templates = loadTemplates();
  const brief = readBrief(files[0], [...templates.keys()]);
  const plan = buildPlan(brief, templates.get(brief.template));
  const dir = join(dirname(files[0]), 'clips');

  const pending = pendingShots(plan, dir);
  const done = plan.shots.length - pending.length;
  if (done > 0) console.log(`Skipping ${clips(done)} already in ${dir}. Delete a clip to make it again.`);
  if (pending.length === 0) return;

  const seconds = pending.reduce((sum, shot) => sum + shot.seconds, 0);
  console.log(`${clips(pending.length)} to make: ${seconds} s of video, about $${estimateCost(seconds).toFixed(2)} at Higgsfield's listed price.`);
  if (!confirmed) {
    console.log('Nothing was sent. Run again with --yes to make the clips and pay for them.');
    return;
  }

  const credentials = credentialsFromEnv(process.env);
  if (!credentials) {
    throw new Error('Live mode needs HF_API_KEY_ID and HF_API_KEY_SECRET. See "Make the clips through the API" in the README. Without a key, paste the prompts from plan.md into Higgsfield by hand.');
  }
  await generateClips(plan, { client: createClient({ credentials }), dir });
  console.log('Done. Follow the editing steps in plan.md to put the ad together.');
}

// Keys can live in a .env file in the repo folder, which git ignores.
if (existsSync('.env')) process.loadEnvFile('.env');

main(process.argv.slice(2)).catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
