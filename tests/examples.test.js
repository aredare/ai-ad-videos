import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadTemplates } from '../lib/templates.js';
import { readBrief } from '../lib/brief.js';
import { buildPlan } from '../lib/plan.js';
import { renderMarkdown, renderJson } from '../lib/render.js';

const EXAMPLES = fileURLToPath(new URL('../examples/', import.meta.url));
const templates = loadTemplates();
const names = readdirSync(EXAMPLES).filter((name) => existsSync(join(EXAMPLES, name, 'brief.json')));
const lf = (text) => text.replace(/\r\n/g, '\n');

test('there is one example per template', () => {
  const used = names.map((name) => readBrief(join(EXAMPLES, name, 'brief.json'), [...templates.keys()]).template);
  assert.deepEqual(used.sort(), [...templates.keys()].sort());
});

for (const name of names) {
  test(`${name}: the business is invented and its website ends in .example`, () => {
    const brief = readBrief(join(EXAMPLES, name, 'brief.json'), [...templates.keys()]);
    assert.equal(brief.invented, true);
    assert.match(brief.business.website, /\.example$/);
  });

  test(`${name}: the committed plan matches what the tool makes today`, () => {
    const brief = readBrief(join(EXAMPLES, name, 'brief.json'), [...templates.keys()]);
    const plan = buildPlan(brief, templates.get(brief.template));
    const hint = 'Run "npm run plan" to refresh the example plans.';
    assert.equal(lf(readFileSync(join(EXAMPLES, name, 'plan.md'), 'utf8')), renderMarkdown(plan), hint);
    assert.equal(lf(readFileSync(join(EXAMPLES, name, 'plan.json'), 'utf8')), renderJson(plan), hint);
  });
}
