import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadTemplates } from '../lib/templates.js';
import { buildPlan } from '../lib/plan.js';
import { renderMarkdown } from '../lib/render.js';

const templates = loadTemplates();
const brief = {
  business: { name: 'Test Bakery', kind: 'bakery', website: 'testbakery.example' },
  template: 'new-menu-item',
  product: 'Rye sourdough',
  product_visual: 'a dark rye loaf with a floured crust',
  offer: 'Two loaves for $10 | weekends only',
  audience: 'a parent picking up bread after school',
  call_to_action: 'Pre-order online',
  look: 'soft afternoon light, flour on the counter',
  length_seconds: 20,
};

test('the plan page has every prompt, ready to paste, with its duration', () => {
  const plan = buildPlan(brief, templates.get('new-menu-item'));
  const md = renderMarkdown(plan);
  for (const shot of plan.shots) {
    assert.ok(md.includes('```text\n' + shot.request.prompt + '\n```'), shot.name);
    assert.ok(md.includes(`### Shot ${shot.number}: ${shot.name}, ${shot.seconds} seconds`), shot.name);
  }
  assert.match(md, /9:16/);
  assert.match(md, /audio off/);
});

test('the page lists the end card lines and the editing steps', () => {
  const md = renderMarkdown(buildPlan(brief, templates.get('new-menu-item')));
  assert.match(md, /- Test Bakery\n- Pre-order online\n- testbakery\.example/);
  assert.match(md, /## Edit the ad/);
  assert.match(md, /total length is 20 seconds/);
});

test('a pipe in the brief does not break the shot table', () => {
  const md = renderMarkdown(buildPlan(brief, templates.get('new-menu-item')));
  assert.ok(md.includes('Two loaves for $10 \\| weekends only'));
});

test('an invented business is labelled as invented, a real one is not', () => {
  const template = templates.get('new-menu-item');
  assert.match(renderMarkdown(buildPlan({ ...brief, invented: true }, template)), /Test Bakery is an invented business/);
  assert.doesNotMatch(renderMarkdown(buildPlan(brief, template)), /invented/);
});
