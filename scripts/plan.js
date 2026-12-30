// Usage: npm run plan [-- path/to/brief.json ...]
// Writes plan.md and plan.json next to each brief. With no paths, it plans
// every example in examples/.
import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadTemplates } from '../lib/templates.js';
import { readBrief } from '../lib/brief.js';
import { buildPlan } from '../lib/plan.js';
import { renderMarkdown, renderJson } from '../lib/render.js';

const EXAMPLES = fileURLToPath(new URL('../examples/', import.meta.url));

function exampleBriefs() {
  return readdirSync(EXAMPLES)
    .map((name) => join(EXAMPLES, name, 'brief.json'))
    .filter((file) => existsSync(file));
}

const templates = loadTemplates();
const files = process.argv.slice(2);

for (const file of files.length > 0 ? files : exampleBriefs()) {
  try {
    const brief = readBrief(file, [...templates.keys()]);
    const plan = buildPlan(brief, templates.get(brief.template));
    const dir = dirname(file);
    writeFileSync(join(dir, 'plan.md'), renderMarkdown(plan));
    writeFileSync(join(dir, 'plan.json'), renderJson(plan));
    const shown = relative(process.cwd(), join(dir, 'plan.md')) || join(dir, 'plan.md');
    console.log(`${shown}: ${plan.generated_seconds} s of video in ${plan.shots.length} clips, about $${plan.estimated_cost_usd.toFixed(2)} to generate.`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
