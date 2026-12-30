import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadTemplates } from '../lib/templates.js';
import {
  buildPlan, splitSeconds, estimateCost,
  END_CARD_SECONDS, MODEL_PATH, PRICE_PER_SECOND_USD,
} from '../lib/plan.js';

const templates = loadTemplates();

function brief(overrides = {}) {
  return {
    business: { name: 'Test Bakery', kind: 'bakery', website: 'testbakery.example' },
    template: 'new-menu-item',
    product: 'Rye sourdough',
    product_visual: 'a dark rye loaf with a floured crust',
    offer: 'Two loaves for $10',
    audience: 'a parent picking up bread after school',
    call_to_action: 'Pre-order online',
    look: 'soft afternoon light, flour on the counter',
    length_seconds: 20,
    ...overrides,
  };
}

test('splitSeconds shares the time out in whole seconds, extra to the later shots', () => {
  assert.deepEqual(splitSeconds(12, 3), [4, 4, 4]);
  assert.deepEqual(splitSeconds(13, 3), [4, 5, 4]);
  assert.deepEqual(splitSeconds(17, 3), [5, 6, 6]);
  assert.deepEqual(splitSeconds(27, 3), [9, 9, 9]);
});

test('for every template and length, clips plus end card add up to the ad length', () => {
  for (const [id, template] of templates) {
    for (let length = 15; length <= 30; length += 1) {
      const plan = buildPlan(brief({ template: id, length_seconds: length }), template);
      const clipSeconds = plan.shots.map((s) => s.seconds);
      assert.equal(clipSeconds.reduce((a, b) => a + b, 0) + END_CARD_SECONDS, length, `${id} ${length}s`);
      assert.equal(plan.generated_seconds, length - END_CARD_SECONDS);
      for (const s of clipSeconds) {
        assert.ok(s >= 4 && s <= 15, `${id} ${length}s: a ${s}s clip is outside Higgsfield's 4 to 15 s range`);
      }
    }
  }
});

test('each request is a vertical, silent Seedance clip with the planned duration', () => {
  const plan = buildPlan(brief(), templates.get('new-menu-item'));
  assert.equal(plan.model, MODEL_PATH);
  assert.equal(MODEL_PATH, 'bytedance/seedance-2.0/text-to-video');
  for (const shot of plan.shots) {
    assert.deepEqual(Object.keys(shot.request).sort(), ['aspect_ratio', 'duration', 'generate_audio', 'prompt', 'resolution']);
    assert.equal(shot.request.aspect_ratio, '9:16');
    assert.equal(shot.request.resolution, '720p');
    assert.equal(shot.request.generate_audio, false);
    assert.equal(shot.request.duration, shot.seconds);
  }
});

test('every prompt is filled in, carries the shared look and asks for no text', () => {
  for (const [id, template] of templates) {
    const plan = buildPlan(brief({ template: id }), template);
    for (const shot of plan.shots) {
      assert.doesNotMatch(shot.request.prompt, /[{}]/, `${id}: ${shot.name}`);
      assert.ok(shot.request.prompt.includes('soft afternoon light, flour on the counter'), `${id}: ${shot.name}`);
      assert.match(shot.request.prompt, /No text/);
      assert.doesNotMatch(shot.on_screen_text, /[{}]/);
    }
  }
});

test('the end card names the business, the call to action and the website', () => {
  const plan = buildPlan(brief(), templates.get('new-menu-item'));
  assert.deepEqual(plan.end_card, {
    seconds: END_CARD_SECONDS,
    lines: ['Test Bakery', 'Pre-order online', 'testbakery.example'],
  });
  const noSite = buildPlan(brief({ business: { name: 'Test Bakery', kind: 'bakery' } }), templates.get('new-menu-item'));
  assert.deepEqual(noSite.end_card.lines, ['Test Bakery', 'Pre-order online']);
});

test('cost is the generated seconds at the listed price, rounded to cents', () => {
  assert.equal(PRICE_PER_SECOND_USD, 0.0804);
  assert.equal(estimateCost(17), 1.37);
  const plan = buildPlan(brief(), templates.get('new-menu-item'));
  assert.equal(plan.estimated_cost_usd, estimateCost(17));
});

test('the plan says whether the business is invented', () => {
  const template = templates.get('new-menu-item');
  assert.equal(buildPlan(brief({ invented: true }), template).invented, true);
  assert.equal(buildPlan(brief(), template).invented, false);
});
