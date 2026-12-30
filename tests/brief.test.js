import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateBrief } from '../lib/brief.js';

const TEMPLATE_IDS = ['new-menu-item', 'seasonal-offer', 'grand-opening'];

function goodBrief() {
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
  };
}

test('a complete brief has no problems', () => {
  assert.deepEqual(validateBrief(goodBrief(), TEMPLATE_IDS), []);
});

test('website and invented are optional', () => {
  const brief = goodBrief();
  delete brief.business.website;
  brief.invented = true;
  assert.deepEqual(validateBrief(brief, TEMPLATE_IDS), []);
});

test('every missing or empty field is listed', () => {
  const brief = goodBrief();
  delete brief.product;
  brief.offer = '  ';
  brief.business.name = '';
  const problems = validateBrief(brief, TEMPLATE_IDS);
  assert.equal(problems.length, 3);
  assert.ok(problems.some((p) => p.includes('"product"')));
  assert.ok(problems.some((p) => p.includes('"offer"')));
  assert.ok(problems.some((p) => p.includes('"business.name"')));
});

test('a misspelled field is reported by name', () => {
  const brief = goodBrief();
  brief.prodcut = brief.product;
  delete brief.product;
  const problems = validateBrief(brief, TEMPLATE_IDS);
  assert.ok(problems.some((p) => p.includes('"prodcut"')), problems.join('\n'));
  assert.ok(problems.some((p) => p.includes('"product"')), problems.join('\n'));
});

test('length must be a whole number from 15 to 30 seconds', () => {
  for (const bad of [14, 31, 20.5, '20']) {
    const brief = { ...goodBrief(), length_seconds: bad };
    const problems = validateBrief(brief, TEMPLATE_IDS);
    assert.equal(problems.length, 1, `length ${bad}`);
    assert.match(problems[0], /length_seconds/);
  }
  for (const ok of [15, 30]) {
    assert.deepEqual(validateBrief({ ...goodBrief(), length_seconds: ok }, TEMPLATE_IDS), []);
  }
});

test('an unknown template lists the templates that exist', () => {
  const problems = validateBrief({ ...goodBrief(), template: 'black-friday' }, TEMPLATE_IDS);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /black-friday/);
  assert.match(problems[0], /new-menu-item, seasonal-offer, grand-opening/);
});

test('a brief that is not an object is one problem, not a crash', () => {
  assert.equal(validateBrief(null, TEMPLATE_IDS).length, 1);
  assert.equal(validateBrief([], TEMPLATE_IDS).length, 1);
});
